#!/usr/bin/env python3
"""Print the path of a cleanly looping version of an audio file.

The first seconds are removed and blended into the end, so the end runs into
the new start. Very short or long files are looped as they are.
Usage: prepare_loop.py FILE CACHE_DIR
"""
import hashlib, os, re, subprocess, sys
from pathlib import Path

RATE, LONGEST, KEEP = 48000, 30 * 60, 12


def main():
    src, cache = Path(sys.argv[1]), Path(sys.argv[2])
    info = src.stat()
    url = f"file:{src}"
    probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries",
                            "stream=codec_type:format=duration", "-of", "default=nw=1", url],
                           capture_output=True, text=True, timeout=20)
    if "codec_type=audio" not in probe.stdout:
        raise SystemExit("no audio in this file")
    found = re.search(r"duration=([\d.]+)", probe.stdout)
    seconds = float(found[1]) if found else 0
    if not 2 <= seconds <= LONGEST:
        print(src)
        return
    key = hashlib.sha256(f"{src}\0{info.st_mtime_ns}\0{info.st_size}".encode("utf-8", "surrogateescape")).hexdigest()
    out = cache / f"{key}.flac"
    if out.exists():
        os.utime(out)
        print(out)
        return
    cache.mkdir(parents=True, exist_ok=True)
    fade = int(min(3, seconds / 4) * RATE)
    graph = (f"[0:a:0]aresample={RATE},aformat=sample_fmts=s16:channel_layouts=stereo,asplit[a][b];"
             f"[a]atrim=start_sample={fade},asetpts=PTS-STARTPTS[body];"
             f"[b]atrim=end_sample={fade},asetpts=PTS-STARTPTS[head];"
             f"[body][head]acrossfade=ns={fade}:c1=qsin:c2=qsin[out]")
    part = cache / f"{key}.{os.getpid()}.part"
    try:
        done = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", url, "-filter_complex", graph,
                               "-map", "[out]", "-f", "flac", str(part)], capture_output=True, timeout=120)
        if done.returncode == 0:
            part.rename(out)
    except subprocess.TimeoutExpired:
        pass
    finally:
        part.unlink(missing_ok=True)
    old = sorted((f for f in cache.iterdir() if re.fullmatch(r"[0-9a-f]{64}\.flac", f.name)),
                 key=lambda f: f.stat().st_mtime, reverse=True)
    for f in old[KEEP:]:
        f.unlink()
    print(out if out.exists() else src)


if __name__ == "__main__":
    main()
