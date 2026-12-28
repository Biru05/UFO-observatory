"""Browser coverage for standalone and embedded Pattern radar."""
from pathlib import Path
import json
from test_observatory import dashboard, expect


def investigate(p):
    p.locator('.civil-filters select').first.select_option('Canada')
    p.locator('.radar-link').click()
    expect(p.locator('#rad-ratio')).to_have_text('1.39×')
    expect(p.locator('#rad-counts')).to_contain_text('6,014 reports')
    expect(p.locator('#rad-map button')).to_have_count(50)
    expect(p.locator('#rad-bars button')).to_have_count(12)
    expect(p.locator('#rad-grid-count')).to_contain_text('14 of 50')
    expect(p.locator('#rad-impact')).to_contain_text('July to August')
    for w in (320,390,768,1024,1280,1440):
        p.set_viewport_size({'width':w,'height':844})
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
    p.locator('#rad-time').select_option('other')
    expect(p.locator('#rad-ratio')).to_have_text('1.03×')
    expect(p.locator('#rad-flag')).to_have_text('No flag')
    p.locator('#rad-skip').check()
    expect(p.locator('#rad-ratio')).to_have_text('1.00×')
    p.locator('#rad-time').select_option('evening')
    expect(p.locator('#rad-counts')).to_contain_text('2,967')
    p.locator('#rad-reset').click()
    p.locator('#rad-map').get_by_text('WA',exact=True).click()
    p.locator('#rad-model').select_option('2')
    expect(p.locator('#rad-counts')).to_contain_text('517 reports')
    p.locator('#rad-details').click()
    expect(p.locator('#rad-inspector')).to_contain_text('Fisher')
    p.keyboard.press('Escape')
    expect(p.locator('#rad-details')).to_be_focused()
    p.locator('#rad-bars button[aria-pressed=true]').press('ArrowRight')
    expect(p.locator('#rad-area')).to_contain_text('August')
    p.locator('[data-example=FL]').click()
    expect(p.locator('#rad-area')).to_have_text('Florida · December')
    p.locator('#rad-discover button').first.click()
    p.locator('#rad-place').select_option('US')
    expect(p.locator('#rad-model')).to_have_value('1')
    p.locator('#home').click()
    expect(p.locator('.civil-filters select').first).to_have_value('Canada')
    p.go_forward()
    expect(p.locator('#rad-ready')).to_be_visible()
    p.get_by_text('Night shift',exact=True).click()
    expect(p.locator('#ratio')).to_have_text('6.87×')


def recovery(p):
    original = p.url
    url = '**/data/patterns.json'
    data = json.loads((Path(__file__).resolve().parents[1]/'data/patterns.json').read_text())
    data['data']['all0']['series']['WA'][6][0] += 1
    p.route(url, lambda r:r.fulfill(json=data))
    p.goto(original+'Signal-Lab.html#pattern-radar')
    expect(p.locator('#rad-load')).to_contain_text('could not be verified')
    p.unroute(url)
    p.get_by_text('Retry radar').click()
    expect(p.locator('#rad-ratio')).to_have_text('1.39×')
    p.goto(original+'#pattern-radar')
    expect(p.locator('#rad-ready')).to_be_visible()


