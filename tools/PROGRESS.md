# Nool Audit & Build Progress

## Done
- **STEP 1 — Settings & Level audit + clear bug fixes + Additions A–D**: Complete and verified.
- **STEP 2 — Progress safety + Additions A & B + Correction**: Committed (`37828f2`) and updated:
  - Fixed `resetProgress()` in `src/js/state.js` to clear ONLY progress (`xp`, `leaves`, `streak`, `completedLessons`, `dailyMinutesToday`, `dailyDate`, `lastLessonDate`) while keeping preferences (`theme`, `textSize`, `sound`, `level`, `lang`, `dailyGoal`, `onboarded`). Verified Import restores both preferences and progress.
- **STEP 3 — Make units data-driven**:
  - Created `src/data/units.json` (`id`, `order`, `file`, `audioPrefix`, `lockedByDefault`).
  - Created `src/data/unit2-consonants.template.json` (schema only, empty arrays, English comments only, no Tamil).
  - Refactored `src/js/lesson.js` (`romanToAudioSlug`, `getRecordedAudioUrls`, `loadUnitsManifest`, `loadUnitData`, data-driven `deriveLessonPairs`, async `unitFile` support in `mountLesson`) and `src/js/path.js` (`getNodeBadge` from data, `buildPathGeometry` scaling `.river` height + SVG `viewBox` + smooth S-curve trail dynamically for any lesson count while keeping `N=5` Unit 1 identical, async `unitFile` support in `renderPath`, `getNextLessonId` using passed `completedLessons`), and updated `src/js/app.js` to load via `units.json` with zero vowel-specific code left in `path.js` / `lesson.js`.
  - Added `./src/data/units.json` to `PRECACHE_URLS` and bumped `CACHE_NAME` to `'nool-v15'` in `service-worker.js`.
  - Verified dynamic path scaling across `N=1, 2, 3, 5, 7, 10` at `390×844` and `360×740` Light & Dark (`step3-dynamic-paths-3-7-10.pdf`): `0` overflows, `0` banner/peek overlaps, `>= 28px` tab-bar clearance when scrolled to bottom, `<= 0.41px` trail distance on dynamic counts, and identical `N=5` Unit 1 centres/trail.
  - Created `tools/validate_data.py` (stdlib only) checking required fields, duplicate IDs/letters, audio names, and lengths; verified Unit 1 (`1 OK, 1 TEMPLATE, 0 FAIL`) and full Unit 1 walkthrough via `tools/verify_walkthrough.py` (`0` errors across Light/Dark `390×844` and `360×740`).

## Half Done
- None (stopped cleanly at the end of STEP 3 awaiting `"continue"`).

## Next Action
- Wait for user `"continue"`, then execute **STEP 4 — One regression suite** (`tools/test_all.py` covering Light/Dark at `390×844` & `360×740`, Welcome → Level & Goal → Learn → full lesson with 1 wrong + 1 right → Lesson complete → Practice → Explore → Profile → theme switch → reload theme persistence → offline reload with `context.set_offline(True)`, printing PASS/FAIL + measured value per check and total).
