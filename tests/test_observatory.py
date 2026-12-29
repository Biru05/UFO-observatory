import practice_fixture as practice
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import re
from pathlib import Path
from threading import Thread

from contextlib import contextmanager
from playwright.sync_api import expect, sync_playwright


@contextmanager
def dashboard(sample=True, *, engine="chromium", start="", directory=None, fixture=False):
    handler = partial(SimpleHTTPRequestHandler, directory=directory or Path(__file__).resolve().parents[1])
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        errors = []
        with sync_playwright() as playwright:
            binary = os.getenv("UFO_CHROMIUM_PATH") if engine == "chromium" else None
            browser = getattr(playwright, engine).launch(executable_path=binary)
            page = browser.new_page(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
            page.on("pageerror", lambda error: errors.append(str(error)))
            try:
                if sample or fixture:
                    practice.install(page)
                page.goto(f"http://127.0.0.1:{server.server_port}/{start}")
                if sample:
                    practice.submit(page)
                    expect(page.get_by_text("100,000", exact=True).first).to_be_visible(timeout=15000)
                yield page
                assert not errors, errors
            finally:
                browser.close()
                server.shutdown()


def test_shape_filters_and_archive_position(dashboard):
    page = dashboard
    page.locator("select").nth(0).select_option("India")
    page.locator("select").nth(1).select_option("Disc")
    expect(page.locator(".kpi").first).to_contain_text("2,534")
    expect(page.get_by_role("button", name="Triangle", exact=False).first).to_be_disabled()
    page.locator(".shape-card").filter(has=page.get_by_role("heading", name="Disc", exact=True)).click()
    expect(page.get_by_role("dialog")).to_contain_text("2,534")
    page.keyboard.press("Escape")
    page.get_by_role("button", name="Archive", exact=True).click()
    page.get_by_role("button", name="Next →").click()
    expect(page.get_by_text("Showing 41–80 of 2,534 matching records.")).to_be_visible()
    page.get_by_role("button", name="Overview", exact=True).click()
    page.get_by_role("button", name="Archive", exact=True).click()
    expect(page.get_by_text("Showing 41–80 of 2,534 matching records.")).to_be_visible()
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
    expect(page.locator(".kpi").first).to_contain_text("12,576")


def test_monthly_chart_evidence_baseline_and_score_bands(dashboard):
    page = dashboard
    chart = page.get_by_role("img", name="Supplied score intervals.", exact=False)
    expect(chart).to_be_visible()
    assert "9–10:" in chart.get_attribute("aria-label")
    assert len(chart.locator("rect").all()) == 9
    slider = page.locator('.responsive-plot .scrubber').first
    slider.focus()
    page.keyboard.press('Home')
    for width in (320,360,390):
        page.set_viewport_size({'width':width,'height':840})
        page.evaluate("document.documentElement.style.fontSize='20px'")
        page.wait_for_function("""() => {
            const plots=[...document.querySelectorAll('.responsive-plot svg')]
            return plots.length===2 && plots.every(g=>{
                const rect=g.getBoundingClientRect()
                return Math.abs(g.viewBox.baseVal.width-rect.width)<2 &&
                    [...g.querySelectorAll('text')].every(t=>{
                        const r=t.getBoundingClientRect()
                        return parseFloat(getComputedStyle(t).fontSize)*t.getScreenCTM().a>=12 &&
                            r.left>=rect.left-1 && r.right<=rect.right+1
                    })
            })
        }""")
        expect(slider).to_have_value('0')
    page.evaluate("document.documentElement.style.fontSize=''")
    page.set_viewport_size({'width':1280,'height':900})
    start_year = page.get_by_role("spinbutton", name="Start year")
    start_year.fill("2024")
    start_year.press("Tab")
    expect(page.locator(".kpi").first).to_contain_text("820")
    expect(page.get_by_role("img", name="Monthly reports in 2024", exact=False)).to_be_visible()
    page.locator("select").nth(2).select_option("Yes")
    expect(page.locator(".kpi").first).to_contain_text("414")
    expect(page.locator(".kpi").nth(1)).to_contain_text("50.5%")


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


def test_night_scene_and_motion(dashboard):
    page = dashboard
    canvas = page.locator(".night-sky")
    launch = page.get_by_role("button", name="View scene")
    dialog = page.locator("dialog.theatre")
    toggle = page.locator(".masthead .motion-toggle")
    expect(toggle).to_have_attribute("aria-pressed", "false")
    expect(canvas).to_be_visible()
    page.locator("select").nth(0).select_option("India")
    expect(page.locator(".kpi").first).to_contain_text("12,576")
    page.emulate_media(reduced_motion="no-preference")
    launch.click()
    expect(dialog).to_be_visible()
    expect(dialog).to_have_css("opacity", "1")
    expect(dialog.locator(".night-sky")).to_have_count(1)
    # Count frames drawn on this specific canvas, without comparing screenshots.
    canvas.evaluate("""node => {
        const ctx = node.getContext('2d'), clear = ctx.clearRect.bind(ctx);
        window.paints = 0;
        ctx.clearRect = (...args) => { window.paints++; clear(...args); };
    }""")
    dialog.locator(".motion-toggle").click()
    page.wait_for_function("window.paints > 2")
    page.keyboard.press("Escape")
    expect(launch).to_be_focused()
    expect(toggle).to_have_attribute("aria-pressed", "true")
    page.emulate_media(reduced_motion="reduce")
    expect(toggle).to_have_attribute("aria-pressed", "false")
    expect(page.locator(".hero .night-sky")).to_have_count(1)
    expect(page.locator(".kpi").first).to_contain_text("12,576")
    page.set_viewport_size({"width": 320, "height": 800})
    launch.click()
    expect(dialog.locator(".exit-scene")).to_be_in_viewport()
    assert canvas.bounding_box()["width"] == 320
    dialog.locator(".exit-scene").click()
    expect(launch).to_be_focused()
    for tab in ("Classifications", "Archive"):
        page.get_by_role("button", name=tab, exact=True).click()
        expect(canvas).to_be_hidden()
        expect(launch).to_be_hidden()
    page.get_by_role("button", name="Overview", exact=True).click()
    expect(canvas).to_be_visible()
    expect(page.locator(".kpi").first).to_contain_text("12,576")
    assert page.evaluate("document.documentElement.scrollWidth") <= 320


def test_earth_comparison_and_timeline(page):
    launch = page.get_by_role("button", name="Explore Earth")
    launch.click()
    dialog = page.locator(".earth-dialog[open]")
    expect(dialog.locator(".earth-loading")).to_have_count(0)
    expect(dialog.locator(".earth-time-head")).to_contain_text("100,000 reports")
    first = dialog.get_by_label("First country")
    second = dialog.get_by_label("Second country")
    first.select_option("India")
    second.select_option("USA")
    expect(dialog.locator(".earth-delta")).to_have_text("India has 112 more reports than USA.")
    first.select_option("USA")
    expect(second).to_have_value("India")
    dialog.locator(".earth-track").press("End")
    expect(dialog.locator(".earth-period")).to_have_text("2024")
    expect(dialog.locator(".earth-time-head")).to_contain_text("820 reports")
    expect(dialog.locator(".earth-delta")).to_have_text("USA has 19 more reports than India.")
    dialog.locator(".earth-play").click()
    expect(dialog.locator(".earth-period")).to_have_text("1901", timeout=3500)
    dialog.locator(".earth-play").click()
    expect(dialog.locator(".earth-play")).to_have_attribute("aria-pressed", "false")
    dialog.locator(".earth-all").click()
    expect(dialog.locator(".earth-period")).to_have_text("1900–2024")
    page.keyboard.press("Escape")
    expect(launch).to_be_focused()
    expect(page.locator(".kpi").first).to_contain_text("100,000")
    expect(page.locator(".filters select").first).to_have_value("All")
    page.set_viewport_size({"width": 320, "height": 790})
    page.locator(".globe-stage").scroll_into_view_if_needed()
    page.wait_for_function("""() => {
        const stage = document.querySelector(".globe-stage");
        const circle = stage.querySelector(".earth-orbit circle");
        const canvas = stage.querySelector("canvas");
        return Math.abs(canvas.width/canvas.height - stage.clientWidth/stage.clientHeight)<.01 &&
          Number(circle.getAttribute("cx")) === stage.clientWidth/2;
    }""", timeout=3000)
    launch.click()
    assert dialog.evaluate("d=>d.scrollWidth <= d.clientWidth")
    dialog.locator(".earth-exit").click()
    expect(launch).to_be_focused()


def test_earth_archive_and_shape_filters(page):
    start = page.get_by_role("spinbutton", name="Start year")
    start.fill("2024")
    start.press("Tab")
    page.locator(".filters select").nth(2).select_option("Yes")
    expect(page.locator(".kpi").first).to_contain_text("414")
    page.locator(".shape-card").filter(has=page.get_by_role("heading", name="Disc", exact=True)).click()
    page.locator(".modal .earth-launch").click()
    dialog = page.locator(".earth-dialog[open]")
    expect(dialog.locator(".earth-time-head")).to_contain_text("85 reports")
    dialog.get_by_label("First country").select_option("India")
    dialog.get_by_label("Second country").select_option("UK")
    dialog.locator(".earth-track").press("Home")
    expect(dialog.locator(".earth-period")).to_have_text("Jan 2024")
    expect(dialog.locator(".earth-time-head")).to_contain_text("9 reports")
    expect(dialog.locator(".earth-tile strong")).to_have_text(["1", "2"])
    dialog.locator(".earth-all").click()
    expect(dialog.locator(".earth-tile strong")).to_have_text(["9", "7"])
    dialog.get_by_role("button", name="Filter to India").click()
    expect(page.locator(".kpi").first.locator("strong")).to_have_text("9")
    expect(page.locator(".earth-dialog")).to_have_count(1)
    page.get_by_role("button", name="Archive", exact=True).click()
    expect(page.locator(".archive-records tbody tr")).to_have_count(9)
    page.locator(".earth-launch").click()
    expect(dialog.locator(".earth-time-head")).to_contain_text("9 reports")
    expect(dialog.locator(".earth-fit")).to_be_hidden()
    expect(dialog.get_by_label("First country")).to_have_value("India")
    page.keyboard.press("Escape")
    expect(dialog).to_have_count(0)


def test_earth_geography_and_zoom(page):
    # Sample all country anchors and ocean cells at latitudes where land
    # polygons cross the date line. Those cells must remain water.
    codes = page.evaluate("""async () => {
        const image=new Image();
        image.src="assets/regions.png";
        await image.decode();
        const canvas=document.createElement('canvas');
        canvas.width=image.width;canvas.height=image.height;
        const g=canvas.getContext('2d');
        g.drawImage(image,0,0);
        return [[134,-25],[-52,-14],[-106,57],[104,35],[10,51],[79,21],[-2,54],[-99,39],
                [0,67],[3,71.2],[-130,-16.51],[30,-87]].map(([x,y]) =>
          g.getImageData(Math.floor((x+180)*image.width/360),Math.floor((90-y)*image.height/180),1,1).data[0]);
    }""")
    assert codes == [2,3,4,5,6,7,8,9,0,0,0,1], codes
    page.locator(".earth-launch").click()
    dialog = page.locator(".earth-dialog[open]")
    earth = dialog.locator(".world-sphere")
    dialog.get_by_role("button", name="Zoom in").click()
    expect(dialog.locator(".earth-coordinates")).to_contain_text("1.3×")
    earth.press("+")
    expect(dialog.locator(".earth-coordinates")).to_contain_text("1.7×")
    earth.press("Home")
    expect(dialog.locator(".earth-coordinates")).to_contain_text("1.0×")
    expect(dialog.get_by_role("button", name="Zoom out")).to_be_disabled()
    earth.press("ArrowLeft")
    earth.press(" ")
    expect(dialog.locator(".earth-spin")).to_have_attribute("aria-pressed", "true")
    earth.press(" ")
    expect(dialog.locator(".earth-spin")).to_have_attribute("aria-pressed", "false")


def test_earth_without_map_assets(page):
    page.route("**/assets/regions.png", lambda route: route.fulfill(status=404))
    page.reload()
    expect(page.locator(".earth-loading")).to_contain_text("Map unavailable")
    page.locator(".earth-launch").click()
    page.get_by_label("First country").select_option("Canada")
    expect(page.locator(".earth-tile strong").first).to_have_text("2,456")
    page.keyboard.press("Escape")
    practice.submit(page)
    expect(page.locator(".kpi strong").first).to_have_text("100,000",timeout=15000)
    expect(page.locator(".earth-loading")).to_contain_text("Map unavailable")
    page.locator(".earth-launch").click()
    page.get_by_label("First country").select_option("Canada")
    expect(page.locator(".earth-tile strong").first).to_have_text("12,546")
    page.get_by_role("button", name="Filter to Canada").click()
    expect(page.locator(".kpi").first).to_contain_text("12,546")


def test_pursue_places_and_isolation(page):
    page.locator(".filters select").first.select_option("India")
    expect(page.locator(".kpi").first).to_contain_text("12,576")
    page.set_viewport_size({"width": 320, "height": 765})
    page.locator(".pr-banner").click()
    modal = page.locator(".pursue")
    expect(modal).to_be_visible()
    expect(modal.locator(".pr-detail h3")).to_have_text("Tehran")
    modal.get_by_role("button", name="Previous place").click()
    expect(modal.locator(".pr-detail h3")).to_have_text("Nancy")
    picker = modal.get_by_label("Place in release")
    assert picker.locator("option").count() == 8
    picker.select_option(label="Detroit")
    modal.get_by_role("button", name="15 km").click()
    expect(modal.locator("canvas")).to_have_attribute("aria-label", "Detroit, United States, 15 km view. Town centre only.")
    expect(modal.locator("iframe")).to_have_count(0)
    # Check the requested viewport without downloading third party tiles.
    page.route("https://www.openstreetmap.org/**", lambda route: route.fulfill(status=200, body="map"))
    modal.get_by_role("button", name="Streets").click()
    assert "bbox=-83." in modal.locator("iframe").get_attribute("src")
    modal.get_by_role("button", name="Globe", exact=True).click()
    expect(modal.locator("iframe")).to_have_count(0)
    assert modal.evaluate("d=>d.scrollWidth<=d.clientWidth")
    page.keyboard.press("Escape")
    expect(page.locator(".pr-banner")).to_be_focused()
    expect(page.locator(".kpi").first).to_contain_text("12,576")


def test_pursue_media_and_search(page):
    page.locator(".earth-launch").click()
    page.locator(".pr-earth").click()
    page.get_by_role("button", name="162 files").click()
    records = page.locator(".pr-record")
    expect(records).to_have_count(162)
    expect(records.locator('.serial-review')).to_have_count(3)
    for serial, linked in [(3,5),(4,3),(5,4)]:
        row = records.filter(has_text=f'September 2023 Sighting - Serial {serial}')
        expect(row.locator('.serial-review')).to_contain_text(f'filename says Serial {linked}')
        expect(row.locator('a[href$=".pdf"]')).to_have_count(0)
        expect(row.locator('a')).to_contain_text('Release index')
    kind = page.get_by_label("File type")
    for key, count in [("PDF",120),("IMG",14),("VID",28)]:
        kind.select_option(key)
        expect(records).to_have_count(count)
    expect(page.locator(".pr-record a[href*='dvidshub.net']")).to_have_count(28)
    query = page.get_by_label("Find a release file")
    query.fill("PR21")
    expect(records).to_have_count(1)
    expect(records.get_by_text("Watch", exact=False)).to_have_attribute("href","https://www.dvidshub.net/video/1006059")
    expect(records.locator("a[href$='.pdf']")).to_have_count(1)
    query.fill("no-such-title")
    expect(records).to_have_count(0)
    page.locator(".pr-filters button").click()
    expect(records).to_have_count(162)
    page.locator(".pr-close").click()
    expect(page.locator(".earth-dialog")).to_be_visible()
    expect(page.locator(".pr-earth")).to_be_focused()
    page.keyboard.press("Escape")
    expect(page.locator(".earth-launch")).to_be_focused()


def test_source_context(page):
    box = page.locator(".source-check")
    expect(box).to_contain_text("Unverified")
    page.set_viewport_size({"width": 320, "height": 740})
    box.locator("summary").click()
    expect(box.locator("dd")).to_have_text(["100,000 of 100,000", "4", "7,947 records", "12,416–12,576"])
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.locator("select").nth(0).select_option("India")
    expect(page.locator(".kpi").first).to_contain_text("12,576")
    expect(box.locator("dd").first).to_have_text("100,000 of 100,000")
    page.get_by_role("button", name="Archive", exact=True).click()
    expect(box).to_be_visible()
    page.get_by_role("button", name="Classifications", exact=True).click()
    expect(box).to_be_hidden()


def test_csv_validation(page):
    import base64
    import hashlib
    # Pin the miniature edition to its own bytes so these cases exercise row
    # validation. The production suite separately tests the real release pin.
    engine_path = "**/src/csv-engine.js"
    engine = (Path(__file__).resolve().parents[1] / "src/csv-engine.js").read_text()
    header = "sighting_id,date,location,shape,duration_seconds,description,evidence,credibility_score\n"
    rows = "1,2024-02-29,India,Disc,60,First,Yes,8\n2,2024-03-31,USA,Orb,180,Second,No,4\n"
    def load(body):
        payload = (header + body).encode()
        digest = base64.b64encode(hashlib.sha256(payload).digest()).decode()
        fixture = re.sub(r"rows:100000,integrity:'sha256-[^']+'",
                         "rows:2,integrity:'sha256-" + digest + "'", engine)
        assert fixture != engine
        page.unroute(engine_path)
        page.route(engine_path, lambda route: route.fulfill(body=fixture, content_type="text/javascript"))
        page.reload()
        practice.submit(page, payload)
    load(rows)
    expect(page.locator(".kpi strong").first).to_have_text("2")
    expect(page.locator(".source-check summary")).not_to_contain_text("Likely synthetic")
    page.locator(".source-check summary").click()
    expect(page.locator(".source-profile dd")).to_have_text(["2 of 2", "2", "2 records", "1–1"])
    expect(page.locator(".kpi").nth(1)).to_contain_text("50.0%")
    expect(page.locator(".kpi").nth(2)).to_contain_text("6.00")
    expect(page.locator(".kpi").nth(3)).to_contain_text("2.0 min")
    for invalid in [rows.replace("2024-02-29","2023-02-29"), rows.replace("2,2024-", "1,2024-"), rows.replace("First", " ")]:
        load(invalid)
        expect(page.locator(".status").first).to_contain_text("Invalid record")
        expect(page.locator(".kpi strong").first).to_have_text("62,566")


def test_archive_trails(page):
    page.get_by_role('button',name='Archive',exact=True).click()
    before=page.locator('.kpi strong').all_text_contents()
    page.locator('.pr-banner').click()
    dlg=page.locator('.pursue')
    grid=dlg.locator('.trail-list button')
    expect(grid).to_have_count(10)
    expect(dlg.locator('.trail-ref')).to_have_text('DEFE 24/1948/1')
    for width in (1280,390,320):
        page.set_viewport_size({'width':width,'height':844})
        assert dlg.evaluate('e=>e.scrollWidth<=e.clientWidth')
    field=dlg.locator('.trail-controls input')
    dlg.get_by_label('Archive source').select_option('uk')
    expect(grid).to_have_count(5)
    field.fill('1990')
    expect(grid).to_have_count(2)
    field.fill('DEFE 31/172/1')
    expect(grid).to_have_count(1)
    expect(dlg.locator('.trail-detail a').first).to_have_attribute('href',re.compile('https://www.nationalarchives.gov.uk/'))
    field.fill('no-such-archive')
    expect(dlg.locator('.trail-grid')).to_be_hidden()
    dlg.get_by_text('Compare Haines',exact=True).click()
    expect(grid).to_have_count(2)
    expect(dlg.locator('.trail-pair a')).to_have_count(2)
    grid.last.click()
    expect(dlg.locator('.trail-ref')).to_have_text('MS 0706')
    dlg.get_by_text('Reset search',exact=True).click()
    expect(grid).to_have_count(10)
    dlg.get_by_text('162 files',exact=True).click()
    expect(dlg.locator('.pr-record')).to_have_count(162)
    page.keyboard.press('Escape')
    expect(page.locator('.pr-banner')).to_be_focused()
    expect(page.locator('.kpi strong')).to_have_text(before)


def test_reading_room(page):
    import re
    page.locator(".pr-banner").click()
    page.get_by_text("Greer library", exact=True).click()
    expect(page.locator(".rr-summary strong")).to_have_text(["150", "8", "80"])
    for i, count in enumerate([5, 2, 1, 1]):
        page.locator(".rr-menu button").nth(i).click()
        expect(page.locator(".rr-item")).to_have_count(count)
        if i >= 2:
            domain = "nationalarchives" if i == 2 else "www.fbi.gov"
            expect(page.locator(f".rr-body a[href*='{domain}']")).to_be_visible()
    page.locator(".rr-all").click()
    ids = re.findall(r"#\d+", " ".join(page.locator(".rr-numbers").all_text_contents()))
    assert len(ids) == len(set(ids)) == 150
    page.locator(".rr-search").fill("18651")
    expect(page.locator(".rr-numbers")).to_have_text("#18651")
    page.get_by_role("button", name="162 files").click()
    expect(page.locator(".pr-record")).to_have_count(162)
    page.keyboard.press("Escape")
    expect(page.locator(".kpi").first).to_contain_text("100,000")


def test_findings(page):
    question = page.locator(".finding h2")
    action = page.locator(".finding-run")
    expect(question).to_contain_text("Would 2012")
    expect(page.locator(".civil-grid polyline").first).to_be_visible()
    expect(page.locator(".civil-grid .chart polyline")).to_have_count(2)
    expect(page.locator(".peak-note")).to_contain_text("3,242")
    action.click()
    expect(question).to_have_text("2012 still leads.")
    expect(page.locator(".kpi strong").first).to_have_text("31,855")
    expect(page.locator(".civil-filters select").nth(1)).to_have_value("Other hours")
    expect(action).to_be_focused()
    page.get_by_role("button", name="Expand reporting timeline").click()
    expect(page.get_by_role("dialog").locator(".peak-note")).to_contain_text("2012 still leads")
    page.keyboard.press("Escape")
    action.click()
    page.locator(".civil-filters select").first.select_option("UK")
    expect(question).to_contain_text("Would 2009")
    action.click()
    expect(question).to_have_text("The peak shifts from 2009 to 2006.")
    expect(page.locator(".kpi strong").last).to_have_text("2006")
    action.click()
    page.get_by_role("button", name="Coverage", exact=True).click()
    expect(page.locator(".finding-copy p")).to_contain_text("7,156 of 62,566")
    action.click()
    expect(action).to_contain_text("Inspect unmapped")
    action.click()
    expect(page.locator(".kpi strong").first).to_have_text("7,156")
    expect(page.locator(".globe-world")).to_have_count(0)
    page.get_by_role("button", name="Archive", exact=True).click()
    expect(page.locator(".finding")).to_have_count(0)
    expect(page.locator(".kpi strong").first).to_have_text("7,156")
    page.get_by_role("button", name="Overview", exact=True).click()
    action.click()
    expect(page.locator(".globe-world")).to_have_count(1)
    expect(page.locator(".shape-story .shape-card").nth(3)).to_contain_text("+4.11 pp")


def test_compact_overview(page):
    page.set_viewport_size({"width": 320, "height": 740})
    expect(page.locator(".finding-run")).to_be_in_viewport()
    expect(page.locator(".civil-filters")).to_be_hidden()
    page.get_by_role("button", name="Compact view").click()
    expect(page.locator(".hero-art")).to_be_hidden()
    page.locator(".filter-summary").click()
    page.locator(".civil-filters select").first.select_option("Canada")
    page.locator(".filter-summary").click()
    expect(page.locator(".filter-summary")).to_contain_text("Canada")
    expect(page.locator(".kpi strong").first).to_have_text("2,456")
    for width in [320, 390, 700, 768, 1024, 1120, 1366]:
        page.set_viewport_size({"width": width, "height": 820})
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.get_by_role("button", name="Show scene").click()
    expect(page.locator(".hero-art")).to_be_visible()
    practice.submit(page)
    expect(page.locator(".baseline-row")).to_have_count(5,timeout=15000)
    expect(page.locator(".baseline-row").first).to_contain_text("0.0 pp")
    page.locator(".filters select").nth(1).select_option("Disc")
    expect(page.locator(".baseline-row").filter(has_text="Disc")).to_contain_text("100.0% vs 20.0%")
    expect(page.locator(".baseline-row").filter(has_text="Disc")).to_contain_text("+80.0 pp")


def test_public_rollups(page):
    expect(page.locator(".kpi strong")).to_have_text(["62,566","55,410","7,156","2012"])
    expect(page.locator(".status").first).to_be_empty()
    expect(page.locator(".civil-night")).to_contain_text("30,711 of 62,566")
    page.get_by_role("button",name="Explore Earth").click()
    dialog = page.locator(".earth-dialog")
    expect(dialog.locator(".earth-time-head")).to_contain_text("55,410 reports")
    dialog.get_by_label("First country").select_option("USA")
    page.get_by_role("button",name="Filter to USA").click()
    expect(page.locator(".kpi strong").first).to_have_text("50,849")
    page.locator(".civil-filters select").nth(1).select_option("20:00–23:59")
    expect(page.locator(".kpi strong").first).to_have_text("25,234")
    page.get_by_role("button",name="Archive",exact=True).click()
    assert sum(int(v.replace(",","")) for v in page.locator("tbody tr td:nth-child(2)").all_text_contents())==25234
    page.locator(".civil-filters select").first.select_option("Unspecified")
    expect(page.locator(".kpi strong").first).to_have_text("3,300")
    expect(page.locator(".globe-world")).to_have_count(0)
    page.get_by_role("button",name="Reset filters").click()
    page.get_by_role("button",name="Overview",exact=True).click()
    page.locator(".shape-card").first.click()
    expect(page.get_by_role("dialog")).to_contain_text("5,442 of 25,152")
    page.keyboard.press("Escape")
    page.locator(".civil-filters select").last.select_option("2007–2013")
    expect(page.locator(".kpi strong").first).to_have_text("37,414")
    practice.submit(page)
    expect(page.locator(".kpi strong").first).to_have_text("100,000",timeout=15000)
    page.locator(".filters select").first.select_option("India")
    page.get_by_role("button",name="Historical reports",exact=True).click()
    expect(page.locator(".kpi strong").first).to_have_text("37,414")
    page.get_by_role("button",name="Practice data",exact=True).click()
    expect(page.locator(".kpi strong").first).to_have_text("12,576")


def test_private_import(page):
    control=page.locator('input[type=file]')
    def submit(text):
        control.set_input_files({"name":"private.csv","mimeType":"text/csv","buffer":text.encode()})
    submit("datetime,city,state,country,shape,duration (seconds)\n"
           "2/29/2004 20:30,Alpha,tx,us,light,60\n"
           "11/7/2004 24:00,Beta,,,,bad\n"
           "2/29/2003 01:00,Invalid,au,au,triangle,5\n"
           "1/3/2004 19:59,Gamma,bc,ca,circle,180\n")
    expect(page.locator(".kpi strong")).to_have_text(["3","2","1","2 min"])
    expect(page.locator("footer")).to_contain_text("1 excluded")
    page.get_by_role("button",name="Archive",exact=True).click()
    expect(page.locator("tbody tr")).to_have_count(3)
    expect(page.locator("tbody tr").first).to_contain_text("24:00")
    page.locator(".civil-filters select").nth(1).select_option("Light")
    expect(page.locator("tbody tr")).to_have_count(1)
    expect(page.locator("tbody")).to_contain_text("Alpha")
    submit("date,city\n1,Toronto")
    expect(page.locator(".status").first).to_contain_text("File not applied")
    expect(page.locator("tbody")).to_contain_text("Alpha")
    page.get_by_role("button",name="Forget CSV").click()
    expect(page.locator(".kpi strong").first).to_have_text("62,566")
    expect(page.get_by_text("Alpha",exact=False)).to_have_count(0)



def test_atlas_render_quality(page):
    page.get_by_role("button", name="Atlas", exact=True).click()
    atlas = page.locator(".atlas")
    quality = atlas.get_by_label("Rendering quality")
    canvas = atlas.locator(".at-canvas")
    expect(quality).to_have_value("auto")
    expect(canvas).to_have_attribute("data-render", "refined")
    quality.select_option("eco")
    expect(canvas).to_have_attribute("data-render", "economy")
    canvas.press("ArrowLeft")
    expect(atlas.locator(".at-readout")).not_to_contain_text("19.0°E")
    position = atlas.locator(".at-readout").inner_text()
    quality.select_option("detail")
    expect(canvas).to_have_attribute("data-render", "refined")
    expect(atlas.locator(".at-readout")).to_have_text(position)
    atlas.get_by_role("button", name="City", exact=True).click()
    expect(canvas).to_have_attribute("data-render", "local")
    quality.select_option("auto")
    expect(atlas.locator(".at-readout")).to_contain_text("15 km")
    expect(atlas.locator(".at-location h3")).to_have_text("Tehran")
    atlas.get_by_role("button", name="Globe", exact=True).click()
    expect(canvas).to_have_attribute("data-render", "refined")
    page.keyboard.press("Escape")
    expect(atlas).to_have_count(0)


def test_atlas_worker_unavailable(page):
    page.add_init_script("window.Worker=undefined")
    page.reload()
    page.get_by_role("button", name="Atlas", exact=True).click()
    atlas = page.locator(".atlas")
    expect(atlas.locator(".at-canvas")).to_have_attribute("data-render", "fallback")
    atlas.get_by_role("button", name="City", exact=True).click()
    expect(atlas.locator(".at-key")).to_contain_text("Terrain")
    atlas.get_by_role("button", name="Reports", exact=True).click()
    expect(atlas.locator(".at-sub")).to_contain_text("55,410")
    expect(atlas.locator(".at-entry")).to_have_count(5)


def test_atlas_mobile_shortcuts(page):
    page.set_viewport_size({"width":320,"height":740})
    page.get_by_role("button", name="Atlas", exact=True).click()
    atlas = page.locator(".atlas")
    button = lambda s: atlas.get_by_role("button", name=s, exact=True)
    expect(button("Next map selection")).to_be_in_viewport()
    button("Next map selection").click()
    expect(atlas.locator(".at-summary strong")).to_have_text("San Carlos de Bariloche")
    button("Details for San Carlos de Bariloche").click()
    expect(atlas.locator(".at-detail")).to_be_focused()
    expect(atlas.locator(".at-location h3")).to_be_in_viewport()
    atlas.locator(".at-back").click()
    expect(atlas.locator(".at-canvas")).to_be_focused()
    button("Find a place").click()
    search = atlas.get_by_label("Search atlas")
    expect(search).to_be_focused()
    search.fill("Detroit")
    search.press("Enter")
    expect(atlas.locator(".at-summary strong")).to_have_text("Detroit")
    expect(atlas.locator(".at-canvas")).to_be_in_viewport()
    expect(button("Previous map selection")).to_be_disabled()
    for width in (320,375,430,768,854,1024,1440):
        page.set_viewport_size({"width":width,"height":812})
        assert atlas.evaluate("d=>d.scrollWidth<=d.clientWidth")
        assert atlas.locator(".at-head").evaluate("h=>h.scrollWidth<=h.clientWidth")
    expect(atlas.locator(".at-dock")).to_be_hidden()


def test_atlas_zoom_continuity(page):
    page.get_by_role("button", name="Atlas", exact=True).click()
    atlas = page.locator(".atlas")
    button = lambda name: atlas.get_by_role("button", name=name, exact=True)
    slider = atlas.get_by_role("slider", name="Atlas zoom")
    motion = button("Atlas motion")
    expect(motion).to_have_attribute("aria-pressed", "false")
    expect(atlas.locator(".at-pulse")).to_be_hidden()
    for value, level in [(280, "Continent"), (545, "Region"), (850, "City")]:
        slider.fill(str(value))
        expect(atlas.locator(".at-band")).to_have_text(level)
        expect(slider).to_have_attribute("aria-valuetext", re.compile(level))
    slider.press("End")
    expect(atlas.locator(".at-readout")).to_contain_text("5 km")
    expect(button("Zoom in")).to_be_disabled()
    slider.press("Home")
    expect(button("Zoom out")).to_be_disabled()
    button("Region").click()
    expect(atlas.locator(".at-readout")).to_contain_text("50 km")
    button("Zoom out").click()
    expect(atlas.locator(".at-readout")).to_contain_text("70 km")
    atlas.locator(".at-canvas").press("-")
    expect(atlas.locator(".at-readout")).to_contain_text("94.5 km")
    button("Reports").click()
    slider.press("End")
    expect(atlas.locator(".at-readout")).to_contain_text("6.0×")
    expect(button("Zoom in")).to_be_disabled()
    expect(button("City")).to_have_count(0)
    expect(atlas.locator(".at-entry")).to_have_count(5)
    expect(atlas.locator(".at-key")).to_contain_text("countries only")
    expect(atlas.locator("iframe")).to_have_count(0)


def test_atlas_flight_and_interruption(page):
    page.get_by_role("button", name="Atlas", exact=True).click()
    atlas = page.locator(".atlas")
    button = lambda name: atlas.get_by_role("button", name=name, exact=True)
    button("Atlas motion").click()
    expect(atlas.locator(".at-pulse")).not_to_have_attribute("hidden", "")
    atlas.evaluate("""d => {
        window.scaleLog = [];
        const input=d.querySelector('.at-slider');
        new MutationObserver(() => scaleLog.push([+input.value,d.dataset.scale]))
            .observe(input,{attributes:true,attributeFilter:['aria-valuetext']});
    }""")
    button("City").click()
    expect(atlas.locator(".at-readout")).to_contain_text("15 km", timeout=6500)
    trace = page.evaluate("scaleLog")
    assert len(set(v for v, _ in trace)) >= 5, trace
    assert {"Orbit", "Region", "City"}.issubset({s for _, s in trace}), trace
    assert all(a[0] <= b[0] for a, b in zip(trace, trace[1:])), trace
    expect(atlas.locator(".at-wave")).not_to_have_attribute("hidden", "")
    button("Next place").click()
    expect(atlas.locator(".at-location h3")).to_have_text("San Carlos de Bariloche")
    expect(atlas.locator(".at-band")).to_have_text("Orbit", timeout=5000)
    button("Atlas motion").click()
    expect(atlas.locator(".at-readout")).to_contain_text("15 km")
    expect(atlas.locator(".at-wave")).to_be_hidden()
    button("Globe").click()
    expect(atlas.locator(".at-readout")).to_contain_text("71.3°W")
    button("Atlas motion").click()
    button("Region").click()
    atlas.locator(".at-slider").press("End")
    expect(atlas.locator(".at-readout")).to_contain_text("5 km")
    page.keyboard.press("Escape")
    expect(atlas).to_have_count(0)


def test_atlas_mobile_zoom_and_motion_preference(page):
    page.set_viewport_size({"width":320,"height":740})
    page.emulate_media(reduced_motion="no-preference")
    page.get_by_role("button", name="Atlas", exact=True).click()
    atlas = page.locator(".atlas")
    motion = atlas.get_by_role("button", name="Atlas motion")
    motion.click()
    atlas.get_by_role("button", name="City", exact=True).click()
    page.emulate_media(reduced_motion="reduce")
    expect(motion).to_have_attribute("aria-pressed", "false")
    expect(atlas.locator(".at-readout")).to_contain_text("15 km")
    expect(atlas.locator(".at-wave")).to_be_hidden()
    assert atlas.evaluate("d=>d.scrollWidth<=d.clientWidth")
    slider = atlas.locator(".at-slider")
    assert slider.bounding_box()["width"] >= 80
    for width in [360, 390, 768, 900, 1280]:
        page.set_viewport_size({"width":width,"height":810})
        expect(slider).to_be_visible()
        assert atlas.evaluate("d=>d.scrollWidth<=d.clientWidth")
        expect(atlas.locator(".at-readout")).to_contain_text("15 km")


def test_atlas_immediate_pan(page):
    # Give input in the same task as opening, before resize and first paint.
    page.evaluate("""() => {
        document.querySelector('.atlas-launch').click();
        const map=document.querySelector('.at-canvas');
        map.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));
        document.querySelector('[aria-label="Rotate globe"]').click();
    }""")
    modal=page.get_by_role("dialog", name="Earth Atlas")
    pause=modal.get_by_role("button",name="Pause rotation",exact=True)
    expect(pause).to_be_visible()
    coords=modal.locator(".at-readout")
    expect(coords).not_to_contain_text("NaN")
    expect(coords).not_to_have_text(coords.inner_text())
    pause.click()
    expect(modal.get_by_role("button",name="Rotate globe",exact=True)).to_be_visible()


def test_atlas_terrain_and_source(page):
    page.get_by_role("button", name="Atlas", exact=True).click()
    modal = page.get_by_role("dialog", name="Earth Atlas")
    button = lambda name: modal.get_by_role("button", name=name, exact=True)
    expect(modal.locator(".at-entry")).to_have_count(8)
    expect(modal.locator(".at-location h3")).to_have_text("Tehran")
    canvas = modal.locator("canvas")
    canvas.press("ArrowRight")
    expect(modal.locator(".at-readout")).not_to_contain_text("19.0°E")
    button("Rotate globe").click()
    button("Pause rotation").click()
    button("Region").click()
    expect(modal.locator(".at-key")).to_contain_text("Terrain")
    button("City").click()
    expect(modal.locator(".at-readout")).to_contain_text("15 km")
    button("Zoom in").click()
    expect(modal.locator(".at-readout")).to_contain_text("10.7 km")
    button("Previous place").click()
    expect(modal.locator(".at-location h3")).to_have_text("Nancy")
    expect(modal.locator("iframe")).to_have_count(0)
    page.route("https://www.openstreetmap.org/**", lambda route: route.fulfill(status=200, body="map"))
    button("Streets").click()
    assert "bbox=6." in modal.locator("iframe").get_attribute("src")
    expect(modal.locator(".at-key")).to_contain_text("OpenStreetMap")
    expect(modal.locator(".at-canvas")).to_have_attribute("data-paused", "true")
    expect(button("Streets")).to_have_attribute("aria-pressed", "true")
    button("Globe").click()
    expect(modal.locator("iframe")).to_have_count(0)
    expect(modal.locator(".at-canvas")).to_have_attribute("data-paused", "false")
    button("View source").click()
    expect(page.locator(".pr-detail h3")).to_have_text("Nancy")
    page.keyboard.press("Escape")
    expect(modal.get_by_role("button", name="View source")).to_be_focused()
    expect(modal.locator(".at-location h3")).to_have_text("Nancy")
    page.keyboard.press("Escape")
    expect(page.locator(".atlas-launch")).to_be_focused()


def test_atlas_coverage_and_cities(page):
    page.get_by_role("button", name="Atlas", exact=True).click()
    modal = page.locator(".atlas")
    button = lambda name: modal.get_by_role("button", name=name, exact=True)
    button("Reports").click()
    expect(modal.locator(".at-sub")).to_contain_text("55,410 mapped · 7,156")
    expect(modal.locator(".at-entry")).to_have_count(5)
    expect(button("City")).to_have_count(0)
    modal.locator(".at-entry").filter(has_text="Canada").click()
    button("Browse cities").click()
    expect(modal.get_by_label("Limit cities by country")).to_have_value("CA")
    search = modal.get_by_label("Search atlas")
    search.fill("montreal")
    expect(modal.locator(".at-location h3")).to_have_text("Montréal")
    expect(modal.locator(".at-copy")).to_contain_text("no sighting data")
    button("Clear").click()
    expect(modal.locator(".at-results")).to_contain_text("34,313")
    search.fill("noida")
    expect(modal.locator(".at-location h3")).to_have_text("Noida")
    button("City").click()
    expect(modal.locator(".at-key")).to_contain_text("Distance diagram")
    search.fill("xyz_nonexistent")
    expect(modal.locator(".at-location h3")).to_have_text("No matches")
    expect(button("City")).to_be_disabled()
    button("Reports").click()
    modal.locator(".at-entry").filter(has_text="Canada").click()
    button("Filter dashboard").click()
    expect(page.locator(".civil-filters select").first).to_have_value("Canada")


def test_atlas_local_mobile(page):
    rows = ("datetime,city,state,country,shape,duration (seconds),latitude,longitude \n"
            "1/1/2004 22:12,Alpha,tx,us,light,4,31,-97\n"
            "1/2/2004 20:30,ALPHA,TX,US,light,5,31.04,-97.04\n"
            "1/3/2004 18:00,Beta,ca,us,light,6,91,-122\n"
            "1/4/2004 18:00,Gamma,bc,ca,light,7,,\n")
    page.locator('input[type=file]').set_input_files(
        {"name": "local.csv", "mimeType": "text/csv", "buffer": rows.encode()})
    expect(page.locator(".kpi strong").first).to_have_text("4")
    page.set_viewport_size({"width": 320, "height": 740})
    page.get_by_role("button", name="Atlas", exact=True).click()
    modal = page.locator(".atlas")
    requests = []
    page.on("request", lambda req: requests.append(req.url) if req.url.startswith("https:") else None)
    modal.get_by_role("button", name="My cities").click()
    expect(modal.locator(".at-sub")).to_contain_text("2 of 4")
    expect(modal.locator(".at-entry")).to_have_count(1)
    expect(modal.locator(".at-readout")).to_contain_text("31.0°N")
    modal.get_by_role("button", name="Zoom to city").click()
    expect(modal.locator(".at-key")).to_contain_text("nearby city groups")
    expect(modal.locator("iframe,.at-tools a")).to_have_count(0)
    expect(modal.get_by_role("button", name="Streets")).to_have_count(0)
    assert modal.evaluate("e=>e.scrollWidth<=e.clientWidth")
    assert not requests
    page.keyboard.press("Escape")
    page.get_by_role("button", name="Forget CSV").click()
    page.get_by_role("button", name="Atlas", exact=True).click()
    expect(modal.get_by_role("button", name="My cities")).to_have_count(0)


def test_atlas_sample(page):
    # Force one asynchronous yield before the first row, then cancel the refresh.
    page.evaluate("""() => {
        const country=document.querySelector('.filters select')
        const [nu,sample]=document.querySelectorAll('.origin-tabs button')
        let t=0
        performance.now=()=>t+=20
        try{
            country.value='India'
            country.dispatchEvent(new Event('change'))
            nu.click()
            sample.click()
        }finally{delete performance.now}
    }""")
    expect(page.locator('.kpi strong').first).to_have_text('12,576')
    page.get_by_role('button', name='Archive', exact=True).click()
    expect(page.locator('.archive-records .status')).to_contain_text('12,576 matching records')
    page.get_by_role('button', name='Overview', exact=True).click()
    expect(page.locator(".kpi").first).to_contain_text("12,576")
    page.get_by_role("button", name="Atlas", exact=True).click()
    modal = page.locator(".atlas")
    modal.get_by_role("button", name="Reports", exact=True).click()
    expect(modal.locator(".at-location h3")).to_have_text("India")
    expect(modal.locator(".at-sub")).to_contain_text("12,576 mapped · 0")
    expect(modal.locator(".at-entry")).to_have_count(1)
    page.keyboard.press("Escape")
    expect(page.locator(".filters select").first).to_have_value("India")



def test_atlas_motion_and_fallback(page):
    page.route("**/assets/atlas/*", lambda route: route.abort())
    page.get_by_role("button", name="Motion: Off").click()
    page.get_by_role("button", name="Atlas", exact=True).click()
    modal = page.locator(".atlas")
    button = lambda name: modal.get_by_role("button", name=name, exact=True)
    canvas = modal.locator(".at-canvas")
    expect(modal.locator(".at-readout")).to_contain_text("19.0°E")
    box = canvas.bounding_box()
    x, y = box["x"] + box["width"]/2, box["y"] + box["height"]/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 80, y, steps=4)
    page.mouse.up()
    expect(modal.locator(".at-readout")).not_to_contain_text("19.0°E")
    page.mouse.wheel(0, -200)
    expect(modal.locator(".at-readout")).to_contain_text("1.5×")
    button("City").click()
    expect(modal.locator(".at-readout")).to_contain_text("15 km")
    expect(modal.locator(".at-key")).to_contain_text("Distance diagram")
    button("World cities").click()
    expect(modal.locator(".at-location h3")).to_have_text("Index unavailable")
    button("Reports").click()
    expect(modal.locator(".at-entry")).to_have_count(5)
    page.keyboard.press("Escape")
    expect(page.locator(".kpi strong").first).to_have_text("62,566")



