# Nool Audit & Build Progress

## Done
- **STEP 1 — Settings & Level audit + clear bug fixes + Additions A–D**: Complete and verified.
- **STEP 2 — Progress safety + Additions A & B + Correction**: Committed (`37828f2`) + `resetProgress()` preference preservation committed (`08c2ca5`).
- **STEP 3 — Make units data-driven**: Committed (`08c2ca5`), including dynamic path scaling (`buildPathGeometry`) verified across `N=1, 2, 3, 5, 7, 10`.
- **STEP 4 — One regression suite**:
  - Updated [test_all.py](file:///d:/Projects/Nool/tools/test_all.py) (Playwright mobile emulation `is_mobile=True, DPR=2`) testing Light & Dark at `390×844` and `360×740`:
    - Discloses seeded initial state at top of output (`sound: false`, `level: "starter"`, `dailyGoal: 10`, `textSize: "medium"`).
    - Adds `sound-on-audio-fallback` per run (`sound: true` isolated spy proving `.mp3` → `.wav` → `speechSynthesis` `ta-IN` fallback order).
    - Expands `offline-reload` (`context.set_offline(True)`) to cover Profile reload, Learn path, and Lesson (with answer check), verifying mascot `naturalWidth > 0` and `document.fonts.check` for loaded fonts while offline.
    - Prints per-run `RUN_SUMMARY | <tag> | 13/13 PASS` and computes `TOTAL` by counting `PASS | ` / `FAIL | ` output lines.
  - Result: `TOTAL: 52/52 PASS, 0 FAIL` (`13/13` per run × 4 runs, `0` page errors, `0` unexpected console errors).

- **STEP 5 — Accessibility pass without libraries**:
  - Updated [index.html](file:///d:/Projects/Nool/index.html), [components.css](file:///d:/Projects/Nool/src/css/components.css), [lesson.js](file:///d:/Projects/Nool/src/js/lesson.js), [path.js](file:///d:/Projects/Nool/src/js/path.js), [app.js](file:///d:/Projects/Nool/src/js/app.js), [NEEDS_REVIEW.md](file:///d:/Projects/Nool/NEEDS_REVIEW.md), and bumped [service-worker.js](file:///d:/Projects/Nool/service-worker.js) to `nool-v16`.
  - Added accessible `Escape` close-lesson confirmation dialog (`role="alertdialog"`, focus trap, second `Escape` dismissal, focus restoration), `role="status" aria-live="polite"` on lesson feedback / audio status / explore status, explicit `lang="ta"` and `lang="en"` on Tamil, English, and mixed-language spans, `role="img"` on scroll slots & stat pills, and descriptive `alt` text on Welcome / Lesson complete / Profile avatar mascots (decorative mascots remain `alt="" aria-hidden="true"`).
  - Verified before/after with [a11y_audit.py](file:///d:/Projects/Nool/tools/a11y_audit.py) across Light & Dark themes and re-verified regression suite [test_all.py](file:///d:/Projects/Nool/tools/test_all.py).

## Half Done
- None (all 5 steps complete; awaiting native Tamil speaker review for strings in `NEEDS_REVIEW.md`).

## Next Action
- Native-speaker review of `NEEDS_REVIEW.md`, or commit/push when requested.
