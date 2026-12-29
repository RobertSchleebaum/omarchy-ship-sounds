# Ship Sounds

Spaceship background sounds for the [Omarchy](https://omarchy.org) bar. Click the rocket, pick a ship, and its engine room hums along while you work. A detailed line drawing of the ship turns above the buttons.

<img src="pictures/popup.png" width="300" alt="The popup: a turning ship, five ship buttons, volume and binaural beat"> <img src="pictures/about.png" width="300" alt="The About page">

## The ships

| | |
|---|---|
| <img src="pictures/freighter.png" alt="Ore freighter"><br>**Ore freighter**: deep, even rumble, soft vents | <img src="pictures/cruiser.png" alt="Star cruiser"><br>**Star cruiser**: warm engine, quiet bridge, console notes |
| <img src="pictures/runner.png" alt="Long-range runner"><br>**Long-range runner**: smooth drive, soft shimmer, slow swells | <img src="pictures/surveyor.png" alt="Survey ship"><br>**Survey ship**: near-silent cabin, steady air, faint hum |
| <img src="pictures/hive.png" alt="Hive ship"><br>**Hive ship**: cold drone, slow pulse, ticking relays | <img src="pictures/probe.png" alt="Probe"><br>**Probe**: shown while one of your own sounds plays |

All sounds, names and hulls are original. The sounds are computed by `tools/make_ships.py`; nothing is taken from a film, series or game.

## Features

- Five seamless one-minute loops, with fades when you start, stop or switch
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

Click **Open folder** in the popup and put audio files there (mp3, flac, ogg, opus, wav, m4a or aac). They appear as buttons the next time you open the popup. The folder is `~/.local/share/raumschiff`. Files from 2 seconds to 30 minutes long get their end blended into their start, so they loop without a click.

## Commands

For key bindings and scripts:

```bash
omarchy-shell ship-sounds toggle
omarchy-shell ship-sounds play hive      # freighter, cruiser, runner, surveyor, hive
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

## Licence and credit

[MIT](LICENSE), for the code, sounds and pictures alike. You may use, change and share them, as long as the copyright and licence notice stays with every copy.

If you use the sounds, ships or code in your own work, please also name the source where people can see it:

> Ship Sounds by RobertSchleebaum, https://github.com/RobertSchleebaum/omarchy-ship-sounds (MIT)