def test_atlas_pending_local_totals(page):
    practice.submit(page)
    expect(page.locator('.kpi strong').first).to_have_text('100,000', timeout=20000)
    # Hold one yield in the local calculation while opening Reports in Atlas.
    page.evaluate("""() => {
      const later=window.setTimeout
      let clock=performance.now()
      performance.now=()=>clock+=20
      window.setTimeout=(fn,ms,...args)=>{
        if(ms!==0)return later(fn,ms,...args)
        window.setTimeout=later
        window.finishFilter=fn
      }
      const country=document.querySelector('.filters select')
      country.value='India'
      country.dispatchEvent(new Event('change'))
      delete performance.now
    }""")
    page.get_by_role("button", name="Atlas", exact=True).click()
    atlas = page.locator(".atlas")
    atlas.get_by_role("button", name="Reports", exact=True).click()
    expect(atlas.locator(".at-location")).to_contain_text("Loading reports")
    expect(atlas.locator(".at-search")).to_be_disabled()
    page.evaluate('window.finishFilter()')
    expect(atlas.locator(".at-sub")).to_contain_text("12,576 mapped", timeout=20000)
    expect(atlas.locator(".at-entry")).to_have_count(1)
    expect(atlas.locator(".at-search")).to_be_enabled()


def test_city_identity_navigation_and_focus(page):
    page.get_by_role("button", name="Atlas", exact=True).click()
    atlas = page.locator(".atlas")
    button = lambda name: atlas.get_by_role("button", name=name, exact=True)
    button("World cities").click()
    expect(atlas.locator(".at-results")).to_contain_text("34,313")
    atlas.locator(".at-pager button").last.click()
    expect(atlas.locator(".at-entry").first).to_be_focused()
    search = atlas.locator(".at-search")
    search.fill("Sakai")
    ids = atlas.locator(".at-id").all_text_contents()[:4]
    assert len(set(ids)) == 4
    search.fill("Sakai Fukui")
    expect(atlas.locator(".at-subtitle")).to_contain_text("Fukui")
    expect(atlas.locator(".at-precision")).to_contain_text("#11611626")
    button("Case places").click()
    search.fill("Detroit")
    button("City").click()
    button("Zoom in").click()
    expect(atlas.locator(".at-readout")).to_contain_text("10.7 km")
    button("View source").click()
    expect(page.locator(".pr-detail h3")).to_have_text("Detroit")
    page.get_by_role("button", name="Back to Atlas", exact=False).click()
    expect(search).to_have_value("Detroit")
    expect(atlas.locator(".at-readout")).to_contain_text("10.7 km")
    expect(button("View source")).to_be_focused()


