"""Check public/audio/ for the 12 expected Tamil vowel recordings (.mp3 or .wav).

Standard library only. Each vowel counts as present if either .mp3 or .wav exists.
Reports format, size in KB, and duration (via ffprobe if installed, or stdlib wave
for .wav when ffprobe is missing), and flags any file over 100 KB or over 2 seconds.
"""

from pathlib import Path
import shutil
import subprocess
import sys
import wave

AUDIO_DIR = Path(__file__).resolve().parent.parent / "public" / "audio"
EXPECTED_STEMS = [
    "vowel-a",
    "vowel-aa",
    "vowel-i",
    "vowel-ii",
    "vowel-u",
    "vowel-uu",
    "vowel-e",
    "vowel-ee",
    "vowel-ai",
    "vowel-o",
    "vowel-oo",
    "vowel-au",
]
FORMATS = ("mp3", "wav")

MAX_SIZE_KB = 100.0
MAX_DURATION_SEC = 2.0


def probe_duration_ffprobe(ffprobe_bin: str, file_path: Path) -> float | None:
    """Return audio duration in seconds via ffprobe, or None if unavailable/unreadable."""
    try:
        proc = subprocess.run(
            [
                ffprobe_bin,
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(file_path),
            ],
            capture_output=True,
            text=True,
            timeout=10,
        )
        if proc.returncode != 0:
            return None
        out = proc.stdout.strip()
        return float(out) if out else None
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


def probe_duration_wav(file_path: Path) -> float | None:
    """Return WAV duration in seconds using Python's stdlib wave module."""
    try:
        with wave.open(str(file_path), "rb") as wf:
            frames = wf.getnframes()
            rate = wf.getframerate()
            return frames / float(rate) if rate > 0 else None
    except (OSError, wave.Error, EOFError):
        return None


def main() -> int:
    ffprobe_bin = shutil.which("ffprobe")
    print(f"Audio directory: {AUDIO_DIR}")
    if ffprobe_bin:
        print(f"ffprobe: found ({ffprobe_bin})")
    else:
        print("ffprobe: NOT installed locally; skipping MP3 durations (WAV duration via stdlib wave).")
    print("")

    header = f"{'Vowel':<11} {'Exists':<8} {'Format':<9} {'Size (KB)':>10} {'Duration (s)':>14}  Flags"
    print(header)
    print("-" * len(header))

    present_count = 0
    flagged_count = 0

    for stem in EXPECTED_STEMS:
        found = [(ext, AUDIO_DIR / f"{stem}.{ext}") for ext in FORMATS if (AUDIO_DIR / f"{stem}.{ext}").is_file()]
        if not found:
            print(f"{stem:<11} {'NO':<8} {'-':<9} {'-':>10} {'-':>14}  MISSING")
            continue

        present_count += 1
        active_ext, active_path = found[0]
        fmt_label = "+".join(ext for ext, _ in found)

        size_bytes = active_path.stat().st_size
        size_kb = size_bytes / 1024.0
        flags: list[str] = []

        if size_bytes == 0:
            flags.append("EMPTY")
        if size_kb > MAX_SIZE_KB:
            flags.append(f"OVER {int(MAX_SIZE_KB)}KB")

        if ffprobe_bin:
            dur = probe_duration_ffprobe(ffprobe_bin, active_path)
            if dur is None and active_ext == "wav":
                dur = probe_duration_wav(active_path)
            if dur is None:
                dur_str = "error"
                flags.append("UNREADABLE")
            else:
                dur_str = f"{dur:.2f}"
                if dur > MAX_DURATION_SEC:
                    flags.append(f"OVER {MAX_DURATION_SEC:g}S")
        elif active_ext == "wav":
            dur = probe_duration_wav(active_path)
            if dur is None:
                dur_str = "error"
                flags.append("UNREADABLE")
            else:
                dur_str = f"{dur:.2f}"
                if dur > MAX_DURATION_SEC:
                    flags.append(f"OVER {MAX_DURATION_SEC:g}S")
        else:
            dur_str = "skipped"

        if flags:
            flagged_count += 1
        flag_str = ", ".join(flags) if flags else "OK"
        print(f"{stem:<11} {'YES':<8} {fmt_label:<9} {size_kb:>10.1f} {dur_str:>14}  {flag_str}")

    expected_filenames = {f"{stem}.{ext}" for stem in EXPECTED_STEMS for ext in FORMATS}
    extra_audio = sorted(
        p.name
        for ext in FORMATS
        for p in AUDIO_DIR.glob(f"*.{ext}")
        if p.name not in expected_filenames
    )
    print("")
    print(
        f"Summary: {present_count}/{len(EXPECTED_STEMS)} present (.mp3 or .wav), "
        f"{len(EXPECTED_STEMS) - present_count} missing, "
        f"{flagged_count} flagged (>100KB or >2s)."
    )
    if extra_audio:
        print(f"Extra audio files ignored by check: {', '.join(extra_audio)}")

    if "--strict" in sys.argv and (present_count < len(EXPECTED_STEMS) or flagged_count > 0):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
