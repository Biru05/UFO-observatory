"""Offline aggregate reconciliation and historical replay browser coverage."""
import base64
import hashlib
import json
from pathlib import Path
from test_observatory import dashboard, expect

ROOT = Path(__file__).resolve().parents[1]


def history_data():
    raw = (ROOT/'data/time-machine.json').read_bytes()
    file = json.loads(raw)
    pin = base64.b64encode(hashlib.sha256(raw).digest()).decode()
    assert 'sha256-'+pin in (ROOT/'src/time-machine.js').read_text()
    radar = json.loads((ROOT/'data/persistence.json').read_text())
    assert file['source'] == radar['sha256']
    cohort = radar['bands']['all']
    rows = file['states']
    assert set(rows) == set(cohort) - {'US'}
    for state,row in rows.items():
        assert len(row['observed']) == 168 and len(row['posted']) == 173
        assert sum(row['observed']) == sum(row['posted'])
        for month in range(12):
            assert row['observed'][month::12] == cohort[state][month][0]
        for key in ('observed','posted'):
            for i,n in enumerate(row[key]):
                assert 0 <= row[key+'Recent'][i] + row[key+'Long'][i] <= n
                if i < 168:
                    assert 0 <= row['sameMonth'][i] <= n
            for year,n in enumerate(row['sameYear']):
                lo = 12*year
                assert sum(row['sameMonth'][lo:lo+12]) <= n <= sum(row[key][lo:lo+12])
        for suffix in ('Recent','Long'):
            assert sum(row['observed'+suffix]) == sum(row['posted'+suffix])
        for i in range(168):
            assert sum(row['observed'][:i+1]) >= sum(row['posted'][:i+1])
    for key,expected in {'observed':50835,'posted':50835,'sameMonth':19325,
                         'sameYear':43297,'postedLong':3176,'postedRecent':32222}.items():
        assert sum(sum(r[key]) for r in rows.values()) == expected
    assert sum(sum(r['posted'][168:]) for r in rows.values()) == 542
    print('PASS historical cohort, Radar months, lag distributions and posting coverage')


def timeline(p):
    p.locator('.tm-launch').click()
    expect(p.locator('#tm-headline')).to_contain_text('3,677')
    expect(p.locator('#tm-bars button')).to_have_count(15)
    p.locator('[data-jump=dec]').click()
    expect(p.locator('#tm-headline')).to_contain_text('1,169')
    expect(p.locator('#tm-metrics strong')).to_have_text(['1,104','65'])
    p.locator('#tm-age summary').click()
    expect(p.locator('#tm-delays strong')).to_have_text(['204','869','96'])
    p.locator('[data-clock=observed]').click()
    expect(p.locator('#tm-headline')).to_contain_text('206')
    p.locator('[data-jump=il]').click()
    expect(p.locator('#tm-headline')).to_contain_text('78')
    p.locator('#tm-archive').click()
    expect(p.locator('.trail-list button')).to_have_count(10)
    p.locator('.pr-close').click()
    expect(p.locator('#tm-archive')).to_be_focused()
    expect(p.locator('#tm-date')).to_have_text('Oct 2004')
    p.locator('#tm-orbit').click()
    expect(p.locator('#tm-orbit')).to_have_text('Stop')
    p.locator('#tm-home').click()
    expect(p.locator('#tm-orbit')).to_have_text('Orbit')
    p.locator('#tm-bars [aria-pressed=true]').press('ArrowRight')
    expect(p.locator('#tm-date')).to_have_text('Nov 2004')
    p.locator('#tm-speed').select_option('700')
    p.locator('#tm-play').click()
    expect(p.locator('#tm-date')).not_to_have_text('Nov 2004')
    p.locator('#tm-play').click()
    expect(p.locator('#tm-play')).to_have_text('Play')
    p.locator('[data-jump=tail]').click()
    expect(p.locator('#tm-headline')).to_contain_text('542')
    expect(p.locator('#tm-next')).to_be_disabled()
    p.locator('#tm-step').select_option('month')
    p.locator('#tm-month').select_option('4')
    expect(p.locator('#tm-date')).to_have_text('May 2014')
    expect(p.locator('#tm-next')).to_be_disabled()
    p.locator('[data-clock=observed]').click()
    expect(p.locator('#tm-date')).to_have_text('May 2013')
    p.locator('#home').click()
    expect(p.locator('.tm-launch')).to_be_focused()


def chronology(p):
    root = p.url
    p.goto(root+'#time-machine?clock=posted&year=2009&month=12&state=US')
    expect(p.locator('#tm-headline')).to_contain_text('1,169')
    p.locator('#tm-place').select_option('WA')
    p.reload()
    expect(p.locator('#tm-place')).to_have_value('WA')
    expect(p.locator('#tm-date')).to_have_text('Dec 2009')
    p.locator('#tm-table-title').click()
    expect(p.locator('#tm-rows button')).to_have_count(50)
    p.locator('#tm-rows button').first.click()
    expect(p.locator('#tm-place')).to_have_value('AL')
    for w in (320,390,600,844,1024,1280):
        p.set_viewport_size({'width':w,'height':844})
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
    p.locator('[data-clock=released]').click()
    expect(p.locator('#tm-stage')).to_be_hidden()
    expect(p.locator('#tm-files')).to_have_text('158')
    p.locator('#tm-bars button').last.click()
    expect(p.locator('#tm-headline')).to_contain_text('602')
    expect(p.locator('#tm-release-date')).to_have_text('11 Dec 2026')
    p.reload()
    expect(p.locator('#tm-files')).to_have_text('81')
    p.locator('#tm-play').click()
    p.locator('#radar-tab').click()
    expect(p.locator('#rad-ratio')).to_have_text('1.39×')
    p.locator('#tm-tab').click()
    expect(p.locator('#tm-play')).to_have_text('Play')
    assert '#time-machine?' in p.url
    p.goto(root+'Signal-Lab.html#time-machine?clock=invalid&state=XX&year=2060&month=25')
    expect(p.locator('#tm-place')).to_have_value('US')
    expect(p.locator('#tm-date')).to_have_text('2009')
    expect(p.locator('#tm-archive')).to_be_hidden()


def historical_recovery(p):
    endpoint = '**/data/time-machine.json'
    p.route(endpoint, lambda route:route.fulfill(json={'version':1}))
    p.route('**/assets/regions.png',lambda route:route.abort())
    p.goto(p.url+'Signal-Lab.html#time-machine')
    expect(p.locator('#tm-status')).to_contain_text('could not be verified')
    p.unroute(endpoint)
    p.get_by_text('Retry timeline',exact=True).click()
    expect(p.locator('#tm-map-note')).to_contain_text('Map unavailable')
    p.locator('#tm-next').click()
    expect(p.locator('#tm-headline')).to_contain_text('3,547')


def run_history_checks():
    history_data()
    for check in (timeline, chronology, historical_recovery):
        with dashboard(False) as p:
            p.set_default_timeout(7000)
            check(p)
        print('PASS',check.__name__)


if __name__ == '__main__':
    run_history_checks()