def test_location_sanity_and_archive(page):
    rows = ("datetime,city,state,country,shape,duration (seconds),latitude,longitude\n"
            "1/1/2004 10:00,Noida,UP,in,light,10,28.58,77.32\n"
            "1/1/2004 21:00,Seattle,WA,us,triangle,70,0,0\n"
            "1/1/2004 14:00,Seattle,WA,us,light,25,48.86,2.35\n"
            "1/1/2004 15:00,Testville,,fr,light,10,0,11\n")
    page.locator('input[type=file]').set_input_files(
        {"name":"coords.csv","mimeType":"text/csv","buffer":rows.encode()})
    expect(page.locator(".kpi strong").first).to_have_text("4")
    page.get_by_role("button",name="Atlas",exact=True).click()
    atlas = page.locator(".atlas")
    atlas.get_by_role("button", name="Reports", exact=True).click()
    expect(atlas.locator(".at-sub")).to_contain_text("3 mapped · 1")
    atlas.get_by_role("button", name="My cities").click()
    expect(atlas.locator(".at-sub")).to_contain_text("2 of 4 rows plotted · 1 unverified · 2 omitted")
    expect(atlas.locator(".at-list")).not_to_contain_text("Seattle")
    expect(atlas.locator(".at-list")).to_contain_text("Noida")
    page.keyboard.press("Escape")
    page.get_by_role("button", name="Archive",exact=True).click()
    expect(page.locator("tbody tr")).to_have_count(4)
    expect(page.locator("tbody")).to_contain_text("Zero pair")
    expect(page.locator("tbody")).to_contain_text("Location conflict")
    expect(page.locator(".table-wrap")).to_have_attribute("tabindex","0")


