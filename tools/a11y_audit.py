"""Accessibility audit script for Nool (no external libraries).

Measures before/after evidence in both light and dark themes across all screens:
- Tab reachability & visible :focus-visible rings
- Enter/Space activation on tiles and buttons
- Escape key closing Lesson with a confirmation prompt
- Accessible names on icon-only buttons
- aria-live on Lesson feedback & status regions
- Explicit lang="ta" / lang="en" on Tamil and English text
- Mascot <img> alt text & aria-hidden state
"""

import json
import os
import re
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("NOOL_URL", "http://localhost:8080/index.html")
THEMES = ["light", "dark"]


def launch_browser(p):
    for kwargs in [{"channel": "chrome"}, {"channel": "msedge"}, {}]:
        try:
            return p.chromium.launch(headless=True, **kwargs)
        except Exception:
            continue
    raise RuntimeError("No Chromium/Chrome/Edge browser found")


def inspect_screen_a11y(page, screen_name: str):
    return page.evaluate("""(screenName) => {
        const isVisible = (el) => {
            if (!el || el.hidden) return false;
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
        };

        const buttons = Array.from(document.querySelectorAll('button, a[href]')).filter(isVisible);
        const enabledInteractive = buttons.filter((el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true');

        const iconOnlyMissingLabel = [];
        for (const btn of buttons) {
            const text = (btn.innerText || '').trim();
            const aria = (btn.getAttribute('aria-label') || '').trim();
            if (!text && !aria) {
                iconOnlyMissingLabel.push(btn.outerHTML.slice(0, 90));
            }
        }

        // Check .en elements missing lang="en"
        const enEls = Array.from(document.querySelectorAll('.en')).filter(isVisible);
        const enMissingLang = enEls
            .filter((el) => el.closest('[lang]')?.getAttribute('lang') !== 'en')
            .map((el) => ({ cls: el.className, text: el.textContent.trim().slice(0, 40) }));

        // Check elements containing Tamil characters whose nearest [lang] is NOT 'ta'
        const tamilRe = /[\u0B80-\u0BFF]/;
        const tamilMissingLang = [];
        const walker = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
            const val = node.nodeValue.trim();
            if (!val || !tamilRe.test(val)) continue;
            const parent = node.parentElement;
            if (!isVisible(parent)) continue;
            const nearestLang = parent.closest('[lang]')?.getAttribute('lang') || null;
            // Also check explicit lang='ta' on element or Tamil-bearing ancestor inside #app
            const explicitAppLang = parent.closest('#app [lang]')?.getAttribute('lang') || null;
            if (nearestLang !== 'ta' || !explicitAppLang) {
                tamilMissingLang.push({
                    tag: parent.tagName.toLowerCase(),
                    cls: parent.className,
                    nearestLang,
                    explicitAppLang,
                    text: val.slice(0, 35)
                });
            }
        }

        // Check mixed-lang elements (both Tamil and Latin words under same leaf without child lang span)
        const mixedEls = [];
        const latinRe = /[A-Za-z]{2,}/;
        for (const el of Array.from(document.querySelectorAll('#app *')).filter(isVisible)) {
            if (el.children.length > 0) continue;
            const txt = (el.textContent || '').trim();
            if (tamilRe.test(txt) && latinRe.test(txt)) {
                mixedEls.push({ cls: el.className, lang: el.getAttribute('lang'), text: txt.slice(0, 50) });
            }
        }

        // Mascots
        const mascots = Array.from(document.querySelectorAll('img[src*="mascot"]')).map((img) => ({
            cls: img.className,
            src: img.getAttribute('src'),
            alt: img.getAttribute('alt'),
            ariaHidden: img.getAttribute('aria-hidden'),
            ancestorHidden: Boolean(img.parentElement?.closest('[aria-hidden="true"]'))
        }));

        // aria-live regions
        const liveRegions = Array.from(document.querySelectorAll('[aria-live]')).map((el) => ({
            cls: el.className,
            live: el.getAttribute('aria-live'),
            role: el.getAttribute('role')
        }));

        return {
            screen: screenName,
            enabledControls: enabledInteractive.length,
            iconOnlyMissingLabel,
            enMissingLangCount: enMissingLang.length,
            enMissingLangSample: enMissingLang.slice(0, 5),
            tamilNoExplicitLangCount: tamilMissingLang.length,
            tamilNoExplicitLangSample: tamilMissingLang.slice(0, 5),
            mixedEls,
            mascots,
            liveRegions
        };
    }""", screen_name)