def persistence(p):
    base = p.url
    p.locator('.radar-link').click()
    expect(p.locator('#rad-ready')).to_be_visible()
    assert p.locator('#rad-model').evaluate('e=>e.options[1].disabled')
    p.locator('[data-example=IL]').click()
    expect(p.locator('#rad-summary')).to_have_text('6 of 14 years above expected · 67 of 249 on 31 Oct 2004')
    expect(p.locator('#rad-peak-share')).to_contain_text('26.9%')
    expect(p.locator('#rad-halves')).to_contain_text('2.18×')
    expect(p.locator('#rad-halves')).to_contain_text('0.93×')
    p.locator('#rad-omit').click()
    expect(p.locator('#rad-sensitivity')).to_contain_text('1.09×')
    expect(p.locator('#rad-sensitivity')).to_contain_text('182 reports / 167.1 expected')
    expect(p.locator('#rad-ratio')).to_have_text('1.44×')
    expect(p.locator('#rad-year-data tr')).to_have_count(14)
    expect(p.locator('#rad-months tr')).to_have_count(12)
    shared = p.url
    assert 'state=IL&month=10&model=calendar&time=all&july4=keep&compare=peak' in shared
    p.locator('#home').click()
    expect(p.locator('.radar-link')).to_be_focused()
    expect(p.locator('.radar-link')).to_be_in_viewport()
    p.go_forward()
    expect(p.locator('#rad-sensitivity')).to_be_visible()
    p.reload()
    expect(p.locator('#rad-sensitivity')).to_contain_text('1.09×')
    p.locator('#rad-omit').click()
    expect(p.locator('#rad-sensitivity')).to_be_hidden()
    assert 'compare=peak' not in p.url
    p.locator('[data-example=WA]').click()
    p.locator('#rad-time').select_option('other')
    p.locator('#rad-skip').check()
    p.reload()
    expect(p.locator('#rad-repeat')).to_have_text('11 of 14 years above expected')
    expect(p.locator('#rad-ratio')).to_have_text('1.45×')
    expect(p.locator('#rad-model')).to_have_value('2')
    expect(p.locator('#rad-time')).to_have_value('other')
    expect(p.locator('#rad-skip')).to_be_checked()
    p.locator('#rad-omit').click()
    expect(p.locator('#rad-sensitivity')).to_contain_text('both groups')
    p.get_by_text('Night shift',exact=True).click()
    p.locator('#radar-tab').click()
    expect(p.locator('#rad-area')).to_have_text('Washington · July')
    assert '#pattern-radar' in p.url
    p.locator('[data-example=FL]').click()
    expect(p.locator('#rad-halves')).to_contain_text('1.93×')
    for w in (320,360,370,375,390,430,768,981,1280):
        p.set_viewport_size({'width':w,'height':844})
        p.evaluate("document.querySelectorAll('.rad-data').forEach(d=>d.open=true)")
        assert p.evaluate("document.body.scrollWidth<=innerWidth")
        for selector in ('#rad-bars button','#rad-map button'):
            assert p.locator(selector).first.bounding_box()['width']>=24
        for item in p.locator('.rad-context').all():
            expect(item).to_contain_text('Florida · December · Other 49 states')
    p.goto(base+'Signal-Lab.html#pattern-radar?state=bogus&month=19&model=peers&time=private&file=name')
    expect(p.locator('#rad-area')).to_have_text('All 50 states · July')
    expect(p.locator('#rad-model')).to_have_value('1')
    assert 'private' not in p.url and 'file=' not in p.url


def probabilities(p):
    root=Path(__file__).resolve().parents[1]
    data=json.loads((root/'data/patterns.json').read_text())
    data['data']['all0']['series']['US'][6][1]=[1,1]
    p.route('**/data/patterns.json',lambda r:r.fulfill(json=data))
    p.goto(p.url+'#pattern-radar')
    expect(p.locator('#rad-load')).to_contain_text('could not be verified')
    p.unroute('**/data/patterns.json')
    band=json.loads((root/'data/persistence.json').read_text())
    band['bands']['all']['IL'][9][1][1]=68
    p.route('**/data/persistence.json',lambda r:r.fulfill(json=band))
    p.get_by_text('Retry radar').click()
    expect(p.get_by_text('Retry radar')).to_be_visible()
    p.unroute('**/data/persistence.json')
    p.get_by_text('Retry radar').click()
    expect(p.locator('#rad-ratio')).to_have_text('1.39×')


def catalogue(p):
    p.get_by_role('button',name='Archive',exact=True).click()
    p.locator('.pr-banner').click()
    field=p.locator('.trail-controls input')
    field.fill('1948')
    expect(p.locator('.trail-list button')).to_have_count(5)
    expect(p.locator('.trail-ref')).to_have_text('DEFE 24/1948/1')
    expect(p.locator('.trail-detail')).to_contain_text('1980')
    expect(p.locator('.trail-list strong')).to_have_text(['Catalogue number','Year or collection span'])
    field.fill('0706')
    expect(p.locator('.trail-list button')).to_have_count(1)
    expect(p.locator('.trail-ref')).to_have_text('MS 0706')
    p.get_by_label('Archive source').select_option('uk')
    expect(p.locator('.trail-grid')).to_be_hidden()


if __name__ == '__main__':
    from test_presentation import run_presentation_checks
    run_presentation_checks()

    for check in (persistence,probabilities,catalogue,investigate,recovery):
        with dashboard(False) as page:
            page.set_default_timeout(6000)
            check(page)
        print('PASS',check.__name__)

    # The Signal Lab suite also covers transitions between Radar and Time Machine.
    from test_time_machine import run_history_checks
    run_history_checks()

    from test_constellation import run_constellation_checks
    run_constellation_checks()

    from test_counterfactual import run_counterfactual_checks
    run_counterfactual_checks()
