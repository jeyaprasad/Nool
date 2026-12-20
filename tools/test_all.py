"""End-to-end Playwright regression suite for Nool (light/dark x 390x844/360x740).

Runs outside src/ using mobile emulation (is_mobile=True, DPR=2).
Covers: Welcome -> Level & Goal -> Learn -> Lesson (1 wrong + right answers)
-> Lesson complete -> Practice -> Explore -> Profile -> theme switch
-> reload persistence -> offline reload via Service Worker.
Prints one PASS/FAIL line per check with the measured value, and a total.
"""

import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("NOOL_URL", "http://localhost:8080/index.html")
VIEWPORTS = [(390, 844), (360, 740)]
THEMES = ["light", "dark"]
SEEDED_STATE_BASE = {
    "schemaVersion": 2,
    "lang": "ta",
    "level": "starter",
    "dailyGoal": 10,
    "textSize": "medium",
    "sound": False,
    "onboarded": False,
}


def launch_browser(p):
    for kwargs in [{}, {"channel": "chrome"}, {"channel": "msedge"}]:
        try:
            return p.chromium.launch(headless=True, **kwargs)
        except Exception:
            continue
    raise RuntimeError("No Chromium/Chrome/Edge browser found for Playwright")


def pick_tile(page, want_correct: bool):
    note = page.locator("[data-audio-status]").inner_text()
    m = re.search(r'"([^"]+)"', note)
    target_roman = m.group(1) if m else None
    tiles = page.locator(".lesson-tile")
    for idx in range(tiles.count()):
        roman = tiles.nth(idx).locator(".lesson-tile-roman").inner_text().strip()
        if want_correct and target_roman and roman == target_roman:
            tiles.nth(idx).click()
            return roman
        if not want_correct and target_roman and roman != target_roman:
            tiles.nth(idx).click()
            return roman
    tiles.first.click()
    return None