def test_geo_identity_and_regions(page):
    data = ("datetime,city,state,country,shape,duration (seconds),latitude,longitude\n"
            "1/1/2004 10:00,Sakai,,jp,light,10,34.5822,135.4665\n"
            "1/2/2004 19:00,Sakai,,jp,light,5,35.7057,139.5438\n"
            "1/3/2004 21:00,Springfield,IL,us,light,60,42.1015,-72.5898\n"
            "1/4/2004 18:00,Springfield,Illinois,us,light,60,39.8017,-89.6437\n"
            "1/4/2004 13:00,Testville,,us,light,5,29,-90\n"
            "1/4/2004 09:00,Testville,,us,light,5,40,-90\n")
    page.locator("input[type=file]").set_input_files(
        {"name":"geography.csv","mimeType":"text/csv","buffer":data.encode()})
    expect(page.locator(".kpi strong").first).to_have_text("6")
    page.get_by_role("button", name="Archive", exact=True).click()
    expect(page.locator("tbody tr")).to_have_count(6)
    expect(page.locator("tbody")).to_contain_text("State or region conflict")
    expect(page.locator("tbody")).to_contain_text("#4250542")
    page.get_by_role("button", name="Atlas", exact=True).click()
    page.get_by_role("button", name="My cities").click()
    expect(page.locator(".at-sub")).to_contain_text("5 of 6 rows plotted · 2 unverified · 1 omitted")
    expect(page.locator(".at-entry")).to_have_count(5)
    page.locator(".at-search").fill("Sakai")
    expect(page.locator(".at-entry")).to_have_count(2)
    for area, coord in [("Osaka","135.47°"),("Tokyo","139.54°")]:
        page.locator(".at-entry").filter(has_text=area).click()
        expect(page.locator(".at-precision")).to_contain_text(coord)


