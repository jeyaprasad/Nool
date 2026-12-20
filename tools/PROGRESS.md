# Nool Audit & Build Progress

## Done
- **STEP 1 — Settings & Level audit + clear bug fixes + Additions A–D**:
  - Completed and verified (streak reset, `body.text-large` scaling, hidden Language row, repeat-lesson half XP & zero leaf, 40 large-text screenshots in `step1-large-text-screens.pdf`, `NEEDS_REVIEW.md` entry).
- **STEP 2 — Progress safety + Additions A & B**:
  - Added `schemaVersion: 2`, `migrateState(raw)`, safe `loadState()`/`saveState()` (`didLastSaveFail()`), Export/Import/Reset UI, `step2-progress-safety.pdf`.
  - **Addition A**: Added `STORAGE_SAVE_WARNING` (`"Progress could not be saved on this device. Use Export progress to keep a copy."`) shown in Profile `[data-progress-status]` and Lesson complete `[data-complete-storage-warning]` whenever `saveState()` fails; logged in `NEEDS_REVIEW.md`; verified Light & Dark at `390×844` and `360×740` (`step2-additions-storage-warning.pdf`, `step2-additionA-profile-warning.pdf`, contrast `6.66–8.37:1`, `22px` top gap, `28px` tab-bar clearance).
  - **Addition B**: Hardened `validateImportedProgress` & `normalizeState` (strict type checks without string/null coercion, `MAX_IMPORT_BYTES = 1 MB` limit, numeric upper bounds `NUMERIC_CAPS`, `schemaVersion` checks on wrapper & inner state, stripping extra unknown keys during normalization). Verified all 6 adversarial/edge cases without overwriting existing profile (`0` errors).
  - Bumped service worker cache to `CACHE_NAME = 'nool-v12'` in `service-worker.js`.

## Half Done
- None (stopped cleanly before STEP 3 awaiting user `"continue"`).

## Next Action
- Wait for user `"continue"`, then execute **STEP 3 — Make units data-driven** (`src/data/units.json`, unit-agnostic `path.js` and `lesson.js`, `src/data/unit2-consonants.template.json` schema with empty arrays and English comments only / no Tamil, `tools/validate_data.py`, and Unit 1 walkthrough verification).
