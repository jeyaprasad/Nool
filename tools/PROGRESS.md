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

## Half Done
- None (stopped cleanly at the end of STEP 4 awaiting `"continue"`).

## Next Action
- Wait for user `"continue"`, then execute **STEP 5 — Accessibility pass without libraries** (Tab navigation + visible focus rings in both themes, Enter/Space on tiles and buttons, Escape closes lesson with confirm, sensible `aria-label` on icon-only buttons, `aria-live` on correct/not-yet feedback, `lang="ta"` on Tamil text and `lang="en"` on English text, alt text on mascot images / decorative ones `aria-hidden`, before/after evidence, `NEEDS_REVIEW.md` entries, and final summary).