def run_suite() -> int:
    printed_lines: list[str] = []

    def record(tag: str, name: str, ok: bool, measured: str):
        status = "PASS" if ok else "FAIL"
        line = f"{status} | {tag} | {name} | measured={measured}"
        printed_lines.append(line)
        print(line, flush=True)

    print(
        "SEEDED_STATE: "
        + json.dumps({**SEEDED_STATE_BASE, "theme": "<light|dark per run>"}, ensure_ascii=False),
        flush=True,
    )
    print(
        "SEEDED_NOTE: main flow runs with sound=false; sound-on-audio-fallback runs in an isolated page with sound=true.",
        flush=True,
    )

    with sync_playwright() as p:
        browser = launch_browser(p)
        try:
            for theme in THEMES:
                for vw, vh in VIEWPORTS:
                    tag = f"{theme}-{vw}x{vh}"
                    run_start_idx = len(printed_lines)
                    context = browser.new_context(
                        viewport={"width": vw, "height": vh},
                        device_scale_factor=2,
                        is_mobile=True,
                        has_touch=True,
                    )
                    page = context.new_page()
                    page_errors: list[str] = []
                    console_errors: list[str] = []
                    page.on("pageerror", lambda err: page_errors.append(str(err)))
                    page.on(
                        "console",
                        lambda msg: console_errors.append(msg.text)
                        if msg.type == "error" and "404" not in msg.text
                        else None,
                    )

                    # Seed fresh profile with desired theme and wait for SW registration
                    page.goto(BASE_URL, wait_until="networkidle")
                    page.evaluate(
                        """([base, t]) => {
                            localStorage.clear();
                            localStorage.setItem('nool_state_v1', JSON.stringify({
                                ...base,
                                theme: t
                            }));
                            window.location.hash = '#welcome';
                        }""",
                        [SEEDED_STATE_BASE, theme],
                    )
                    page.evaluate("() => navigator.serviceWorker?.ready")
                    page.reload(wait_until="networkidle")
                    page.wait_for_selector('[data-action="start"]')
                    page.wait_for_timeout(200)

                    # 1. Welcome
                    welcome_m = page.evaluate("""() => {
                        const img = document.querySelector('.mascot-img--welcome');
                        return {
                            theme: document.documentElement.dataset.theme,
                            mascotOk: Boolean(img && img.complete && img.naturalWidth > 0),
                            overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth
                        };
                    }""")
                    record(
                        tag,
                        "welcome",
                        welcome_m["theme"] == theme and welcome_m["mascotOk"] and not welcome_m["overflowX"],
                        json.dumps(welcome_m),
                    )

                    # 2. Level & Goal
                    page.click('[data-action="start"]')
                    page.wait_for_selector('[data-action="continue"]')
                    page.click('[data-level="starter"]')
                    page.click('[data-goal="10"]')
                    page.wait_for_timeout(150)
                    lg_m = page.evaluate("""() => {
                        const doc = document.documentElement;
                        const footer = document.querySelector('.screen-footer-cta');
                        const chips = Array.from(document.querySelectorAll('.goal-chip'));
                        const chipBottom = chips.reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0);
                        const gapFade = footer ? Math.round((footer.getBoundingClientRect().top - 24 - chipBottom) * 10) / 10 : -1;
                        return {
                            fitsNoScroll: doc.scrollHeight <= doc.clientHeight,
                            gapAboveFadePx: gapFade,
                            overflowX: doc.scrollWidth > doc.clientWidth
                        };
                    }""")
                    record(
                        tag,
                        "level-goal",
                        lg_m["fitsNoScroll"] and lg_m["gapAboveFadePx"] >= 0 and not lg_m["overflowX"],
                        json.dumps(lg_m),
                    )

                    # 3. Learn path
                    page.click('[data-action="continue"]')
                    page.wait_for_selector(".path-node")
                    page.wait_for_timeout(300)
                    learn_m = page.evaluate("""() => ({
                        nodes: document.querySelectorAll('.path-node').length,
                        current: document.querySelectorAll('.path-node.is-current').length,
                        titleTa: document.querySelector('[data-unit-title-ta]')?.textContent?.trim(),
                        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth
                    })""")
                    record(
                        tag,
                        "learn-path",
                        learn_m["nodes"] == 5 and learn_m["current"] == 1 and bool(learn_m["titleTa"]) and not learn_m["overflowX"],
                        json.dumps(learn_m, ensure_ascii=False),
                    )

                    # 4. Lesson: 1 wrong answer + right answers until complete
                    page.click('[data-action="continue-unit"]')
                    page.wait_for_selector(".lesson-tile")

                    # First question: deliberate wrong answer
                    pick_tile(page, want_correct=False)
                    page.click('[data-action="check-answer"]')
                    page.wait_for_selector(".lesson-feedback.is-wrong")
                    wrong_m = page.evaluate("""() => {
                        const img = document.querySelector('.feedback-mascot-img');
                        return {
                            title: document.querySelector('[data-feedback-title]')?.textContent?.trim(),
                            mascotSrc: img?.getAttribute('src'),
                            mascotOk: Boolean(img && img.complete && img.naturalWidth > 0)
                        };
                    }""")
                    record(
                        tag,
                        "lesson-wrong",
                        wrong_m["title"] == "சரியான விடை:" and "monkey-think" in (wrong_m["mascotSrc"] or "") and wrong_m["mascotOk"],
                        json.dumps(wrong_m, ensure_ascii=False),
                    )
                    page.click('[data-action="continue-lesson"]')
                    page.wait_for_timeout(120)

                    # Remaining questions: all right answers, inspect first right feedback
                    first_right_m = None
                    answered_right = 0
                    for _ in range(12):
                        if page.locator(".complete-screen").count() > 0:
                            break
                        pick_tile(page, want_correct=True)
                        page.click('[data-action="check-answer"]')
                        page.wait_for_selector(".lesson-feedback.is-correct")
                        answered_right += 1
                        if first_right_m is None:
                            first_right_m = page.evaluate("""() => {
                                const img = document.querySelector('.feedback-mascot-img');
                                return {
                                    title: document.querySelector('[data-feedback-title]')?.textContent?.trim(),
                                    mascotSrc: img?.getAttribute('src'),
                                    mascotOk: Boolean(img && img.complete && img.naturalWidth > 0)
                                };
                            }""")
                        page.click('[data-action="continue-lesson"]')
                        page.wait_for_timeout(120)

                    record(
                        tag,
                        "lesson-right",
                        first_right_m is not None
                        and first_right_m["title"] == "மிகச் சிறப்பு!"
                        and "monkey-cheer" in (first_right_m["mascotSrc"] or "")
                        and first_right_m["mascotOk"]
                        and answered_right == 4,
                        json.dumps({"answeredRight": answered_right, **(first_right_m or {})}, ensure_ascii=False),
                    )

                    # 5. Lesson complete (4 initial + 1 missed retry -> 3 first-try * 10 = +30 XP, 1 leaf)
                    page.wait_for_selector(".complete-screen")
                    page.wait_for_timeout(350)
                    complete_m = page.evaluate("""() => ({
                        streak: document.querySelector('[data-complete-streak]')?.textContent?.trim(),
                        leaf: document.querySelector('[data-complete-leaf]')?.textContent?.trim(),
                        xp: document.querySelector('[data-complete-xp]')?.textContent?.trim(),
                        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth
                    })""")
                    record(
                        tag,
                        "lesson-complete",
                        complete_m["leaf"] == "1" and complete_m["xp"] == "+30" and not complete_m["overflowX"],
                        json.dumps(complete_m, ensure_ascii=False),
                    )
                    page.click('[data-action="finish-complete"]')
                    page.wait_for_selector('[data-nav="practice"]')

                    # 6. Practice
                    page.click('[data-nav="practice"]')
                    page.wait_for_selector('[data-action="practice-all"]')
                    practice_m = page.evaluate("""() => ({
                        cards: document.querySelectorAll('.practice-cards .hub-card').length,
                        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth
                    })""")
                    record(
                        tag,
                        "practice",
                        practice_m["cards"] == 2 and not practice_m["overflowX"],
                        json.dumps(practice_m),
                    )

                    # 7. Explore
                    page.click('[data-nav="explore"]')
                    page.wait_for_selector(".vowel-card")
                    page.locator(".vowel-card").first.click()
                    page.wait_for_timeout(150)
                    explore_m = page.evaluate("""() => ({
                        cards: document.querySelectorAll('.vowel-card').length,
                        status: document.querySelector('[data-explore-status]')?.textContent?.trim(),
                        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth
                    })""")
                    record(
                        tag,
                        "explore",
                        explore_m["cards"] == 12 and "அ (a)" in (explore_m["status"] or "") and not explore_m["overflowX"],
                        json.dumps(explore_m, ensure_ascii=False),
                    )

                    # 8. Profile
                    page.click('[data-nav="profile"]')
                    page.wait_for_selector(".profile-screen")
                    prof_m = page.evaluate("""() => ({
                        streak: document.querySelector('[data-profile-streak]')?.textContent?.trim(),
                        leaves: document.querySelector('[data-profile-leaves]')?.textContent?.trim(),
                        xp: document.querySelector('[data-profile-xp]')?.textContent?.trim(),
                        sealed: document.querySelectorAll('.scroll-slot.is-sealed').length,
                        hasBackupRows: Boolean(
                            document.querySelector('[data-action="export-progress"]') &&
                            document.querySelector('[data-action="import-progress"]') &&
                            document.querySelector('[data-action="reset-progress"]')
                        )
                    })""")
                    record(
                        tag,
                        "profile",
                        prof_m["streak"] == "1"
                        and prof_m["leaves"] == "1"
                        and prof_m["xp"] == "30"
                        and prof_m["sealed"] == 1
                        and prof_m["hasBackupRows"],
                        json.dumps(prof_m),
                    )

                    # 9. Theme switch + reload keeps theme (and ensure SW controls page before offline)
                    next_theme = "dark" if theme == "light" else "light"
                    page.click(f'[data-theme-choice="{next_theme}"]')
                    page.wait_for_timeout(100)
                    switched_attr = page.get_attribute("html", "data-theme")
                    page.evaluate("() => navigator.serviceWorker?.ready")
                    page.reload(wait_until="networkidle")
                    page.wait_for_selector(".profile-screen")
                    reloaded_m = page.evaluate("""() => ({
                        theme: document.documentElement.dataset.theme,
                        storedTheme: JSON.parse(localStorage.getItem('nool_state_v1')).theme,
                        swControlled: Boolean(navigator.serviceWorker?.controller)
                    })""")
                    record(
                        tag,
                        "theme-switch-reload",
                        switched_attr == next_theme
                        and reloaded_m["theme"] == next_theme
                        and reloaded_m["storedTheme"] == next_theme,
                        json.dumps({"switched": switched_attr, **reloaded_m}),
                    )

                    # 10. Sound ON fallback spy check (online, isolated page so main state stays intact)
                    spy_page = context.new_page()
                    spy_page.on("pageerror", lambda err: page_errors.append(str(err)))
                    spy_page.on(
                        "console",
                        lambda msg: console_errors.append(msg.text)
                        if msg.type == "error" and "404" not in msg.text
                        else None,
                    )
                    spy_page.add_init_script("""(() => {
                        window.__audioCalls = [];
                        const origPlay = HTMLMediaElement.prototype.play;
                        HTMLMediaElement.prototype.play = function(...args) {
                            window.__audioCalls.push({ kind: 'audio.play', src: this.src });
                            return origPlay.apply(this, args);
                        };
                        if (window.speechSynthesis) {
                            const origSpeak = SpeechSynthesis.prototype.speak;
                            SpeechSynthesis.prototype.speak = function(utt) {
                                window.__audioCalls.push({ kind: 'speech.speak', text: utt?.text, lang: utt?.lang });
                                return origSpeak.call(this, utt);
                            };
                        }
                    })();""")
                    spy_page.goto(BASE_URL, wait_until="networkidle")
                    spy_page.evaluate(
                        """([base, t]) => {
                            const prev = JSON.parse(localStorage.getItem('nool_state_v1') || '{}');
                            localStorage.setItem('nool_state_v1', JSON.stringify({
                                ...base,
                                ...prev,
                                sound: true,
                                onboarded: true,
                                theme: t
                            }));
                            window.location.hash = '#path';
                        }""",
                        [SEEDED_STATE_BASE, theme],
                    )
                    spy_page.reload(wait_until="networkidle")
                    spy_page.wait_for_selector('[data-action="continue-unit"]')
                    spy_page.evaluate("() => { window.__audioCalls = []; }")
                    spy_page.click('[data-action="continue-unit"]')
                    spy_page.wait_for_selector(".lesson-tile")
                    spy_page.wait_for_timeout(600)
                    audio_calls = spy_page.evaluate("() => window.__audioCalls")
                    # Restore main page's stored state before closing spy_page
                    spy_page.evaluate(
                        """([base, nextT]) => {
                            const prev = JSON.parse(localStorage.getItem('nool_state_v1') || '{}');
                            localStorage.setItem('nool_state_v1', JSON.stringify({
                                ...prev,
                                sound: base.sound,
                                theme: nextT
                            }));
                        }""",
                        [SEEDED_STATE_BASE, next_theme],
                    )
                    spy_page.close()
                    has_mp3 = len(audio_calls) >= 1 and audio_calls[0].get("kind") == "audio.play" and str(audio_calls[0].get("src", "")).endswith(".mp3")
                    has_wav = len(audio_calls) >= 2 and audio_calls[1].get("kind") == "audio.play" and str(audio_calls[1].get("src", "")).endswith(".wav")
                    has_speech = len(audio_calls) >= 3 and audio_calls[2].get("kind") == "speech.speak" and str(audio_calls[2].get("lang", "")).lower().startswith("ta")
                    record(
                        tag,
                        "sound-on-audio-fallback",
                        has_mp3 and has_wav and has_speech,
                        json.dumps({"calls": audio_calls}, ensure_ascii=False),
                    )

                    # Ensure SW is controlling page before going offline
                    if not reloaded_m["swControlled"]:
                        page.reload(wait_until="networkidle")
                        page.wait_for_selector(".profile-screen")

                    # 11. Offline reload + Learn path + Lesson + mascots + fonts with context.set_offline(True)
                    context.set_offline(True)
                    page.reload(wait_until="domcontentloaded")
                    page.wait_for_selector(".profile-screen")
                    page.wait_for_timeout(200)
                    offline_prof = page.evaluate("""async () => {
                        await document.fonts.ready;
                        const avatar = document.querySelector('.mascot-avatar-img');
                        return {
                            onLine: navigator.onLine,
                            theme: document.documentElement.dataset.theme,
                            xp: document.querySelector('[data-profile-xp]')?.textContent?.trim(),
                            swControlled: Boolean(navigator.serviceWorker?.controller),
                            profileMascotOk: Boolean(avatar && avatar.complete && avatar.naturalWidth > 0),
                            profileFontsLoaded: (
                                document.fonts.check('16px "Noto Sans Tamil"') &&
                                document.fonts.check('16px "Atkinson Hyperlegible"')
                            )
                        };
                    }""")
                    page.click('[data-nav="path"]')
                    page.wait_for_selector(".path-node")
                    page.wait_for_timeout(200)
                    offline_path = page.evaluate("""async () => {
                        await document.fonts.ready;
                        const peek = document.querySelector('.mascot-peek-img');
                        return {
                            pathNodes: document.querySelectorAll('.path-node').length,
                            peekMascotOk: Boolean(peek && peek.complete && peek.naturalWidth > 0),
                            pathFontsLoaded: (
                                document.fonts.check('16px "Noto Sans Tamil"') &&
                                document.fonts.check('16px "Tiro Tamil"') &&
                                document.fonts.check('16px "Atkinson Hyperlegible"')
                            )
                        };
                    }""")
                    page.click('[data-action="continue-unit"]')
                    page.wait_for_selector(".lesson-tile")
                    pick_tile(page, want_correct=True)
                    page.click('[data-action="check-answer"]')
                    page.wait_for_selector(".lesson-feedback.is-correct")
                    offline_lesson = page.evaluate("""async () => {
                        await document.fonts.ready;
                        const fbImg = document.querySelector('.feedback-mascot-img');
                        return {
                            lessonTiles: document.querySelectorAll('.lesson-tile').length,
                            feedbackMascotOk: Boolean(fbImg && fbImg.complete && fbImg.naturalWidth > 0),
                            lessonFontsLoaded: (
                                document.fonts.check('16px "Noto Sans Tamil"') &&
                                document.fonts.check('16px "Tiro Tamil"') &&
                                document.fonts.check('16px "Atkinson Hyperlegible"')
                            )
                        };
                    }""")
                    context.set_offline(False)
                    offline_m = {**offline_prof, **offline_path, **offline_lesson}
                    record(
                        tag,
                        "offline-reload",
                        offline_m["onLine"] is False
                        and offline_m["theme"] == next_theme
                        and offline_m["xp"] == "30"
                        and offline_m["swControlled"]
                        and offline_m["profileMascotOk"]
                        and offline_m["profileFontsLoaded"]
                        and offline_m["pathNodes"] == 5
                        and offline_m["peekMascotOk"]
                        and offline_m["pathFontsLoaded"]
                        and offline_m["lessonTiles"] == 4
                        and offline_m["feedbackMascotOk"]
                        and offline_m["lessonFontsLoaded"],
                        json.dumps(offline_m),
                    )

                    # 12. Zero unexpected errors
                    record(
                        tag,
                        "errors",
                        len(page_errors) == 0 and len(console_errors) == 0,
                        json.dumps({"pageErrors": len(page_errors), "consoleErrors": len(console_errors)}),
                    )

                    run_lines = printed_lines[run_start_idx:]
                    run_pass = sum(1 for ln in run_lines if ln.startswith("PASS | "))
                    run_total = len(run_lines)
                    print(f"RUN_SUMMARY | {tag} | {run_pass}/{run_total} PASS", flush=True)

                    context.close()
        finally:
            browser.close()

    total = sum(1 for ln in printed_lines if ln.startswith("PASS | ") or ln.startswith("FAIL | "))
    passed = sum(1 for ln in printed_lines if ln.startswith("PASS | "))
    failed = sum(1 for ln in printed_lines if ln.startswith("FAIL | "))
    print(f"\nTOTAL: {passed}/{total} PASS, {failed} FAIL", flush=True)
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(run_suite())
