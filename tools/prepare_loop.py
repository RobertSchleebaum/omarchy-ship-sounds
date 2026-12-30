#!/usr/bin/env python3
"""Print the path of a cleanly looping version of an audio file.

The first seconds are removed and blended into the end, so the end runs into
the new start. Very short files are only converted; long ones are copied into a
fresh container. Only the path of a file made here is ever printed: an audio
file's name proves nothing, and FFmpeg would follow addresses inside a playlist.
Usage: prepare_loop.py FILE CACHE_DIR
"""
import hashlib, os, re, subprocess, sys
from pathlib import Path

RATE, LONGEST, KEEP = 48000, 30 * 60, 12
# Local files in plain audio formats only: no playlists, no network.
SAFE = ["-protocol_whitelist", "file", "-format_whitelist", "mp3,flac,ogg,wav,aac,mov"]
CODECS = {"mp3", "mp3float", "flac", "vorbis", "opus", "aac", "alac"}


def main():
    src, cache = Path(sys.argv[1]), Path(sys.argv[2])
    info = src.stat()
    url = f"file:{src}"
    probe = subprocess.run(["ffprobe", "-v", "error", *SAFE, "-select_streams", "a:0", "-show_entries",
                            "stream=codec_type,codec_name:format=duration", "-of", "default=nw=1", url],
                           capture_output=True, text=True, timeout=20)
    if "codec_type=audio" not in probe.stdout:
        raise SystemExit("no audio in this file")
    codec = re.search(r"codec_name=(\w+)", probe.stdout)[1]
    if codec not in CODECS and not codec.startswith("pcm_"):
        raise SystemExit("unsupported audio format")
    found = re.search(r"duration=([\d.]+)", probe.stdout)
    seconds = float(found[1]) if found else 0
    key = hashlib.sha256(f"{src}\0{info.st_mtime_ns}\0{info.st_size}".encode("utf-8", "surrogateescape")).hexdigest()
    out = cache / f"{key}.{'mka' if seconds > LONGEST else 'flac'}"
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
    if seconds > LONGEST:
        how = ["-map", "0:a:0", "-c", "copy", "-map_metadata", "-1", "-map_chapters", "-1", "-f", "matroska"]
    elif seconds < 2:
        how = ["-map", "0:a:0", "-ar", str(RATE), "-ac", "2", "-sample_fmt", "s16", "-map_metadata", "-1", "-f", "flac"]
    else:
        how = ["-filter_complex", graph, "-map", "[out]", "-f", "flac"]
    part = cache / f"{key}.{os.getpid()}.part"
    try:
        done = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *SAFE, "-i", url, *how, str(part)],
                              capture_output=True, timeout=120)
        if done.returncode == 0:
            part.rename(out)
    except subprocess.TimeoutExpired:
        pass
    finally:
        part.unlink(missing_ok=True)
    old = sorted((f for f in cache.iterdir() if re.fullmatch(r"[0-9a-f]{64}\.(flac|mka)", f.name)),
                 key=lambda f: f.stat().st_mtime, reverse=True)
    for f in old[KEEP:]:
        f.unlink()
    if not out.exists():
        raise SystemExit("this file could not be prepared")
    print(out)


if __name__ == "__main__":
    main()
