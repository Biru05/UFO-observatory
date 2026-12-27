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
    assert file['version'] == 2
    assert file['density']['US'][119] == [1, 1169]
    assert sum(days for days, peak in file['density']['US']) == 288
    assert sum(sum(row['shortFollowup']) for row in rows.values()) == 4767
    for code, row in rows.items():
        for n, (days, peak) in zip(row['posted'], file['density'][code], strict=True):
            assert (n == days == peak == 0) or (days + peak - 1 <= n <= days * peak)
        for month, n in enumerate(row['observed']):
            assert (row['observedRecent'][month] <= row['within60'][month] <=
                    row['within90'][month] <= row['within120'][month] <= n)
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



def phase115(p):
    p.locator('.tm-launch').click()
    expect(p.locator('#tm-headline')).to_contain_text('3,677')
    p.wait_for_function("document.querySelector('#tm-earth').width>300")
    # Stationary pointer while the year advances.
    coords = p.evaluate("""()=>{
      const {x,y,width:w,height:h}=document.querySelector('#tm-earth').getBoundingClientRect()
      const camera={lon:-99,lat:39,radius:Math.min(w*1.02,h*1.56)}
      const point=ObservatoryEarth.project(camera,-119.5,37,w,h)
      return [x+point.x,y+point.y]
    }""")
    p.mouse.move(*coords)
    expect(p.locator('#tm-hover')).to_contain_text('California · 562')
    p.locator('#tm-next').evaluate('b=>b.click()')
    expect(p.locator('#tm-hover')).to_contain_text('California · 516')
    p.locator('#tm-fit').click()
    p.locator('#tm-place').select_option('AK')
    expect(p.locator('#tm-geo')).to_contain_text('Alaska')
    p.locator('[data-jump=dec]').click()
    expect(p.locator('#tm-days')).to_have_text('1 posting day')
    expect(p.locator('#tm-share-day')).to_contain_text('100%')
    p.locator('#tm-year').select_option('2014')
    expect(p.locator('#tm-notice')).to_contain_text('Showing May 2014')
    p.locator('[data-jump=il]').click()
    for selector in ['[data-clock=released]', '#radar-tab', '#tm-tab', '[data-clock=observed]']:
        p.locator(selector).click()
    expect(p.locator('#tm-date')).to_have_text('Oct 2004')
    expect(p.locator('#tm-place')).to_have_value('IL')
    p.locator('#tm-reset').click()
    p.locator('#tm-year').select_option('2013')
    expect(p.locator('#tm-warning')).to_contain_text('4,767 of 6,056')
    p.locator('#tm-age summary').click()
    for days, numbers in [('30', '4,964 reports / 2012 · 4,783'), ('60', '5,691 reports / 2012 · 5,930'),
                          ('90', '5,854 reports / 2012 · 6,022'), ('120', '5,897 reports / 2012 · 6,069')]:
        p.locator('#tm-window').select_option(days)
        expect(p.locator('#tm-comparison')).to_contain_text(numbers)
    p.locator('.lab nav button').first.click()
    expect(p.locator('#ns-count')).to_have_text('14 of 14 years')
    p.locator('#evening').check()
    p.locator('#round').check()
    expect(p.locator('#ns-count')).to_have_text('11 of 14 years')
    expect(p.locator('#ratio')).to_have_text('1.95×')


def delayed_tabs(p):
    base = p.url
    for resource, slug, tab, ready in [
        ('time-machine', '#time-machine?clock=posted&state=CA&year=2010&month=11', '#tm-tab', '#tm-ready'),
        ('patterns', '#pattern-radar?state=IL&month=10', '#radar-tab', '#rad-ready')
    ]:
        routes = []
        endpoint = '**/data/'+resource+'.json'
        p.route(endpoint, lambda route: routes.append(route))
        with p.expect_request(endpoint):
            p.goto(base+'?test='+resource+slug)
        p.locator('.lab nav button').first.click()
        assert routes
        routes[0].continue_()
        p.wait_for_function("sel=>!document.querySelector(sel).hidden", arg=ready)
        p.locator(tab).click()
        expect(p.locator(ready)).to_be_visible()
        assert slug in p.url
        p.unroute(endpoint)


def isolated_releases(p):
    base = p.url
    endpoint = '**/data/signal-lab.json'
    for defect in ('missing', 'wrong-count'):
        lab = json.loads((ROOT/'data/signal-lab.json').read_text())
        if defect == 'missing':
            lab['disclosure']['releases'].pop()
        else:
            lab['disclosure']['releases'][-1][2] += 100
        p.route(endpoint, lambda route: route.fulfill(json=lab))
        p.goto(base+'?test='+defect+'#time-machine?clock=released&release=9')
        expect(p.locator('#tm-headline')).to_contain_text('3,677')
        expect(p.locator('[data-clock=released]')).to_be_disabled()
        p.unroute(endpoint)
        p.locator('#tm-retry').click()
        expect(p.locator('#tm-headline')).to_contain_text('602 files')
        expect(p.locator('#tm-release-error')).to_be_hidden()


def playback_layout(p):
    p.goto(p.url+'#time-machine')
    expect(p.locator('#tm-ready')).to_be_visible()
    for w,h in [(320,640),(360,800),(375,812),(390,844),(412,915),(430,932),
                (600,900),(768,1024),(820,1180),(844,390),(1024,768),(1280,900)]:
        p.set_viewport_size({'width':w,'height':h})
        assert p.evaluate("""()=>{
          scrollTo(0,0)
          const transport=document.querySelector('.tm-transport').getBoundingClientRect()
          const deck=document.querySelector('.tm-deck').getBoundingClientRect()
          return document.documentElement.scrollWidth<=innerWidth && transport.top>=deck.bottom
        }"""), (w,h)


def posting_links(p):
    base = p.url+'#time-machine?clock=observed&state=US&year=2009'
    p.goto(base)
    expect(p.locator('#tm-ready')).to_be_visible()
    for days, count in [('30','1,580'),('60','2,550'),('90','3,107'),('120','3,386')]:
        if not p.locator('#tm-age').evaluate('e=>e.open'):
            p.locator('#tm-age summary').click()
        p.locator('#tm-window').select_option(days)
        expect(p.locator('#tm-comparison')).to_contain_text('2009 · '+count)
        assert p.url == base+('' if days=='30' else '&window='+days)
        p.reload()
        expect(p.locator('#tm-ready')).to_be_visible()
        expect(p.locator('#tm-window')).to_have_value(days)
        expect(p.locator('#tm-comparison')).to_contain_text('2009 · '+count)
    p.locator('#tm-reset').click()
    expect(p.locator('#tm-window')).to_have_value('30')
    assert p.url == base
    p.goto(base+'&window=999')
    expect(p.locator('#tm-notice')).to_contain_text('Unknown posting window')
    expect(p.locator('#tm-comparison')).to_contain_text('2009 · 1,580')


def run_history_checks():
    history_data()
    for check in (timeline, chronology, historical_recovery, phase115, delayed_tabs, isolated_releases, playback_layout, posting_links):
        with dashboard(False) as p:
            p.set_default_timeout(7000)
            check(p)
        print('PASS',check.__name__)


if __name__ == '__main__':
    run_history_checks()