def test_lab_retains_investigation(page):
    page.locator(".civil-filters select").first.select_option("Canada")
    page.locator(".civil-filters select").nth(1).select_option("Other hours")
    page.locator(".civil-filters select").last.select_option("2007–2013")
    before = page.locator(".kpi strong").all_text_contents()
    page.locator(".signal-link").click()
    expect(page.locator("#ratio")).to_have_text("6.87×")
    expect(page.locator(".lab-scope")).to_contain_text("319")
    page.locator("#home").click()
    expect(page.locator("#app")).to_be_visible()
    expect(page.locator(".kpi strong")).to_have_text(before)
    expect(page.locator(".civil-filters select").first).to_have_value("Canada")
    expect(page.locator(".signal-link")).to_be_focused()
    page.go_forward()
    expect(page.locator("#ratio")).to_be_visible()
    page.go_back()
    expect(page.locator("#app")).to_be_visible()
    expect(page.locator(".kpi strong")).to_have_text(before)


def test_lab_retains_local_archive(page):
    rows = "datetime,city,state,country,shape,duration (seconds)\n" + "".join(
        f"1/1/2007 10:00,Field{i},tx,us,disc,5\n" for i in range(44))
    page.locator("input[type=file]").set_input_files(
        {"name":"local.csv","mimeType":"text/csv","buffer":rows.encode()})
    expect(page.locator(".kpi strong").first).to_have_text("44")
    page.get_by_role("button",name="Archive",exact=True).click()
    page.get_by_role("button",name="Next →").click()
    expect(page.locator("#app tbody tr")).to_have_count(4)
    page.locator(".signal-link").click()
    expect(page.locator("#ratio")).to_have_text("6.87×")
    expect(page.locator(".lab")).not_to_contain_text("Field40")
    page.locator("#home").click()
    expect(page.locator("#app")).to_be_visible()
    expect(page.locator("#app tbody tr")).to_have_count(4)
    expect(page.locator("#app tbody")).to_contain_text("Field40")
    page.get_by_role("button",name="Forget CSV").click()
    expect(page.locator(".kpi strong").first).to_have_text("62,566")
    expect(page.locator("body")).not_to_contain_text("Field40")


