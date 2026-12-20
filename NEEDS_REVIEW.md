# Needs native-speaker review

Tamil copy that is not yet confirmed against `design/DESIGN-SPEC.md`, plus every
user-visible string in `index.html` and `src/` that is English-only or not taken
verbatim from `design/DESIGN-SPEC.md`.

## Proposed Tamil copy (from DESIGN-SPEC "Not in the design yet")

- [ ] Correct-answer feedback (`src/js/lesson.js:278`): "மிகச் சிறப்பு!"
- [ ] Wrong-answer lead-in (`src/js/lesson.js:287`): "சரியான விடை:"
- [ ] Continue label reuse (`index.html:191`, `src/js/lesson.js`): "தொடர்க" (confirm it reads naturally as a feedback-screen continue too)
- [ ] Practice card 2 heading (`index.html:321`): "குறில் · நெடில்" (individual words appear in `DESIGN-SPEC.md` line 60, combined heading format is unreviewed)

## English-only or non-spec user-visible strings

### `index.html`
- [ ] `index.html:312`: `"Practice · Unit 1 Vowels"` (Practice tab subtitle)
- [ ] `index.html:317`: `"Review all 12 Tamil vowels (அ – ஔ)"` (Practice card 1 description)
- [ ] `index.html:322`: `"Short vs Long vowel pairs"` (Practice card 2 description)
- [ ] `index.html:333`: `"Explore · உயிர் எழுத்துகள் (12 Vowels)"` (Explore tab subtitle)
- [ ] `index.html:334`: `"Tap any vowel to listen"` (Explore instruction text)

- [ ] `index.html:338`: `"Theme"` (Profile Settings row label placeholder)
- [ ] `index.html:340`: `"System"` (Theme selector chip placeholder)
- [ ] `index.html:341`: `"Light"` (Theme selector chip placeholder)
- [ ] `index.html:342`: `"Dark"` (Theme selector chip placeholder)
- [ ] `index.html:349`: `"Export progress"` (Profile Settings export row label placeholder)
- [ ] `index.html:350`: `"nool-progress.json"` (Export filename value label)
- [ ] `index.html:353`: `"Import progress"` (Profile Settings import row label placeholder)
- [ ] `index.html:354`: `"JSON"` (Import format label placeholder)
- [ ] `index.html:357`: `"Reset progress"` (Profile Settings reset row label placeholder)
- [ ] `index.html:358`: `"Reset"` (Reset action value label placeholder)
- [ ] `index.html:227`: `"Leave this lesson? Your current lesson progress will not be saved."` (Lesson Escape/close confirmation prompt placeholder)
- [ ] `index.html:229`: `"Stay"` (Lesson close confirmation cancel button placeholder)
- [ ] `index.html:230`: `"Leave lesson"` (Lesson close confirmation confirm button placeholder)
- [ ] `index.html:365`: `"Confirm"` (Inline confirmation default confirm button placeholder)
- [ ] `index.html:366`: `"Cancel"` (Inline confirmation cancel button placeholder)

### `src/js/app.js`
- [ ] `src/js/app.js:12-14` & `index.html:330`: Mixed-language level setting value — `"தொடக்கம்"` (Tamil, for Starter) vs `"Reader"` and `"Scholar"` (English) in `LEVEL_LABELS` (`setting`). Needs consistent Tamil labels from a native speaker.
- [ ] `src/js/app.js:13`: `"Reader"` (Profile `நிலை` setting value when Reader is selected)
- [ ] `src/js/app.js:14`: `"Scholar"` (Profile `நிலை` setting value when Scholar is selected)
- [ ] `src/js/app.js:144`: `` `${item.roman} · ${item.length === 'short' ? 'குறில்' : 'நெடில்'}` `` (Explore vowel card meta label format)
- [ ] `src/js/app.js:152`: `` `${item.letter} (${item.roman}) · ${result.reason}` `` (Explore tap audio status readout)
- [ ] `src/js/app.js:173`: `` `Learner · ${levelInfo.en}` `` (`"Learner · Reader"` and `"Learner · Scholar"` variants; only `"Learner · Starter"` is in `design/06-profile.html`)
- [ ] `src/js/app.js:200`: `"English"` (Profile `மொழி` setting value when English is active)
- [ ] `src/js/app.js:202`: `"Large"` (Profile `எழுத்து அளவு` setting value when large text is active)
- [ ] `src/js/app.js:203`: `"Off"` (Profile `ஒலி` setting value when sound is off)
- [ ] `src/js/app.js:358`: `"Exported nool-progress.json."` (Export status confirmation placeholder)
- [ ] `src/js/app.js:372` & `src/js/app.js:378`: `` `Could not import: ${check.error}` `` / `"Could not import: Backup file is larger than 1 MB."` (Import validation failure message placeholder)
- [ ] `src/js/app.js:385`: `` `Overwrite current progress with backup (XP ${xp}, ${leaves} leaves, ${completedCount} lessons)?` `` (Import confirmation prompt placeholder)
- [ ] `src/js/app.js:386`: `"Confirm import"` (Import confirm button label placeholder)
- [ ] `src/js/app.js:392`: `"Progress imported."` (Import status message placeholder)
- [ ] `src/js/app.js:398`: `"Could not read the selected file."` (File read error placeholder)
- [ ] `src/js/app.js:405`: `"Reset all streaks, leaves, XP, and completed lessons on this device?"` (Reset confirmation prompt placeholder)
- [ ] `src/js/app.js:406`: `"Confirm reset"` (Reset confirm button label placeholder)
- [ ] `src/js/app.js:412`: `"Progress reset."` (Reset status message placeholder)