def check_tab_and_focus_rings(page):
    """Tab through all reachable focusable elements on current screen and inspect :focus-visible."""
    visited = []
    seen_keys = set()
    # Reset Chromium sequential focus cursor to the top of #shell
    page.evaluate("""() => {
        const shell = document.getElementById('shell');
        if (shell) {
            shell.tabIndex = -1;
            shell.focus({ preventScroll: true });
        }
    }""")
    for _ in range(40):
        page.keyboard.press("Tab")
        info = page.evaluate("""() => {
            const el = document.activeElement;
            if (!el || el === document.body || el === document.documentElement) return null;
            const st = getComputedStyle(el);
            const focusVisible = el.matches(':focus-visible');
            // Check nearest overflow:hidden ancestor clipping
            let clippedBy = null;
            let p = el.parentElement;
            const r = el.getBoundingClientRect();
            while (p && p !== document.body) {
                const ps = getComputedStyle(p);
                if (ps.overflow === 'hidden' || ps.overflowX === 'hidden' || ps.overflowY === 'hidden') {
                    const pr = p.getBoundingClientRect();
                    if (r.left - 4 < pr.left || r.right + 4 > pr.right || r.top - 4 < pr.top || r.bottom + 4 > pr.bottom) {
                        clippedBy = p.className || p.tagName;
                        break;
                    }
                }
                p = p.parentElement;
            }
            return {
                key: el.tagName + '|' + el.className + '|' + (el.getAttribute('data-action') || el.getAttribute('data-nav') || el.getAttribute('data-letter') || el.getAttribute('data-level') || el.getAttribute('data-goal') || el.textContent.trim().slice(0, 20)),
                focusVisible,
                outlineWidth: st.outlineWidth,
                outlineStyle: st.outlineStyle,
                outlineColor: st.outlineColor,
                clippedBy
            };
        }""")
        if not info:
            break
        if info["key"] in seen_keys:
            break
        seen_keys.add(info["key"])
        visited.append(info)

    expected_count = page.evaluate("""() => {
        const isVisible = (el) => {
            if (!el || el.hidden || el.disabled) return false;
            const st = getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden') return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
        };
        return Array.from(document.querySelectorAll('button, a[href], input:not([type="hidden"])')).filter(isVisible).length;
    }""")
    bad_rings = [v for v in visited if not v["focusVisible"] or v["outlineStyle"] == "none" or float(v["outlineWidth"].replace("px", "") or 0) < 2]
    clipped = [v for v in visited if v["clippedBy"]]
    return {
        "tabbedCount": len(visited),
        "expectedControls": expected_count,
        "missingRings": bad_rings,
        "clippedRings": clipped,
        "sampleOutlineColor": visited[0]["outlineColor"] if visited else None,
    }


