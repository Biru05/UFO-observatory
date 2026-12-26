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


if __name__ == '__main__':
    for check in (investigate,recovery):
        with dashboard(False) as page:
            page.set_default_timeout(6000)
            check(page)
        print('PASS',check.__name__)