### `src/js/state.js`
- [ ] `src/js/state.js:6-7`: `"Progress could not be saved on this device. Use Export progress to keep a copy."` (`STORAGE_SAVE_WARNING`, shown in Profile status and Lesson complete when `localStorage` is full/blocked)
- [ ] `src/js/state.js:244-330`: Validation error messages returned by `validateImportedProgress` (`"Could not read backup text."`, `"Backup file is larger than 1 MB."`, `"Invalid JSON file."`, `"Progress file must be a JSON object."`, `"This file is not a Nool progress backup."`, `"Unsupported backup schema version."`, `"Missing expected Nool progress fields."`, `"Invalid language value in backup."`, `"Invalid level value in backup."`, `"Invalid daily goal value in backup."`, `"Invalid text size value in backup."`, `"Invalid theme value in backup."`, `"Invalid sound setting in backup."`, `"Invalid onboarded flag in backup."`, `` `Invalid ${numField} value in backup.` ``, `` `${numField} value in backup is too large.` ``, `"Invalid completed lessons list in backup."`)

### `src/js/lesson.js`
- [ ] `src/js/lesson.js:91`: `"Sound is off in Settings"` (Lesson/Explore audio status note when sound is disabled)
- [ ] `src/js/lesson.js:94` & `src/js/lesson.js:110`: `"Browser voice unavailable on this device"` (Audio status note when `speechSynthesis` is unsupported or fails)
- [ ] `src/js/lesson.js:106`: `"Tamil voice varies by device"` (Audio status note when no Tamil voice is installed; derived from `DESIGN-SPEC.md` line 64)
- [ ] `src/js/lesson.js:108`: `` `Browser voice (${voice.lang})` `` (Audio status note when browser speech synthesis plays)
- [ ] `src/js/lesson.js:148`: `` `${speechResult.reason} · "${question.target.roman}"` `` (Lesson audio cue format)
- [ ] `src/js/lesson.js:150`: `` `${speechResult.reason} · Tap tile or listen again` `` (`"Tap tile or listen again"` audio instruction)
- [ ] `src/js/lesson.js:279` & `src/js/lesson.js:288`: `` `${question.target.letter} (${question.target.roman}) · ${question.target.length}` `` (Feedback detail using English `"short"` / `"long"` from `src/data/unit1-vowels.json`)

## Non-spec `aria-label` and `alt` strings (screen-reader only)
- [ ] `index.html:55` & `src/js/app.js:46`: `"Switch to dark theme"` / `"Switch to light theme"` (Desktop corner theme toggle button `aria-label`)
- [ ] `index.html:65`: `"Bonnet macaque mascot waving hello"` (Welcome mascot `alt` text)
- [ ] `index.html:145`: `"Learn path"`
- [ ] `index.html:257`: `"Bonnet macaque mascot holding a golden palm leaf"` (Lesson complete mascot `alt` text)
- [ ] `index.html:300`: `"Learner profile avatar: bonnet macaque mascot"` (Profile avatar mascot `alt` text)
- [ ] `src/js/app.js:135`: `` `${item.letter} (${item.roman}), ${item.length}` ``
- [ ] `src/js/app.js:187`: `` `Scroll ${i + 1} sealed` ``
- [ ] `src/js/app.js:189`: `` `Scroll ${i + 1} empty` ``
- [ ] `src/js/path.js:153` & `src/js/path.js:170`: `` `Completed lesson ${lesson.id}` `` (number suffix added beyond `design/03-learn-path.html`)
- [ ] `src/js/path.js:160`: `` `Start lesson ${lesson.id}` `` (number suffix added beyond `design/03-learn-path.html`)
- [ ] `src/js/path.js:177`: `` `Locked lesson ${lesson.id}` `` (number suffix added beyond `design/03-learn-path.html`)
