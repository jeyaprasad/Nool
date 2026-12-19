"""Playwright mobile walkthrough for Nool (Welcome -> Level & Goal -> Learn -> Lesson) in Light & Dark."""

import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("NOOL_URL", "http://localhost:8080/")
OUT_DIR = Path(__file__).resolve().parent / "screenshots"
VIEWPORTS = [(390, 844), (360, 740)]
THEMES = ["light", "dark"]


def launch_browser(p):
    try:
        return p.chromium.launch(headless=True)
    except Exception:
        return p.chromium.launch(channel="chrome", headless=True)


def run_walkthrough():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    errors = []

    with sync_playwright() as p:
        browser = launch_browser(p)
        try:
            for theme in THEMES:
                for vw, vh in VIEWPORTS:
                    tag = f"{theme}-{vw}x{vh}"
                    context = browser.new_context(
                        viewport={"width": vw, "height": vh},
                        device_scale_factor=2,
                        is_mobile=True,
                        has_touch=True,
                    )
                    page = context.new_page()
                    page_errors = []
                    page.on("pageerror", lambda err: page_errors.append(str(err)))

                    page.goto(BASE_URL, wait_until="networkidle")
                    page.evaluate(
                        "(t) => { localStorage.setItem('nool_state_v1', JSON.stringify({ theme: t, sound: false, onboarded: false })); }",
                        theme,
                    )
                    page.reload(wait_until="networkidle")

                    # 1. Welcome
                    page.wait_for_selector('[data-action="start"]')
                    html_theme = page.get_attribute("html", "data-theme")
                    page.screenshot(path=str(OUT_DIR / f"{tag}-01-welcome.png"))
                    page.click('[data-action="start"]')

                    # 2. Level & Goal
                    page.wait_for_selector('[data-action="continue"]')
                    page.click('[data-level="starter"]')
                    page.click('[data-goal="10"]')
                    page.screenshot(path=str(OUT_DIR / f"{tag}-02-level-goal.png"))
                    page.click('[data-action="continue"]')

                    # 3. Learn Path
                    page.wait_for_selector('[data-action="continue-unit"]')
                    page.wait_for_timeout(350)
                    page.screenshot(path=str(OUT_DIR / f"{tag}-03-learn.png"))
                    page.click('[data-action="continue-unit"]')

                    # 4. Complete one full lesson
                    page.wait_for_selector(".lesson-tile")
                    saved_feedback = False
                    for _ in range(10):
                        if page.locator(".complete-screen").count() > 0:
                            break
                        note = page.locator("[data-audio-status]").inner_text()
                        m = re.search(r'"([^"]+)"', note)
                        target_roman = m.group(1) if m else None
                        picked = False
                        tiles = page.locator(".lesson-tile")
                        for idx in range(tiles.count()):
                            tile = tiles.nth(idx)
                            roman = tile.locator(".lesson-tile-roman").inner_text().strip()
                            if target_roman and roman == target_roman:
                                tile.click()
                                picked = True
                                break
                        if not picked:
                            tiles.first.click()

                        if not saved_feedback and page.locator(".lesson-tile.is-selected").count() > 0:
                            page.screenshot(path=str(OUT_DIR / f"{tag}-04-lesson-selected.png"))

                        page.click('[data-action="check-answer"]')
                        page.wait_for_selector('[data-action="continue-lesson"]')
                        if not saved_feedback:
                            page.wait_for_timeout(300)
                            page.screenshot(path=str(OUT_DIR / f"{tag}-05-lesson-feedback.png"))
                            saved_feedback = True

                        page.click('[data-action="continue-lesson"]')
                        page.wait_for_timeout(200)

                    page.wait_for_selector(".complete-screen")
                    page.wait_for_timeout(350)
                    xp = page.locator("[data-complete-xp]").inner_text().strip()
                    page.screenshot(path=str(OUT_DIR / f"{tag}-06-lesson-complete.png"))

                    if page_errors:
                        errors.extend(page_errors)
                    print(
                        f"WALKTHROUGH {tag}: data-theme={html_theme} lesson_xp={xp} page_errors={len(page_errors)}"
                    )
                    context.close()
        finally:
            browser.close()

    print(f"TOTAL_PAGE_ERRORS: {len(errors)}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(run_walkthrough())
