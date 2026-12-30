import QtQuick
import Quickshell
import Quickshell.Io
import qs.Commons

// Owns the one mpv that plays the ship sounds. Every bar's widget is only a
// remote control for it, so several monitors never play the sound twice.
Item {
  id: root
  property var shell: null

  readonly property var originals: ["freighter", "cruiser", "runner", "surveyor", "hive", "moonshell", "ring", "tug"]
  // Real vehicles with real recordings (the station: computed); tools/make_nasa.py and SOUNDS.md tell where from.
  readonly property var nasa: ["iss", "shuttle", "sls", "perseverance", "voyager", "cassini", "juno", "vanallen", "kepler", "sofia"]
  readonly property var ships: originals.concat(nasa)
  property var clips: []          // file names in clipFolder; untrusted text
  property string ship: "freighter" // one of ships, or "file:" and a name from clips
  property int level: 60          // 0-100, mpv's own volume; the system volume is untouched
  readonly property var beats: [0, 3, 6, 10, 16]
  property int beat: 0            // binaural beat in Hz, 0 is off; for headphones
  property int beatLevel: 60      // 0-100, how strong the beat is against the ship
  property bool playing: false
  property bool failed: false
  property real gain: 0           // 0-1, the fade

  property string loadedShip: ""  // what mpv has open
  property string loadedPath: ""
  property bool stopping: false   // mpv was told to end and has not yet

  readonly property string home: Quickshell.env("HOME")
  readonly property string clipFolder: home + "/.local/share/raumschiff"
  readonly property string socketPath: Quickshell.env("XDG_RUNTIME_DIR") + "/robert.ship-sounds.sock"

  function localPath(relative) {
    return decodeURIComponent(String(Qt.resolvedUrl(relative)).replace(/^file:\/\//, ""))
  }
  function isClip(name) { return name.indexOf("file:") === 0 }

  function play(name) {
    if (ships.indexOf(name) === -1 && !(isClip(name) && clips.indexOf(name.slice(5)) !== -1)) return
    ship = name
    begin()
  }
  function begin() {
    failed = false
    playing = true
    save.restart()
    if (stopping) return                         // onExited starts it again
    if (!player.running) load()
    else if (!socket.connected) return           // onConnectionStateChanged sorts it out
    else fadeTo(loadedShip === ship ? 1 : 0)     // another ship loads once this one is silent
  }
  function stop() {
    playing = false
    if (!player.running || stopping) return
    if (socket.connected) fadeTo(0)
    else shutdown()
  }
  function toggle() { if (playing) stop(); else begin() }
  function shutdown() { stopping = true; player.running = false }
  function setLevel(value) {
    level = Math.max(0, Math.min(100, Math.round(value)))
    save.restart()
  }

  function setBeat(hz) {
    if (beats.indexOf(hz) === -1) return
    beat = hz
    save.restart()
  }
  function setBeatLevel(value) {
    beatLevel = Math.max(0, Math.min(100, Math.round(value)))
    save.restart()
  }

  function load() {
    if (!playing || stopping) return
    var path = ""
    if (isClip(ship)) {
      if (prep.readyShip !== ship) { prepare(); return }
      path = prep.readyPath
      prep.readyShip = ""
    } else {
      path = localPath("sounds/" + ship + ".flac")
    }
    loadedShip = ship
    loadedPath = path
    if (player.running) {
      send(["loadfile", path, "replace"])
      fadeTo(1)
    } else {
      gain = 0
      player.running = true
    }
  }

  function send(command) {
    if (!socket.connected) return
    socket.write(JSON.stringify({ command: command }) + "\n")
    socket.flush()
  }
  function fadeTo(target) {
    fade.stop()
    fade.from = gain
    fade.to = target
    fade.start()
  }
  function applyVolume() { send(["set_property", "volume", level * gain]) }

  onGainChanged: applyVolume()
  onLevelChanged: applyVolume()

  // An audio fade, not interface motion, so it stays when animations are off.
  NumberAnimation {
    id: fade
    target: root
    property: "gain"
    duration: 500
    onFinished: {
      if (root.gain > 0 || root.stopping) return
      if (root.playing) root.load()
      else root.shutdown()
    }
  }

  // pdeathsig: the kernel stops mpv if the shell goes away without cleaning up.
  Process {
    id: player
    command: ["setpriv", "--pdeathsig", "TERM", "--", "mpv", "--no-config", "--load-scripts=no", "--ytdl=no",
      "--access-references=no", "--demuxer-lavf-o=protocol_whitelist=file",
      "--no-terminal", "--no-video", "--idle=no", "--loop-file=inf", "--gapless-audio=yes", "--volume=0",
      "--audio-client-name=Ship Sounds", "--input-ipc-server=" + root.socketPath, "--", root.loadedPath]
    onExited: {
      const expected = root.stopping
      socket.connected = false
      fade.stop()
      root.gain = 0
      root.stopping = false
      root.loadedShip = ""
      if (!root.playing) return
      if (expected) Qt.callLater(root.load)
      else { root.playing = false; root.failed = true }
    }
  }

  // mpv opens its socket a moment after it starts.
  Timer {
    interval: 80
    repeat: true
    running: player.running && !root.stopping && !socket.connected
    onTriggered: { socket.connected = false; socket.connected = true }
  }
  Socket {
    id: socket
    path: root.socketPath
    parser: SplitParser { onRead: function(line) {} }
    onConnectionStateChanged: {
      if (!connected || root.stopping) return
      if (!root.playing) root.shutdown()
      else if (root.loadedShip !== root.ship) root.load()
      else root.fadeTo(1)
    }
  }

  LoopPlayer {
    label: "Ship Sounds Beat"
    socketPath: Quickshell.env("XDG_RUNTIME_DIR") + "/robert.ship-sounds-beat.sock"
    want: root.playing && root.beat > 0 ? root.localPath("sounds/beat-" + root.beat + ".flac") : ""
    volume: root.level * Math.pow(root.beatLevel / 100, 2 / 3)
  }

  // The user's own files. A missing folder simply lists nothing. A name can't
  // contain "/", so that separates them safely.
  function scan() { if (!finder.running) finder.running = true }
  Process {
    id: finder
    command: ["find", "-L", root.clipFolder, "-maxdepth", "1", "-type", "f", "!", "-name", ".*", "(",
      "-iname", "*.mp3", "-o", "-iname", "*.flac", "-o", "-iname", "*.ogg", "-o", "-iname", "*.opus", "-o",
      "-iname", "*.wav", "-o", "-iname", "*.m4a", "-o", "-iname", "*.aac", ")", "-printf", "%f/"]
    stdout: StdioCollector {
      onStreamFinished: {
        const names = String(text).split("/").filter(function(n) { return n !== "" })
        names.sort(function(a, b) { return a.localeCompare(b) })
        root.clips = names.slice(0, 100)
      }
    }
  }

  // Blends a file's start into its end before it is played.
  function prepare() {
    if (prep.ship !== "") return
    prep.ship = ship
    prep.result = ""
    prep.streamDone = false
    prep.command = ["python3", "-I", localPath("tools/prepare_loop.py"),
      clipFolder + "/" + ship.slice(5), home + "/.cache/robert.ship-sounds"]
    prep.running = true
  }
  function prepared() {
    if (!prep.streamDone || prep.running || prep.ship === "") return
    const name = prep.ship
    prep.ship = ""
    if (!playing) return
    if (name === ship) {
      if (prep.result === "") {
        playing = false
        failed = true
        if (player.running && !stopping) fadeTo(0)
        return
      }
      prep.readyShip = name
      prep.readyPath = prep.result
    }
    if (!player.running || (socket.connected && loadedShip !== ship && !fade.running)) load()
  }
  Process {
    id: prep
    property string ship: ""
    property string result: ""
    property bool streamDone: false
    property string readyShip: ""
    property string readyPath: ""
    stdout: StdioCollector {
      onStreamFinished: {
        prep.result = String(text).replace(/\n$/, "")
        prep.streamDone = true
        root.prepared()
      }
    }
    onRunningChanged: if (!running) root.prepared()
  }

  // Remembers the ship, the volume and the beat. It never starts playing by itself.
  FileView {
    id: store
    path: root.home + "/.local/state/robert.ship-sounds.json"
    printErrors: false
    onLoaded: {
      try {
        const d = JSON.parse(String(text()).slice(0, 2048))
        if (!root.playing && typeof d.ship === "string"
            && (root.ships.indexOf(d.ship) !== -1 || /^file:[^\/]{1,255}$/.test(d.ship))) root.ship = d.ship
        if (root.beats.indexOf(d.beat) !== -1) root.beat = d.beat
        if (typeof d.beatLevel === "number" && isFinite(d.beatLevel)) root.beatLevel = Math.max(0, Math.min(100, Math.round(d.beatLevel)))
        if (typeof d.level === "number" && isFinite(d.level)) root.level = Math.max(0, Math.min(100, Math.round(d.level)))
      } catch (e) {}
    }
  }
  Timer {
    id: save
    interval: 600
    onTriggered: store.setText(JSON.stringify({ ship: root.ship, level: root.level, beat: root.beat, beatLevel: root.beatLevel }) + "\n")
  }

  // omarchy-shell ship-sounds toggle | stop | play <ship> | volume <0-100>
  //   | beat <0|3|6|10|16> | strength <0-100> | status
  IpcHandler {
    target: "ship-sounds"
    function toggle(): void { root.toggle() }
    function stop(): void { root.stop() }
    function play(ship: string): void { root.play(ship) }
    function volume(level: int): void { root.setLevel(level) }
    function beat(hz: int): void { root.setBeat(hz) }
    function strength(level: int): void { root.setBeatLevel(level) }
    function scan(): void { root.scan() }
    function status(): string {
      return JSON.stringify({ playing: root.playing, ship: root.ship, level: root.level, beat: root.beat, beatLevel: root.beatLevel, gain: root.gain, failed: root.failed, clips: root.clips })
    }
  }

  Component.onCompleted: scan()
  Component.onDestruction: player.running = false
}
