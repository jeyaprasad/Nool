"""Validate Nool unit data files under src/data/.

Standard library only. Reads src/data/units.json (or explicit JSON file paths)
and checks required fields, duplicate IDs/letters, audio names, and lengths.
"""

from pathlib import Path
import json
import re
import sys
import unicodedata

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"
MANIFEST_PATH = DATA_DIR / "units.json"
DEFAULT_ALLOWED_LENGTHS = {"short", "long"}
VALID_LESSON_TYPES = {"short-vs-long", "pairs", "review"}
AUDIO_STEM_RE = re.compile(r"^[a-z0-9-]+$")
TAMIL_CHAR_RE = re.compile(r"[\u0B80-\u0BFF]")


def roman_to_audio_slug(roman: str) -> str:
    if not isinstance(roman, str):
        return ""
    decomposed = unicodedata.normalize("NFD", roman)
    doubled = re.sub(r"([aeiouAEIOU])\u0304", r"\1\1", decomposed)
    stripped = "".join(ch for ch in doubled if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9-]+", "", stripped.lower())


def contains_tamil(obj) -> bool:
    if isinstance(obj, str):
        return bool(TAMIL_CHAR_RE.search(obj))
    if isinstance(obj, list):
        return any(contains_tamil(x) for x in obj)
    if isinstance(obj, dict):
        return any(contains_tamil(k) or contains_tamil(v) for k, v in obj.items())
    return False


def resolve_audio_name(letter_obj: dict, unit_data: dict, manifest_entry: dict | None) -> str:
    explicit = letter_obj.get("audio")
    if isinstance(explicit, str) and explicit.strip():
        stem = explicit.strip()
        for ext in (".mp3", ".wav"):
            if stem.endswith(ext):
                stem = stem[: -len(ext)]
        return stem
    slug = roman_to_audio_slug(letter_obj.get("roman", ""))
    if not slug:
        return ""
    prefix = unit_data.get("audioPrefix")
    if not isinstance(prefix, str):
        prefix = (manifest_entry or {}).get("audioPrefix", "")
    if not isinstance(prefix, str):
        prefix = ""
    return f"{prefix}{slug}"


def validate_template(file_path: Path, data: dict) -> dict:
    errors: list[str] = []
    for req in ("unit", "title", "letters", "lessons"):
        if req not in data:
            errors.append(f"missing '{req}'")
    if data.get("letters") != []:
        errors.append("template 'letters' must be []")
    if data.get("lessons") != []:
        errors.append("template 'lessons' must be []")
    if contains_tamil(data):
        errors.append("template must not contain Tamil text")
    return {
        "unit": str(data.get("unit", "-")),
        "file": str(file_path.relative_to(ROOT)).replace("\\", "/"),
        "status": "TEMPLATE" if not errors else "FAIL",
        "letters": "0",
        "lessons": "0",
        "audio_ok": "-",
        "dup_ids": "0",
        "bad_len": "0",
        "errors": errors,
    }