def test_worker_and_fallback(page):
    launched = []
    page.on("worker",lambda worker: launched.append(worker.url))
    practice.submit(page)
    expect(page.locator(".kpi strong").first).to_have_text("100,000", timeout=18000)
    assert launched
    page.add_init_script("window.Worker = undefined")
    page.reload()
    practice.submit(page)
    expect(page.locator(".kpi strong").first).to_have_text("100,000", timeout=18000)


def test_mobile_metrics_and_standalone_lab(page):
    for width,height in [(320,740),(360,780),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        for i in range(2):
            expect(page.locator(".kpi strong").nth(i)).to_be_in_viewport(ratio=1)
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
    page.goto(page.url + "Signal-Lab.html")
    expect(page.locator("#ratio")).to_have_text("6.87×")
    page.locator("#home").click()
    expect(page.locator(".kpi strong").first).to_have_text("62,566")


if __name__ == "__main__":
    for check in (test_atlas_render_quality, test_atlas_worker_unavailable, test_atlas_mobile_shortcuts,
                  test_atlas_zoom_continuity, test_atlas_flight_and_interruption,
                  test_atlas_mobile_zoom_and_motion_preference, test_geo_identity_and_regions, test_lab_retains_investigation, test_lab_retains_local_archive,
                  test_worker_and_fallback, test_mobile_metrics_and_standalone_lab, test_atlas_pending_local_totals, test_city_identity_navigation_and_focus,
                  test_location_sanity_and_archive, test_atlas_motion_and_fallback, test_atlas_immediate_pan, test_atlas_terrain_and_source,
                  test_atlas_coverage_and_cities, test_atlas_local_mobile,
                  test_findings, test_compact_overview, test_public_rollups, test_private_import, test_archive_trails):
        with dashboard(sample=False, fixture=check in (test_worker_and_fallback, test_compact_overview, test_public_rollups, test_atlas_pending_local_totals)) as page:
            check(page)
        print(f"PASS {check.__name__}")
    for check in (
        test_atlas_sample,
        test_source_context,
        test_csv_validation,
        test_reading_room,
        test_pursue_places_and_isolation,
        test_pursue_media_and_search,
        test_shape_filters_and_archive_position,
        test_globe_marker_click_and_drag,
        test_monthly_chart_evidence_baseline_and_score_bands,
        test_mobile_navigation_to_signal_lab,
        test_signal_lab_missing_snapshot,
        test_night_scene_and_motion,
        test_earth_comparison_and_timeline,
        test_earth_archive_and_shape_filters,
        test_earth_geography_and_zoom,
        test_earth_without_map_assets,
    ):
        with dashboard() as page:
            check(page)
        print(f"PASS {check.__name__}")
