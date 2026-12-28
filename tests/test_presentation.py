"""Phase 16 browser checks for the shared presentation layer."""
from test_observatory import dashboard, expect


def run_presentation_checks():
    with dashboard(False) as page:
        page.set_default_timeout(8000)
        count = page.locator(".kpi strong").first
        expect(count).to_have_text("62,566")
        # Inspect the actual edge positions. Overflow clipping alone can hide buttons.
        for width in (320, 360, 390, 550, 551, 700, 768, 960, 1024, 1366):
            page.set_viewport_size({"width": width, "height": 820})
            boxes = page.evaluate("""() => {
                const rect = el => { const {left,right,top,bottom,height}=el.getBoundingClientRect();
                  return {left,right,top,bottom,height}; };
                return {
                  nav:[...document.querySelectorAll('.nav > *')].map(rect),
                  fold:rect(document.querySelector('.fold-toggle')),
                  launch:rect(document.querySelector('.open-scene')),
                  title:rect(document.querySelector('.hero h1')),
                  motion:rect(document.querySelector('.masthead .motion-toggle'))
                };
            }""")
            nav = boxes["nav"]
            assert all(item["left"] >= 0 and item["right"] <= width+.1 and item["height"] >= 44
                       for item in nav), (width, boxes)
            assert all(a["right"] <= b["left"]+.1 for a, b in zip(nav, nav[1:])), (width, boxes)
            assert boxes["motion"]["right"] <= width+.1, (width, boxes)
            assert boxes["fold"]["right"] <= boxes["launch"]["left"], (width, boxes)
            assert (boxes["title"]["bottom"] <= boxes["fold"]["top"] or
                    boxes["title"]["right"] <= boxes["fold"]["left"]), (width, boxes)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        print("PASS presentation layout at 10 widths")

        page.set_viewport_size({"width": 320, "height": 740})
        launch = page.locator(".open-scene")
        launch.click()
        sky = page.locator(".theatre .night-sky")
        expect(sky).to_be_visible()
        expect(page.locator(".scene-toolbar")).to_be_in_viewport(ratio=1)
        expect(page.locator(".scene-toolbar .motion-toggle")).to_have_attribute("aria-pressed", "false")
        aurora = page.locator(".aurora-toggle")
        expect(aurora).to_have_attribute("aria-pressed", "true")
        # In reduced motion the exact same still should return on the second toggle.
        # Compare in the page to avoid shipping image data to the test process.
        sky.evaluate("e=>window.still=e.toDataURL()")
        aurora.click()
        expect(aurora).to_have_attribute("aria-pressed", "false")
        assert sky.evaluate("e=>window.still!==e.toDataURL()")
        aurora.click()
        assert sky.evaluate("e=>window.still===e.toDataURL()")
        aurora.click()
        page.keyboard.press("Escape")
        expect(launch).to_be_focused()
        expect(page.locator(".hero .night-sky")).to_have_count(1)
        launch.click()
        expect(aurora).to_have_attribute("aria-pressed", "false")
        page.locator(".exit-scene").click()
        expect(launch).to_be_focused()
        expect(count).to_have_text("62,566")
        print("PASS reduced motion, aurora, focus and scene reuse")

        page.locator(".fold-toggle").click()
        for name in ("Archive", "Classifications"):
            page.get_by_role("button", name=name, exact=True).click()
            expect(page.locator(".hero h1")).to_be_visible()
            expect(page.locator(".hero-art")).to_be_hidden()
        page.get_by_role("button", name="Overview", exact=True).click()
        expect(page.locator(".hero-art")).to_be_hidden()
        page.locator(".fold-toggle").click()
        expect(page.locator(".hero-art")).to_be_visible()
        expect(count).to_have_text("62,566")
        page.emulate_media(reduced_motion="no-preference")
        page.locator(".masthead .motion-toggle").click()
        page.wait_for_function("!document.body.classList.contains('motion-off')")
        page.emulate_media(reduced_motion="reduce")
        expect(page.locator(".masthead .motion-toggle")).to_have_attribute("aria-pressed", "false")
        page.locator(".signal-link").click()
        expect(page.locator("#ratio")).to_have_text("6.87×")
        page.locator("#cf-tab").click()
        expect(page.locator("#cf-adjusted")).to_have_text("2,099")
        expect(page.locator("#cf-title")).to_have_css("animation-name", "none")
        page.locator("#home").click()
        expect(count).to_have_text("62,566")
        print("PASS compact navigation and Signal Lab round trip")


if __name__ == "__main__":
    run_presentation_checks()
