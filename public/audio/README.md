# Recorded Vowel Audio (`public/audio/`)

Place recorded audio files (`.mp3` or `.wav`) for the 12 Tamil vowels (`உயிர் எழுத்துகள்`) in this folder.
For each vowel, Nool checks `.mp3` first, then `.wav`, and falls back automatically to the device's browser voice if neither file is present.

## Required filenames (`mp3` or `wav`)

| Tamil | Roman | Filename (`mp3` or `wav`) |
|---|---|---|
| அ | `a` | `vowel-a.mp3` or `vowel-a.wav` |
| ஆ | `ā` | `vowel-aa.mp3` or `vowel-aa.wav` |
| இ | `i` | `vowel-i.mp3` or `vowel-i.wav` |
| ஈ | `ī` | `vowel-ii.mp3` or `vowel-ii.wav` |
| உ | `u` | `vowel-u.mp3` or `vowel-u.wav` |
| ஊ | `ū` | `vowel-uu.mp3` or `vowel-uu.wav` |
| எ | `e` | `vowel-e.mp3` or `vowel-e.wav` |
| ஏ | `ē` | `vowel-ee.mp3` or `vowel-ee.wav` |
| ஐ | `ai` | `vowel-ai.mp3` or `vowel-ai.wav` |
| ஒ | `o` | `vowel-o.mp3` or `vowel-o.wav` |
| ஓ | `ō` | `vowel-oo.mp3` or `vowel-oo.wav` |
| ஔ | `au` | `vowel-au.mp3` or `vowel-au.wav` |

## Recording steps

1. Start the local server and open the built-in recorder at `http://localhost:8080/tools/record.html` (`tools/record.html`).
2. Record in a **quiet room** with your phone or laptop microphone about a hand's width away.
3. Click **Record**, say the vowel sound once (not the letter's name), and click **Stop**. Silence trimming and loudness normalization run automatically in the browser.
4. Listen to the preview to confirm the clip is clean and **under 2 seconds** (`<= 100 KB`).
5. Click **Save** (or **Save all kept recordings**) and place the downloaded files into `public/audio/`.
6. Use `.mp3` or `.wav` with these exact 12 base names:
   `vowel-a`, `vowel-aa`, `vowel-i`, `vowel-ii`, `vowel-u`, `vowel-uu`, `vowel-e`, `vowel-ee`, `vowel-ai`, `vowel-o`, `vowel-oo`, `vowel-au` (`.mp3` or `.wav`).

## Verify locally

Run the standard-library check script from the project root:

```bash
python tools/check_audio.py
```

It counts each vowel as present if either `.mp3` or `.wav` exists, reports the format, size in KB, and duration, and flags any file over 100 KB or over 2 seconds.
