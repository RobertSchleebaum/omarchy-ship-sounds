#!/usr/bin/env python3
"""Synthesise five original spaceship ambiences as seamless loops.

Noise is shaped in the frequency domain, so it is periodic over the loop.
Tones and slow pulses are snapped to whole cycles per loop. Events wrap round
the end. Also makes the binaural beats: one pure tone per ear, a few Hz apart.
Usage: make_ships.py OUTPUT_DIR
"""
import sys, wave
from pathlib import Path
import numpy as np

SR, SECONDS = 48000, 60
N = SR * SECONDS
T = np.arange(N) / SR
F = np.fft.rfftfreq(N, 1 / SR)


def snap(hz):
    return max(1, round(hz * SECONDS)) / SECONDS


def tone(hz, phase=0.0):
    return np.sin(2 * np.pi * snap(hz) * T + phase)


def slow(hz, low, high, phase=0.0):
    return low + (high - low) * (0.5 + 0.5 * tone(hz, phase))


def noise(rng, low, high, tilt=0.0):
    """Noise between low and high Hz; tilt is the amplitude slope exponent."""
    safe = np.maximum(F, 1.0)
    shape = safe ** tilt / np.sqrt(1 + (low / safe) ** 6) / np.sqrt(1 + (safe / high) ** 6)
    shape[0] = 0
    x = np.fft.irfft(shape * np.exp(2j * np.pi * rng.random(F.size)), N)
    return x / np.sqrt(np.mean(x ** 2))


def place(track, sound, at):
    idx = (int(at * SR) + np.arange(sound.size)) % N
    track[idx] += sound


def stereo(mid, left, right):
    return np.stack([mid + left, mid + right], axis=1)


def freighter(rng):
    """Old ore hauler at cruise: deep, even rumble for hours of listening."""
    hum = sum(a * tone(h, p) for h, a, p in
              [(48, .34, 0), (72, .3, .8), (96, .5, 1), (96.2, .3, 2), (144, .3, .5), (192, .14, 1.7)])
    hum *= slow(1 / 12, .9, 1)
    rumble = noise(rng, 55, 210, -.7) * slow(1 / 20, .85, 1)
    def vents():
        return noise(rng, 180, 900, -1.0) * slow(1 / 30, .6, 1)
    mid = .4 * hum + .4 * rumble
    return stereo(mid, .07 * vents(), .07 * vents())


def cruiser(rng):
    """Bright explorer: warm steady engine and a quiet bridge."""
    engine = sum(a * tone(h, p) for h, a, p in
                 [(82, .5, 0), (123, .32, 1), (164.4, .16, 2), (246, .04, .4)]) * slow(1 / 15, .88, 1)
    bed = noise(rng, 55, 190, -1.0)
    def room():
        return noise(rng, 90, 320, -1.2)
    # Console notes used to sound here. The same random numbers are still drawn,
    # so the rest stays exactly the sound people know.
    at = 6.0
    while at < SECONDS - 3:
        rng.uniform(.3, .7), rng.choice(4)
        at += rng.uniform(9, 15)
    mid = .4 * engine + .26 * bed
    return stereo(mid, .06 * room(), .06 * room())


def runner(rng):
    """Sleek long-range ship: smooth drive, low shimmer, long gentle swells."""
    drive = (.45 * tone(92) + .3 * tone(92.1, 1) + .24 * tone(138, 2) + .1 * tone(184.2, .7))
    bed = noise(rng, 55, 170, -1.0) * slow(1 / 20, .85, 1)
    swell = noise(rng, 90, 300, -1.0) * slow(1 / 30, .2, 1, 1.2)
    def shimmer(sign):
        return sum(tone(h + sign * .05, p) * slow(r, 0, 1, p + sign)
                   for h, r, p in ((230, 1 / 20, 0), (276, 1 / 15, 2), (345, 1 / 30, 4)))
    mid = .42 * drive + .26 * bed + .08 * swell
    return stereo(mid, .014 * shimmer(1), .014 * shimmer(-1))


def surveyor(rng):
    """Quiet survey ship: soft low air and a faint electrical hum."""
    hum = sum(a * tone(h, p) for h, a, p in [(75, .35, .5), (100, .5, 0), (150, .16, 1), (200, .1, 2)])
    def air():
        return noise(rng, 70, 260, -1.1) * slow(1 / 30, .85, 1)
    mid = .24 * hum + .2 * air()
    return stereo(mid, .08 * air(), .08 * air())


def hive(rng):
    """Cold machine hive: uneven tones, a slow deep pulse, relays all around."""
    drone = sum(a * tone(h, p) * slow(r, .55, 1, p) for h, a, r, p in
                [(61, .4, 1 / 15, 0), (87.4, .42, 1 / 12, 1.3), (113.1, .36, 1 / 20, 2.6),
                 (159.7, .22, 1 / 10, .8), (226.9, .12, 1 / 15, 3.9), (331.3, .06, 1 / 12, 5)])
    pulse = noise(rng, 60, 180, -.5) * slow(.2, .12, 1) ** 3
    def halls():
        return noise(rng, 110, 380, -1.1) * slow(1 / 20, .6, 1)
    relays = np.zeros((2, N))
    at = .4
    while at < SECONDS:
        pan, hz = rng.uniform(.08, .92), rng.uniform(600, 1300)
        for k in range(rng.integers(1, 5)):
            t = np.arange(int(.05 * SR)) / SR
            tick = (np.sin(2 * np.pi * hz * t) + .5 * np.sin(2 * np.pi * hz * 1.53 * t)) * np.exp(-t * 130)
            tick *= np.minimum(1, t / .003) * np.minimum(1, (.05 - t) / .01)
            place(relays[0], tick * (1 - pan), at + k * .085)
            place(relays[1], tick * pan, at + k * .085)
        at += rng.uniform(.5, 2.2)
    mid = .4 * drone + .3 * pulse
    return stereo(mid, .07 * halls() + .035 * relays[0], .07 * halls() + .035 * relays[1])


