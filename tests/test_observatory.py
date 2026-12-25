from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from contextlib import contextmanager
from playwright.sync_api import expect, sync_playwright


@contextmanager
def dashboard():
    handler = partial(SimpleHTTPRequestHandler, directory=Path(__file__).resolve().parents[1])
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        errors = []
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv("UFO_CHROMIUM_PATH"))
            page = browser.new_page(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
            page.on("pageerror", lambda error: errors.append(str(error)))
            try:
                page.goto(f"http://127.0.0.1:{server.server_port}/")
                expect(page.get_by_text("100,000", exact=True).first).to_be_visible()
                yield page
                assert not errors
            finally:
                browser.close()
                server.shutdown()


def test_shape_filters_and_archive_position(dashboard):
    page = dashboard
    page.locator("select").nth(0).select_option("India")
    page.locator("select").nth(1).select_option("Disc")
    expect(page.locator(".kpi").first).to_contain_text("2,491")
    expect(page.get_by_role("button", name="Triangle", exact=False).first).to_be_disabled()
    page.locator(".shape-card").filter(has=page.get_by_role("heading", name="Disc", exact=True)).click()
    expect(page.get_by_role("dialog")).to_contain_text("2,491")
    page.keyboard.press("Escape")
    page.get_by_role("button", name="Archive", exact=True).click()
    page.get_by_role("button", name="Next →").click()
    expect(page.get_by_text("Showing 41–80 of 2,491 matching records.")).to_be_visible()
    page.get_by_role("button", name="Overview", exact=True).click()
    page.get_by_role("button", name="Archive", exact=True).click()
    expect(page.get_by_text("Showing 41–80 of 2,491 matching records.")).to_be_visible()
    page.get_by_role("button", name="Reset filters").click()
    expect(page.get_by_text("Showing 1–40 of 100,000 matching records.")).to_be_visible()


def test_globe_marker_click_and_drag(dashboard):
    page = dashboard
    marker = page.locator('.country-marker[aria-label="Select India"]')
    marker.locator("circle").nth(1).click()
    expect(page.get_by_role("button", name="Filter to India", exact=True)).to_be_enabled()
    stage = page.locator(".globe-stage")
    box = stage.bounding_box()
    transform = marker.get_attribute("transform")
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.down()
    page.mouse.move(box["x"] + box["width"] / 2 + 35, box["y"] + box["height"] / 2, steps=5)
    page.mouse.up()
    assert marker.get_attribute("transform") != transform
    page.get_by_role("button", name="Filter to India", exact=True).click()
    expect(page.locator(".kpi").first).to_contain_text("12,543")


def test_monthly_chart_evidence_baseline_and_score_bands(dashboard):
    page = dashboard
    chart = page.get_by_role("img", name="Supplied score intervals.", exact=False)
    expect(chart).to_be_visible()
    assert "9–10:" in chart.get_attribute("aria-label")
    assert len(chart.locator("rect").all()) == 9
    start_year = page.get_by_role("spinbutton", name="Start year")
    start_year.fill("2024")
    start_year.press("Tab")
    expect(page.locator(".kpi").first).to_contain_text("829")
    expect(page.get_by_role("img", name="Monthly reports in 2024", exact=False)).to_be_visible()
    page.locator("select").nth(2).select_option("Yes")
    expect(page.locator(".kpi").first).to_contain_text("413")
    expect(page.locator(".kpi").nth(1)).to_contain_text("49.8%")


def test_mobile_navigation_to_signal_lab(dashboard):
    page = dashboard
    page.set_viewport_size({"width": 320, "height": 800})
    assert page.evaluate("document.documentElement.scrollWidth") <= 320
    page.get_by_role("link", name="Signal Lab", exact=False).click()
    expect(page.locator("#ratio")).to_have_text("6.87×")
    page.locator("#evening").check()
    expect(page.locator("#ratio")).to_have_text("2.11×")
    page.get_by_role("button", name="Time vault", exact=False).click()
    expect(page.locator("#count")).to_have_text("21")
    expect(page.locator("#known")).to_have_text("of 101 dated rows")
    expect(page.locator("#batch")).to_contain_text("158 files")
    page.locator("#release").select_option(index=8)
    expect(page.locator("#batch")).to_contain_text("81 files")
    page.get_by_role("button", name="Closed cases", exact=False).click()
    page.get_by_role("button", name="Reveal the result").click()
    expect(page.locator("#difference")).to_contain_text("75%")


def test_signal_lab_missing_snapshot(dashboard):
    page = dashboard
    page.route("**/data/signal-lab.json", lambda route: route.fulfill(status=404))
    page.get_by_role("link", name="Signal Lab", exact=False).click()
    expect(page.get_by_role("status")).to_contain_text("Snapshot request failed (HTTP 404)")
    expect(page.get_by_role("button", name="Reload Signal Lab")).to_be_visible()
    expect(page.get_by_role("navigation", name="Experiments")).to_be_hidden()


if __name__ == "__main__":
    for check in (
        test_shape_filters_and_archive_position,
        test_globe_marker_click_and_drag,
        test_monthly_chart_evidence_baseline_and_score_bands,
        test_mobile_navigation_to_signal_lab,
        test_signal_lab_missing_snapshot,
    ):
        with dashboard() as page:
            check(page)
        print(f"PASS {check.__name__}")