def run_audit():
    report = {}
    with sync_playwright() as p:
        browser = launch_browser(p)
        try:
            for theme in THEMES:
                context = browser.new_context(
                    viewport={"width": 390, "height": 844},
                    device_scale_factor=2,
                    is_mobile=True,
                    has_touch=True,
                )
                page = context.new_page()
                page.goto(BASE_URL, wait_until="networkidle")
                page.evaluate(
                    """(t) => {
                        localStorage.clear();
                        localStorage.setItem('nool_state_v1', JSON.stringify({
                            schemaVersion: 2, lang: 'ta', level: 'starter', dailyGoal: 10,
                            textSize: 'medium', sound: false, theme: t, onboarded: false
                        }));
                        window.location.hash = '#welcome';
                    }""",
                    theme,
                )
                page.reload(wait_until="networkidle")
                page.wait_for_selector('[data-action="start"]')

                screens = {}
                focus_checks = {}

                # Welcome
                screens["welcome"] = inspect_screen_a11y(page, "welcome")
                focus_checks["welcome"] = check_tab_and_focus_rings(page)

                # Level & Goal
                page.click('[data-action="start"]')
                page.wait_for_selector('[data-action="continue"]')
                screens["level-goal"] = inspect_screen_a11y(page, "level-goal")
                focus_checks["level-goal"] = check_tab_and_focus_rings(page)

                # Test Space & Enter on option-card and goal-chip, then restore starter level
                page.locator('[data-level="reader"]').focus()
                page.keyboard.press("Space")
                reader_pressed = page.get_attribute('[data-level="reader"]', "aria-pressed")
                page.locator('[data-goal="15"]').focus()
                page.keyboard.press("Enter")
                goal_pressed = page.get_attribute('[data-goal="15"]', "aria-pressed")
                page.click('[data-level="starter"]')

                # Learn Path
                page.click('[data-action="continue"]')
                page.wait_for_selector(".path-node")
                screens["path"] = inspect_screen_a11y(page, "path")
                focus_checks["path"] = check_tab_and_focus_rings(page)

                # Lesson
                page.click('[data-action="continue-unit"]')
                page.wait_for_selector(".lesson-tile")
                screens["lesson-before"] = inspect_screen_a11y(page, "lesson-before")
                focus_checks["lesson"] = check_tab_and_focus_rings(page)

                # Test Space on lesson-tile and Enter on check-answer
                page.locator(".lesson-tile").first.focus()
                page.keyboard.press("Space")
                tile_pressed = page.locator(".lesson-tile").first.get_attribute("aria-pressed")
                page.locator('[data-action="check-answer"]').focus()
                page.keyboard.press("Enter")
                page.wait_for_selector(".lesson-feedback:not([hidden])")
                screens["lesson-feedback"] = inspect_screen_a11y(page, "lesson-feedback")

                # Test Escape on lesson
                page.keyboard.press("Escape")
                page.wait_for_timeout(150)
                escape_state = page.evaluate("""() => {
                    const dlg = document.querySelector('[data-lesson-close-confirm]:not([hidden])');
                    const stay = document.querySelector('[data-lesson-close-confirm-no]');
                    const leave = document.querySelector('[data-lesson-close-confirm-yes]');
                    const stStay = stay ? getComputedStyle(stay) : null;
                    return {
                        stillOnLesson: Boolean(document.querySelector('.lesson-screen')),
                        hasConfirmDialog: Boolean(dlg),
                        confirmRole: document.querySelector('[data-lesson-close-confirm]')?.getAttribute('role') || null,
                        focusedStayOnOpen: document.activeElement === stay,
                        stayOutlineWidth: stStay?.outlineWidth || null,
                        stayMinHeightPx: stay ? Math.round(stay.getBoundingClientRect().height) : null,
                        leaveMinHeightPx: leave ? Math.round(leave.getBoundingClientRect().height) : null
                    };
                }""")

                # If confirm dialog opened, Tab to Leave lesson, verify Tab trap, cancel with Escape, then confirm leaves lesson
                if escape_state["hasConfirmDialog"]:
                    page.keyboard.press("Tab")
                    tabbed_to_leave = page.evaluate("() => document.activeElement === document.querySelector('[data-lesson-close-confirm-yes]')")
                    page.keyboard.press("Tab")
                    trapped_to_stay = page.evaluate("() => document.activeElement === document.querySelector('[data-lesson-close-confirm-no]')")
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(100)
                    dismissed = page.evaluate("() => Boolean(document.querySelector('[data-lesson-close-confirm]')?.hidden)")
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(100)
                    page.click('[data-lesson-close-confirm-yes]')
                    page.wait_for_selector(".path-node")
                    escape_state["tabbedToLeave"] = tabbed_to_leave
                    escape_state["trappedToStay"] = trapped_to_stay
                    escape_state["dismissedOnSecondEscape"] = dismissed
                    escape_state["confirmedBackToPath"] = True
                else:
                    # Navigate back via X for remaining screens
                    page.click('[data-action="close-lesson"]')
                    page.wait_for_selector(".path-node")

                # Finish lesson reliably using correct answers to inspect Lesson complete
                page.click('[data-action="continue-unit"]')
                page.wait_for_selector(".lesson-tile")
                for _ in range(12):
                    if page.locator(".complete-screen").count() > 0:
                        break
                    note = page.locator("[data-audio-status]").inner_text()
                    m = re.search(r'"([^"]+)"', note)
                    target_roman = m.group(1) if m else None
                    tiles = page.locator(".lesson-tile")
                    clicked = False
                    for idx in range(tiles.count()):
                        roman = tiles.nth(idx).locator(".lesson-tile-roman").inner_text().strip()
                        if target_roman and roman == target_roman:
                            tiles.nth(idx).click()
                            clicked = True
                            break
                    if not clicked:
                        tiles.first.click()
                    page.click('[data-action="check-answer"]')
                    page.wait_for_selector('[data-action="continue-lesson"]')
                    page.click('[data-action="continue-lesson"]')
                    page.wait_for_timeout(80)
                page.wait_for_selector(".complete-screen")
                screens["lesson-complete"] = inspect_screen_a11y(page, "lesson-complete")
                focus_checks["lesson-complete"] = check_tab_and_focus_rings(page)

                # Practice
                page.click('[data-action="finish-complete"]')
                page.wait_for_selector('[data-nav="practice"]')
                page.click('[data-nav="practice"]')
                page.wait_for_selector('[data-action="practice-all"]')
                screens["practice"] = inspect_screen_a11y(page, "practice")
                focus_checks["practice"] = check_tab_and_focus_rings(page)

                # Explore
                page.click('[data-nav="explore"]')
                page.wait_for_selector(".vowel-card")
                screens["explore"] = inspect_screen_a11y(page, "explore")
                focus_checks["explore"] = check_tab_and_focus_rings(page)

                # Profile
                page.click('[data-nav="profile"]')
                page.wait_for_selector(".profile-screen")
                screens["profile"] = inspect_screen_a11y(page, "profile")
                focus_checks["profile"] = check_tab_and_focus_rings(page)

                # Check desktop corner theme toggle at 1280x800
                page.set_viewport_size({"width": 1280, "height": 800})
                page.wait_for_timeout(100)
                desktop_focus = check_tab_and_focus_rings(page)
                corner_ring = page.evaluate("""() => {
                    const btn = document.getElementById('theme-corner-toggle');
                    btn.focus();
                    const st = getComputedStyle(btn);
                    return {
                        visible: st.display !== 'none',
                        ariaLabel: btn.getAttribute('aria-label'),
                        outlineStyle: st.outlineStyle,
                        outlineWidth: st.outlineWidth,
                        outlineColor: st.outlineColor
                    };
                }""")

                report[theme] = {
                    "keyboardActivation": {
                        "optionCardSpacePressed": reader_pressed,
                        "goalChipEnterPressed": goal_pressed,
                        "lessonTileSpacePressed": tile_pressed,
                        "escapeCloseConfirm": escape_state,
                    },
                    "focusChecks": focus_checks,
                    "desktopFocus": desktop_focus,
                    "desktopCornerToggle": corner_ring,
                    "screens": screens,
                }
                context.close()
        finally:
            browser.close()

    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    run_audit()