def moonshell(rng):
    """Riveted iron shell: a slow brass hum and soft wind outside."""
    brass = sum(a * tone(h, p) * slow(r, .75, 1, p) for h, a, r, p in
                [(65, .34, 1 / 20, 0), (97.5, .46, 1 / 15, .9), (130, .4, 1 / 12, 2), (130.15, .2, 1 / 20, 3.1),
                 (195, .2, 1 / 10, 1.4), (260, .07, 1 / 15, 4)])
    iron = noise(rng, 55, 180, -.9)
    def wind():
        return noise(rng, 150, 520, -.9) * (.55 * slow(1 / 20, .3, 1, rng.uniform(0, 6)) + .45 * slow(1 / 12, .3, 1, rng.uniform(0, 6)))
    mid = .4 * brass + .2 * iron
    return stereo(mid, .085 * wind(), .085 * wind())


def ring(rng):
    """Slow ship with a turning ring: airy hum that swells and drifts round."""
    hum = sum(a * tone(h, p) for h, a, p in [(70, .4, 0), (105, .46, 1), (105.1, .22, 2.5), (140, .26, .6), (210, .1, 2)])
    turn = 1 / 15                       # one turn of the ring in 15 s
    air = noise(rng, 90, 380, -1.0)
    def side(phase):
        return .1 * noise(rng, 100, 340, -1.0) + .13 * air * slow(turn, .1, 1, phase) + .1 * tone(157.5, 1) * slow(turn, 0, 1, phase)
    mid = .3 * hum * slow(turn, .8, 1) + .12 * noise(rng, 55, 160, -.9)
    return stereo(mid, side(0), side(np.pi))


def tug(rng):
    """Worn salvage tug: a warm engine that never runs quite evenly."""
    engine = sum(a * tone(h, p) for h, a, p in
                 [(54, .4, 0), (81, .42, 1.1), (108, .46, .4), (108.3, .24, 2), (162, .24, 1.6), (216, .09, .2)])
    lope = 1 + .09 * tone(.8) + .06 * tone(1.25, 1) + .05 * tone(.35, 2)
    rumble = noise(rng, 50, 230, -.7) * (1 + .1 * tone(.8, .5)) * slow(1 / 20, .85, 1)
    def plates():
        return noise(rng, 170, 700, -1.0) * slow(1 / 12, .5, 1, rng.uniform(0, 6))
    mid = .38 * engine * lope + .36 * rumble
    return stereo(mid, .07 * plates(), .07 * plates())


def iss(rng):
    """Space station cabin, imagined: many fans, moving air, a pump far off."""
    fans = sum(a * tone(h, p) * slow(r, .8, 1, p) for h, a, r, p in
               [(80, .4, 1 / 20, 0), (120, .5, 1 / 15, 1), (120.2, .3, 1 / 12, 2.4), (160, .24, 1 / 20, .7),
                (240, .12, 1 / 15, 3), (360, .03, 1 / 12, 1.9)])
    def air():
        return noise(rng, 90, 430, -.8) * slow(1 / 30, .85, 1)
    pump = tone(100, .4) * slow(1 / 10, 0, 1) ** 2
    mid = .27 * fans + .24 * air() + .05 * pump
    return stereo(mid, .1 * air(), .1 * air())


BEATS = (3, 6, 10, 16)


def beat(hz):
    """300 Hz in the middle, clear of every ship's own tones."""
    return .06 * np.stack([tone(300 - hz / 2), tone(300 + hz / 2)], axis=1)


def save(path, x):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).round().astype("<i2").tobytes())


def ear_level(x):
    """A-weighted level in dB: hiss counts far more than low rumble."""
    f2 = F ** 2
    a = 1.2589 * 12194 ** 2 * f2 ** 2 / ((f2 + 20.6 ** 2) * (f2 + 12194 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)))
    power = np.mean(np.abs(np.fft.rfft(x, axis=0)) ** 2, axis=1) * a ** 2
    return 10 * np.log10(2 * power.sum() / N ** 2)


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for seed, (name, build, level) in enumerate((("freighter", freighter, -21), ("cruiser", cruiser, -21),
                                                 ("runner", runner, -21), ("surveyor", surveyor, -27),
                                                 ("hive", hive, -21), ("moonshell", moonshell, -22),
                                                 ("ring", ring, -22), ("tug", tug, -21),
                                                 ("iss", iss, -26)), 11):
        x = build(np.random.default_rng(seed))
        x -= x.mean(axis=0)
        x *= 10 ** (level / 20) / np.sqrt(np.mean(x ** 2))
        peak = np.abs(x).max()
        if peak > .89:
            raise SystemExit(f"{name}: peak {peak:.2f} leaves no headroom")
        save(out / f"{name}.wav", x)
        step = np.abs(np.diff(x, axis=0))
        seam = np.abs(x[0] - x[-1]).max()
        spec = np.abs(np.fft.rfft(x.mean(axis=1))) ** 2
        share = spec[F > 80].sum() / spec.sum()
        print(f"{name}: peak {20*np.log10(peak):.1f} dB, seam {seam:.4f} vs 99.9% step {np.quantile(step,.999):.4f}, energy above 80 Hz {share:.0%}, ear level {ear_level(x):.1f} dB")
    for hz in BEATS:
        x = beat(hz)
        save(out / f"beat-{hz}.wav", x)
        print(f"beat {hz} Hz: ear level {ear_level(x):.1f} dB")


if __name__ == "__main__":
    main()