def validate_unit_file(file_path: Path, manifest_entry: dict | None = None) -> dict:
    rel_file = str(file_path.relative_to(ROOT)).replace("\\", "/")
    try:
        data = json.loads(file_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return {
            "unit": str((manifest_entry or {}).get("id", "-")),
            "file": rel_file,
            "status": "FAIL",
            "letters": "0",
            "lessons": "0",
            "audio_ok": "0/0",
            "dup_ids": "-",
            "bad_len": "-",
            "errors": [f"JSON error: {exc}"],
        }

    is_template = bool((manifest_entry or {}).get("template")) or file_path.name.endswith(".template.json")
    if is_template:
        return validate_template(file_path, data)

    errors: list[str] = []
    unit_num = data.get("unit")
    if not isinstance(unit_num, int) or unit_num < 1:
        errors.append("missing/invalid 'unit'")

    title = data.get("title")
    if not isinstance(title, dict) or not isinstance(title.get("ta"), str) or not title.get("ta").strip():
        errors.append("missing 'title.ta'")
    if not isinstance(title, dict) or not isinstance(title.get("en"), str) or not title.get("en").strip():
        errors.append("missing 'title.en'")

    letters = data.get("letters")
    lessons = data.get("lessons")
    if not isinstance(letters, list) or len(letters) == 0:
        errors.append("missing/empty 'letters'")
        letters = []
    if not isinstance(lessons, list) or len(lessons) == 0:
        errors.append("missing/empty 'lessons'")
        lessons = []

    allowed_lengths = data.get("allowedLengths")
    if isinstance(allowed_lengths, list) and len(allowed_lengths) > 0:
        valid_lengths = {str(x) for x in allowed_lengths}
    else:
        valid_lengths = DEFAULT_ALLOWED_LENGTHS

    seen_glyphs: set[str] = set()
    dup_glyphs = 0
    audio_valid = 0
    bad_lengths = 0

    for idx, item in enumerate(letters):
        if not isinstance(item, dict):
            errors.append(f"letters[{idx}] not an object")
            continue
        glyph = item.get("letter")
        roman = item.get("roman")
        length = item.get("length")
        if not isinstance(glyph, str) or not glyph.strip():
            errors.append(f"letters[{idx}] missing 'letter'")
        elif glyph in seen_glyphs:
            dup_glyphs += 1
            errors.append(f"duplicate letter '{glyph}'")
        else:
            seen_glyphs.add(glyph)

        if not isinstance(roman, str) or not roman.strip():
            errors.append(f"letters[{idx}] missing 'roman'")

        audio_name = resolve_audio_name(item, data, manifest_entry)
        if audio_name and AUDIO_STEM_RE.match(audio_name):
            audio_valid += 1
        else:
            errors.append(f"letters[{idx}] missing/invalid audio name")

        if not isinstance(length, str) or length not in valid_lengths:
            bad_lengths += 1
            errors.append(f"letters[{idx}] invalid length '{length}'")

    seen_lesson_ids: set[int] = set()
    dup_lesson_ids = 0
    for idx, lesson in enumerate(lessons):
        if not isinstance(lesson, dict):
            errors.append(f"lessons[{idx}] not an object")
            continue
        lid = lesson.get("id")
        if not isinstance(lid, int) or lid < 1:
            errors.append(f"lessons[{idx}] missing/invalid 'id'")
        elif lid in seen_lesson_ids:
            dup_lesson_ids += 1
            errors.append(f"duplicate lesson id {lid}")
        else:
            seen_lesson_ids.add(lid)

        l_letters = lesson.get("letters")
        l_type = lesson.get("type")
        if l_letters is not None:
            if not isinstance(l_letters, list) or len(l_letters) == 0:
                bad_lengths += 1
                errors.append(f"lesson {lid}: empty/invalid 'letters' array")
            else:
                for g in l_letters:
                    if g not in seen_glyphs:
                        errors.append(f"lesson {lid}: unknown letter '{g}'")
        elif l_type in VALID_LESSON_TYPES:
            if l_type in ("short-vs-long", "pairs") and "pairs" in lesson:
                pairs = lesson.get("pairs")
                if not isinstance(pairs, list) or len(pairs) == 0:
                    bad_lengths += 1
                    errors.append(f"lesson {lid}: empty 'pairs'")
                else:
                    for pair in pairs:
                        if not isinstance(pair, list) or len(pair) != 2:
                            bad_lengths += 1
                            errors.append(f"lesson {lid}: pair must have length 2")
        else:
            errors.append(f"lesson {lid}: missing 'letters' or valid 'type'")

    return {
        "unit": str(unit_num if unit_num is not None else "-"),
        "file": rel_file,
        "status": "OK" if not errors else "FAIL",
        "letters": str(len(letters)),
        "lessons": str(len(lessons)),
        "audio_ok": f"{audio_valid}/{len(letters)}",
        "dup_ids": str(dup_lesson_ids + dup_glyphs),
        "bad_len": str(bad_lengths),
        "errors": errors,
    }


def main(argv: list[str]) -> int:
    rows: list[dict] = []
    manifest_errors: list[str] = []

    if len(argv) > 1:
        targets = []
        manifest_by_file: dict[Path, dict] = {}
        if MANIFEST_PATH.is_file():
            manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            for entry in manifest.get("units", []):
                if isinstance(entry.get("file"), str):
                    manifest_by_file[(ROOT / entry["file"]).resolve()] = entry
        for arg in argv[1:]:
            p = (Path(arg) if Path(arg).is_absolute() else ROOT / arg).resolve()
            rows.append(validate_unit_file(p, manifest_by_file.get(p)))
    else:
        if not MANIFEST_PATH.is_file():
            print(f"ERROR: Missing manifest {MANIFEST_PATH}")
            return 1
        manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        entries = manifest.get("units", [])
        seen_unit_ids = set()
        seen_orders = set()
        seen_files: set[Path] = set()
        for entry in entries:
            uid = entry.get("id")
            order = entry.get("order")
            if uid in seen_unit_ids:
                manifest_errors.append(f"Duplicate unit id in units.json: {uid}")
            seen_unit_ids.add(uid)
            if order in seen_orders:
                manifest_errors.append(f"Duplicate order in units.json: {order}")
            seen_orders.add(order)
            if not isinstance(entry.get("lockedByDefault"), bool):
                manifest_errors.append(f"Unit {uid} missing boolean lockedByDefault")
            fpath = (ROOT / entry["file"]).resolve()
            seen_files.add(fpath)
            rows.append(validate_unit_file(fpath, entry))

        for extra in sorted(DATA_DIR.glob("unit*.json")):
            if extra.resolve() != MANIFEST_PATH.resolve() and extra.resolve() not in seen_files:
                rows.append(validate_unit_file(extra.resolve(), None))

    header = f"{'Unit':<5} {'File':<42} {'Status':<9} {'Letters':>7} {'Lessons':>7} {'Audio':>7} {'DupIDs':>6} {'Lengths':>7}  Issues"
    print(header)
    print("-" * len(header))
    for r in rows:
        issue_str = "; ".join(r["errors"]) if r["errors"] else "none"
        print(
            f"{r['unit']:<5} {r['file']:<42} {r['status']:<9} "
            f"{r['letters']:>7} {r['lessons']:>7} {r['audio_ok']:>7} {r['dup_ids']:>6} {r['bad_len']:>7}  {issue_str}"
        )

    if manifest_errors:
        print("\nManifest errors:")
        for me in manifest_errors:
            print(f"  - {me}")

    ok_count = sum(1 for r in rows if r["status"] == "OK")
    tmpl_count = sum(1 for r in rows if r["status"] == "TEMPLATE")
    fail_count = sum(1 for r in rows if r["status"] == "FAIL") + len(manifest_errors)
    print(f"\nSummary: {ok_count} OK, {tmpl_count} TEMPLATE, {fail_count} FAIL")
    return 0 if fail_count == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
