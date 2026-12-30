# Ship Sounds

Spaceship background sounds for the [Omarchy](https://omarchy.org) bar: the International Space Station, nine NASA vehicles with real recordings, and eight ships made for this plugin. Click the rocket, pick one, and it hums along while you work. A detailed line drawing of it turns above the buttons.

<img src="pictures/popup.png" width="300" alt="The popup: a turning vehicle, the NASA list, the original ships, volume and binaural beat"> <img src="pictures/about.png" width="300" alt="The About page">

## NASA vehicles

| | | |
|---|---|---|
| <img src="pictures/iss.png" alt="International Space Station"><br>**International Space Station**: a computed cabin hum, not a recording | | |
| <img src="pictures/shuttle.png" alt="Space Shuttle"><br>**Space Shuttle**: the launch of Discovery, STS-131 | <img src="pictures/sls.png" alt="Space Launch System"><br>**Space Launch System**: an engine test fire | <img src="pictures/perseverance.png" alt="Perseverance"><br>**Perseverance**: its wheels driving on Mars |
| <img src="pictures/voyager.png" alt="Voyager"><br>**Voyager**: crossing Jupiter's bow shock | <img src="pictures/cassini.png" alt="Cassini"><br>**Cassini**: Saturn's radio waves | <img src="pictures/juno.png" alt="Juno"><br>**Juno**: radio waves from the flyby of Ganymede |
| <img src="pictures/vanallen.png" alt="Van Allen Probes"><br>**Van Allen Probes**: "chorus" radio waves near Earth | <img src="pictures/kepler.png" alt="Kepler"><br>**Kepler**: the changing light of a star | <img src="pictures/sofia.png" alt="SOFIA"><br>**SOFIA**: the flying telescope taking off |

Apart from the station, these use real recordings by NASA and the University of Iowa. They were cut, slowed, softened and looped to work as background sound. Voyager, Cassini, Juno and the Van Allen Probes recorded radio and plasma waves, and Kepler recorded light; both were turned into sound. [SOUNDS.md](SOUNDS.md) lists every source and credit. NASA and the University of Iowa do not endorse this plugin.

## Original ships

| | |
|---|---|
| <img src="pictures/freighter.png" alt="Ore freighter"><br>**Ore freighter**: deep, even rumble, soft vents | <img src="pictures/cruiser.png" alt="Star cruiser"><br>**Star cruiser**: warm engine, quiet bridge |
| <img src="pictures/runner.png" alt="Long-range runner"><br>**Long-range runner**: smooth drive, soft shimmer, slow swells | <img src="pictures/surveyor.png" alt="Survey ship"><br>**Survey ship**: near-silent cabin, steady air, faint hum |
| <img src="pictures/hive.png" alt="Hive ship"><br>**Hive ship**: cold drone, slow pulse, ticking relays | <img src="pictures/probe.png" alt="Probe"><br>**Probe**: shown while one of your own sounds plays |
| <img src="pictures/moonshell.png" alt="Moon Shell"><br>**Moon Shell**: riveted iron, brass hum, soft wind | <img src="pictures/ring.png" alt="Ring ship"><br>**Ring ship**: airy hum, slow swell of the turning ring |
| <img src="pictures/tug.png" alt="Salvage tug"><br>**Salvage tug**: warm, uneven engine, worn metal | |

The Moon Shell is modelled on the shell in Georges Méliès' silent film *Le Voyage dans la Lune* (1902); its sound is new. The other ships have original names and hulls. All these sounds are computed by `tools/make_ships.py`; no sound is taken from a film, series or game.

## Sound maps

Each map shows one full loop: time runs from left to right over one minute, pitch from low (bottom) to 2,000 Hz (top), and brighter means louder.

<img src="pictures/sound-maps.png" alt="Spectrograms of all eighteen loops">

## Features

- Eighteen seamless one-minute loops, with fades when you start, stop or switch
- Your own audio files as extra ships
- Optional binaural beat (3, 6, 10 or 16 Hz) with its own strength, for headphones
- Follows your Omarchy theme and language
- 37 languages: Arabic, Bengali, Chinese (simplified and traditional), Czech, Danish, Dutch, English, Filipino, Finnish, French, German, Greek, Hebrew, Hindi, Hungarian, Indonesian, Italian, Japanese, Korean, Malay, Norwegian, Persian, Polish, Portuguese (Brazil), Romanian, Russian, Sinhala, Spanish (Mexico), Swedish, Tamil, Thai, Turkish, Ukrainian, Urdu, Uzbek, Vietnamese. No native speakers have checked them yet, so corrections are welcome.

## Install

Developed on Omarchy shell 4.6.3. It needs these programs:

- `mpv` plays the sounds
- `setpriv` (part of `util-linux`) makes sure mpv ends together with the shell
- `ffmpeg` and `python3` prepare your own sounds, and are not needed for the ships

```bash
omarchy plugin add https://github.com/RobertSchleebaum/omarchy-ship-sounds.git --enable
```

If the rocket doesn't appear, put it on the bar:

```bash
omarchy bar put robert.ship-sounds --section right
```

After an update, run `omarchy restart shell` to load the new code.

## Remove

```bash
omarchy plugin remove robert.ship-sounds
```

The plugin keeps two things of its own outside its folder, which you can delete afterwards: `~/.local/state/robert.ship-sounds.json` (chosen ship and volume) and `~/.cache/robert.ship-sounds` (prepared copies of your own sounds). Your files in `~/.local/share/raumschiff` are never changed.

The plugin makes no network connections. The GitHub button on the About page opens your browser.

## Your own sounds

Click **Open folder** in the popup and put audio files there (mp3, flac, ogg, opus, wav, m4a or aac). They appear as buttons the next time you open the popup. The folder is `~/.local/share/raumschiff`. Files from 2 seconds to 30 minutes long get their end blended into their start, so they loop without a click. Only real audio files are opened: playlists are refused, and neither `ffmpeg` nor `mpv` may use the network.

## Commands

For key bindings and scripts:

```bash
omarchy-shell ship-sounds toggle
omarchy-shell ship-sounds play voyager   # or iss, shuttle, sls, perseverance, cassini, juno, vanallen, kepler, sofia
omarchy-shell ship-sounds play hive      # or freighter, cruiser, runner, surveyor, moonshell, ring, tug
omarchy-shell ship-sounds volume 40      # percent
omarchy-shell ship-sounds beat 6         # 3, 6, 10, 16, or 0 for off
omarchy-shell ship-sounds strength 60    # strength of the beat, percent
omarchy-shell ship-sounds stop
omarchy-shell ship-sounds status
```

## Making the sounds again

`tools/make_ships.py` needs `numpy` and writes the loops as WAV files. The plugin plays FLAC, so convert them before putting them in `sounds/`:

```bash
python3 tools/make_ships.py OUTPUT_DIR
```

`tools/make_nasa.py` does the same for the NASA vehicles. It also needs `ffmpeg` and the recordings listed in [SOUNDS.md](SOUNDS.md), saved under the file names at the top of the script.

## Licence and credit

[MIT](LICENSE), for the code, the pictures and the computed sounds: you may use, change and share these. MIT asks only that its licence text stays with copies of them.

The nine NASA vehicle sounds are not covered by MIT and keep their own terms, which include crediting NASA and the University of Iowa: see [SOUNDS.md](SOUNDS.md).

A visible mention of this project is welcome, but not required:

> Ship Sounds by RobertSchleebaum, https://github.com/RobertSchleebaum/omarchy-ship-sounds (MIT)
