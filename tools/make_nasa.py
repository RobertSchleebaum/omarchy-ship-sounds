#!/usr/bin/env python3
"""Turn NASA and University of Iowa recordings into calm 60-second loops.

Each recording is cut to a part without speech, slowed where noted, evened out,
softened, given a little room and made to loop. SOUNDS.md lists the sources.
Usage: make_nasa.py RECORDINGS_DIR OUTPUT_DIR [NAME...]
"""
import subprocess, sys, wave
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
from make_ships import SR, SECONDS, N, F, ear_level

FADE = 3 * SR
# name: file, first and last second used, speed, low cut Hz, high cut Hz, room, stitch short steady sounds
RECIPES = {
    "shuttle":      ("shuttle-131.mp3", 1.0, 17.5, 0.8, 35, 420, .25, True),
    "sls":          ("sls.mp3", 5.0, 22.5, 0.7, 35, 330, .25, True),
    "perseverance": ("rover-raw.wav", None, None, 0.8, 50, 320, .55, False),
    "voyager":      ("voyager-bow.mp3", 27.5, 87.0, 0.8, 45, 520, .35, False),
    "cassini":      ("cassini-skr1.wav", 5.0, 72.0, 0.5, 50, 480, .60, False),
    "juno":         ("ganymede.wav", 3.0, 47.0, 0.45, 50, 480, .60, False),
    "vanallen":     ("chorus.mp3", 0.3, 29.5, 0.4, 45, 520, .65, False),
    "kepler":       ("kepler-b.mp3", 4.5, 7.9, 0.8, 40, 700, .45, True),
    "sofia":        ("sofia.mp3", 12.0, 25.0, 0.8, 40, 600, .25, True),
}


def read(path, speed):
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file", "-i", str(path),
                          "-ac", "2", "-ar", str(round(SR / speed)), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2).astype(float)


def even(x, seconds, strength):
    """Pull slow changes of loudness towards the average."""
    n = int(seconds * SR)
    power = np.convolve((x ** 2).mean(1), np.hanning(n) / np.hanning(n).sum(), "same") if n < 4000 else smooth((x ** 2).mean(1), n)
    level = np.sqrt(power) + 1e-9
    return x * ((np.sqrt(np.mean(power)) / np.maximum(level, np.sqrt(np.mean(power)) * .08)) ** strength)[:, None]


def smooth(p, n):
    size = 1 << int(np.ceil(np.log2(p.size + n)))
    k = np.hanning(n); k /= k.sum()
    y = np.fft.irfft(np.fft.rfft(p, size) * np.fft.rfft(k, size), size)[n // 2:n // 2 + p.size]
    edge = np.fft.irfft(np.fft.rfft(np.ones(p.size), size) * np.fft.rfft(k, size), size)[n // 2:n // 2 + p.size]
    return np.maximum(y / np.maximum(edge, .1), 0)


def stitch(x, rng, need):
    """Overlap long random pieces of a steady sound until it is long enough."""
    piece, half = min(int(6 * SR), x.shape[0] - 1), min(int(6 * SR), x.shape[0] - 1) // 2
    window = np.sin(np.pi * (np.arange(piece) + .5) / piece)[:, None]
    out = np.zeros((need + piece, 2))
    for at in range(0, need, half):
        start = rng.integers(0, x.shape[0] - piece)
        out[at:at + piece] += x[start:start + piece] * window
    return out[half:half + need]


def quietest_steady(x, length):
    """The stretch whose loudness changes least from second to second."""
    level = np.log(np.sqrt(np.add.reduceat((x ** 2).mean(1), np.arange(0, x.shape[0] - SR, SR)) / SR) + 1e-6)
    n = length // SR + 1
    on = level > np.percentile(level, 40)
    score = [np.std(level[i:i + n]) - on[i:i + n].mean() for i in range(level.size - n)]
    i = int(np.argmin(score))
    return i * SR


def make(name, folder):
    file, a, b, speed, low, high, room, steady = RECIPES[name]
    rng = np.random.default_rng(len(name) * 97 + ord(name[0]))
    x, need = read(folder / file, speed), N + FADE
    if a is None:
        start = quietest_steady(x, need)
        print(f"  {name}: uses {start / SR:.0f}-{(start + need) / SR:.0f} s")
        x = x[start:start + need]
    else:
        x = x[int(a / speed * SR):int(b / speed * SR)]
    # Tame clicks first, then slow swings.
    x = x - x.mean(0)
    x = even(x, .06, .8 if name in ("perseverance", "vanallen") else .45)
    x = even(x, 2.5, .75)
    if steady or x.shape[0] < need:
        x = stitch(x, rng, need) if steady else np.concatenate([x[:-FADE], blend(x[-FADE:], x[:FADE]), x[FADE:]])[:need]
    if x.shape[0] < need:
        raise SystemExit(f"{name}: too short, {x.shape[0] / SR:.1f} s")
    x = x[:need]
    # Blend the end into the start; from here on everything wraps round.
    x = np.concatenate([blend(x[N:], x[:FADE]), x[FADE:N]])
    f = np.maximum(F, 1)
    shape = 1 / np.sqrt(1 + (low / f) ** 6) / np.sqrt(1 + (f / high) ** 4)
    out = np.zeros((N, 2))
    t = np.arange(int(3.5 * SR)) / SR
    for c in range(2):
        tail = np.zeros(N)
        tail[:t.size] = rng.standard_normal(t.size) * np.exp(-t * 2.2) * np.minimum(1, t / .02)
        wet = np.fft.rfft(tail) / np.sqrt(np.sum(tail ** 2))
        out[:, c] = np.fft.irfft(np.fft.rfft(x[:, c]) * shape * ((1 - room) + room * wet), N)
    if name in ("perseverance", "vanallen", "cassini"):   # still uneven: once more, wrapping round
        ring = np.concatenate([out[-FADE:], out, out[:FADE]])
        out = even(even(ring, .25, .5), 2, .6)[FADE:-FADE]
    return out


def blend(old, new):
    t = np.linspace(0, np.pi / 2, old.shape[0])[:, None]
    return old * np.cos(t) + new * np.sin(t)


def main():
    folder, target = Path(sys.argv[1]), Path(sys.argv[2])
    target.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[3:] or RECIPES:
        x = make(name, folder)
        x *= 10 ** ((EAR - ear_level(x)) / 20)
        peak = np.abs(x).max()
        if peak > .7:                      # round off the few peaks that stick out
            x = np.where(np.abs(x) > .45, np.sign(x) * (.45 + .3 * np.tanh((np.abs(x) - .45) / .3)), x)
        with wave.open(str(target / f"{name}.wav"), "wb") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
        print(f"  {name}: peak before rounding {peak:.2f}")


EAR = -37.0   # the same as the original ships

if __name__ == "__main__":
    main()
