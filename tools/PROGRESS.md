# Nool Audit & Build Progress

## Done
- **STEP 1 — Settings & Level audit + clear bug fixes**:
  - Audited Level hints (`starter` / `reader` / `scholar`), all Profile Settings rows, Daily Goal (`5` / `10` / `15`), and Streak / Leaves / XP rules across mocked dates (`2026-12-10` → `2026-12-11` → `2026-12-13`) in Playwright mobile emulation (`390×844`, Light & Dark).
  - Fixed missed-day streak reset (`normalizeState`, `loadState`, `getState` in `src/js/state.js`) and `body.text-large` token scaling (`src/css/base.css`).
- **STEP 1 Additions (A, B, C, D)**:
  - **A**: Hid the Language (`மொழி`) row in `index.html` using `hidden` + HTML comment while keeping `state.lang` and `<html lang>` intact.
  - **B**: Updated `recordLessonCompletion` in `src/js/state.js` and `src/js/app.js` so `+1` leaf (`ஓலை`) is awarded only on first completion of a lesson (consistent with `My Book` scroll slots), while repeat completions award `Math.floor(earnedXp / 2)` XP, `0` leaves, `+2` daily minutes, and still count for streak.
  - **C**: Verified all 10 screens with `textSize: 'large'` at `360×740` and `390×844` in Light & Dark (`40` screenshots exported as `step1-large-text-screens.pdf`); fixed Level & Goal `390×844` overflow, Lesson feedback monkey clearance, and Explore `ā · நெடில்` / `au · நெடில்` 2-line wrapping (`LAYOUT_ISSUES_FOUND: 0`, `CONSOLE_AND_PAGE_ERRORS: 0`).
  - **D**: Logged the mixed-language level setting label inconsistency (`தொடக்கம்` vs `Reader`/`Scholar`) in `NEEDS_REVIEW.md` without modifying it.
  - Bumped service worker cache to `CACHE_NAME = 'nool-v9'` in `service-worker.js`.

## Half Done
- None (stopped cleanly after STEP 1 additions, awaiting `"continue"` before STEP 2).

## Next Action
- Wait for user `"continue"`, then execute **STEP 2 — Progress safety** (Export/Import/Reset progress UI in Profile settings, `schemaVersion` + migration from `nool_state_v1`, corrupted/full `localStorage` handling, `NEEDS_REVIEW.md` entries, screenshots at `390×844` and `360×740` in Light & Dark as PDF).
