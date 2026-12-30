import QtQuick
import Quickshell.Io

// Loops the file named by `want` in an mpv of its own and fades between
// files. An empty `want` fades out and ends the player.
Item {
  id: root
  required property string socketPath
  required property string label
  property string want: ""
  property real volume: 0         // 0-100
  property real gain: 0
  property string loaded: ""
  property bool stopping: false
  property bool broken: false     // it ended by itself; wait for a new choice

  onWantChanged: { broken = false; sync() }
  onVolumeChanged: applyVolume()
  onGainChanged: applyVolume()

  function sync() {
    if (stopping || broken) return
    if (!player.running) {
      if (want === "") return
      loaded = want
      gain = 0
      player.running = true
    } else if (socket.connected) {
      fadeTo(want === loaded ? 1 : 0)
    }
  }
  function settle() {             // called while silent
    if (want === "") { stopping = true; player.running = false; return }
    if (want !== loaded) {
      loaded = want
      send(["loadfile", want, "replace"])
    }
    fadeTo(1)
  }
  function send(command) {
    if (!socket.connected) return
    socket.write(JSON.stringify({ command: command }) + "\n")
    socket.flush()
  }
  function applyVolume() { send(["set_property", "volume", volume * gain]) }
  function fadeTo(target) {
    fade.stop()
    fade.from = gain
    fade.to = target
    fade.start()
  }

  NumberAnimation {
    id: fade
    target: root
    property: "gain"
    duration: 500
    onFinished: if (root.gain === 0 && !root.stopping) root.settle()
  }
  Process {
    id: player
    command: ["setpriv", "--pdeathsig", "TERM", "--", "mpv", "--no-config", "--load-scripts=no", "--ytdl=no",
      "--access-references=no", "--demuxer-lavf-o=protocol_whitelist=file",
      "--no-terminal", "--no-video", "--idle=no", "--loop-file=inf", "--gapless-audio=yes", "--volume=0",
      "--audio-client-name=" + root.label, "--input-ipc-server=" + root.socketPath, "--", root.loaded]
    onExited: {
      const expected = root.stopping
      socket.connected = false
      fade.stop()
      root.gain = 0
      root.stopping = false
      root.loaded = ""
      if (expected) Qt.callLater(root.sync)
      else root.broken = true
    }
  }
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
    onConnectionStateChanged: if (connected && !root.stopping) root.settle()
  }
  Component.onDestruction: player.running = false
}
