"""Browser production checks. Run with python tests/test_production.py [engine]."""
from pathlib import Path
import json
import sys
from statistics import median
from urllib.parse import urlsplit

from test_observatory import dashboard, expect
import test_phase171
import test_guide
import practice_fixture as practice

ROOT = Path(__file__).resolve().parents[1]
IMAGES = {"nocturne.webp", "regions.png", "relief.webp"}


def cold_launch(engine):
    # First load on a new origin, before any interactions. Count requests, not
    # cache estimates. All traffic is local to the test runner.
    with dashboard(False, engine=engine, start="#signal-lab") as page:
        expect(page.locator("#ratio")).to_have_text("6.87×", timeout=15000)
        resources = page.evaluate("""() => performance.getEntriesByType('resource').map(e=>e.name)""")
        names = {Path(urlsplit(item).path).name for item in resources}
        images = names & IMAGES
        assert not any(name.endswith('.csv') for name in names)
        assert 'cities.bin' not in names
        print('BENCH',engine,'Night Shift',sorted(images),
              'image_bytes',sum((ROOT/'assets'/name).stat().st_size for name in images))
        assert not images, images
        expect(page.locator("#app .kpi")).to_have_count(0)
        page.locator("#home").click()
        expect(page.locator(".kpi strong").first).to_have_text("62,566")
        expect(page.locator(".night-sky")).to_be_visible()
        page.locator(".signal-link").click()
        expect(page.locator("#ratio")).to_have_text("6.87×")
        page.locator("#home").click()
        expect(page.locator(".kpi")).to_have_count(4)
        expect(page.locator(".night-sky")).to_have_count(1)


def benchmark(directory, label):
    """Five fresh local navigations on one runner, timed inside the page.
    An early observer records when the first comparison is available in the DOM.
    This is not a measure of paint time or a mobile network benchmark.
    """
    with dashboard(False, directory=directory, start='Signal-Lab.html') as page:
        origin=page.url.rsplit('/',1)[0]+'/'
        page.add_init_script("""(() => {
          const watch=new MutationObserver(()=>{
            if(document.querySelector('#ratio')?.textContent==='6.87×'){
              window.comparisonAt=performance.now()
              watch.disconnect()
            }
          })
          watch.observe(document,{childList:true,subtree:true,characterData:true})
        })()""")
        # Routing disables the HTTP cache. The runner still has a warm browser.
        page.route('**/*',lambda request:request.continue_())
        times=[]
        images=set()
        for i in range(5):
            requested=[]
            def record(request):
                requested.append(Path(urlsplit(request.url).path).name)
            page.on('request',record)
            page.goto(origin+'?trial='+str(i)+'#signal-lab')
            page.wait_for_function('Number.isFinite(window.comparisonAt)')
            times.append(round(page.evaluate('window.comparisonAt')))
            page.remove_listener('request',record)
            images.update(set(requested)&IMAGES)
        print('BENCH',label,'comparison_ms',times,'median_ms',median(times),
              'images',sorted(images),'image_bytes',sum((directory/'assets'/name).stat().st_size for name in images))
        if label=='candidate':
            assert not images,images


def smoke(engine):
    with dashboard(False, engine=engine) as page:
        page.set_default_timeout(12000)
        expect(page.locator(".kpi strong").first).to_have_text("62,566")
        page.set_viewport_size({"width": 360, "height": 780})
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        page.locator(".open-scene").click()
        page.locator(".aurora-toggle").click()
        page.keyboard.press("Escape")
        expect(page.locator(".open-scene")).to_be_focused()
        page.locator(".filter-summary").click()
        page.locator(".civil-filters select").first.select_option("Canada")
        expect(page.locator(".kpi strong").first).to_have_text("2,456")
        page.locator(".signal-link").click()
        expect(page.locator("#ratio")).to_have_text("6.87×")
        page.locator("#cf-tab").click()
        expect(page.locator("#cf-adjusted")).to_have_text("6,014", timeout=15000)
        expect(page.locator('#cf-map-title')).to_have_text('July · 50 states')
        expect(page.locator('a[href*="credits.html"]')).to_have_count(0)
        page.wait_for_function('''() => {
            const c=document.querySelector('#cf-earth')
            return c.width > 0 && c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>0
        }''')
        page.locator("#home").click()
        expect(page.locator(".kpi strong").first).to_have_text("2,456")
        url = page.url.split('#')[0]
        page.goto(url+"Signal-Lab.html#time-machine?state=US&year=2009&window=120")
        expect(page.locator("#tm-ready")).to_be_visible(timeout=15000)
        expect(page.locator("#launch")).to_have_count(0)
        print("PASS release smoke",engine,page.context.browser.version)


def bad_snapshot(page):
    base = page.url
    endpoint = '**/data/signal-lab.json'
    for mode in ("drift", "overlap", "subset", "calendar", "shares", "source"):
        data = json.loads((ROOT/'data/signal-lab.json').read_text())
        civil = data['civilian']
        if mode == 'drift':
            civil['annual']['10/31'][1][1][0] += 1
        elif mode == 'overlap':
            # Keep all period totals and upper bounds valid, violate the intersection.
            both = civil['annual']['7/4'][3]
            both[1][0] -= 1
            both[2][0] += 1
        elif mode == 'subset':
            civil['days']['7/4'][0][1][1] = 5000
        elif mode == 'calendar':
            civil['annual']['8/8'][3].pop()
        elif mode == 'shares':
            data['aaro']['outcomes'][0][1] += 2
            data['aaro']['outcomes'][3][1] -= 2  # still sums to 100
        else:
            del data['sources']['disclosure']
        page.route(endpoint, lambda route: route.fulfill(json=data))
        page.goto(base + "?defect="+mode+"#signal-lab?tab=closed-cases")
        expect(page.get_by_role("button", name="Reload Signal Lab")).to_be_visible()
        expect(page.locator(".lab nav")).to_be_hidden()
        expect(page.locator("#source-list li")).to_have_count(0)
        page.unroute(endpoint)
        page.get_by_role("button", name="Reload Signal Lab").click()
        expect(page.get_by_role("button", name="Closed cases")).to_be_focused()
        expect(page.locator('#bars > div')).to_have_count(6)
        expect(page.locator('#source-list li')).to_have_count(4)
    print("PASS six invalid snapshots rejected and restored once each")


def interruptions(page):
    base = page.url
    page.route('**/Signal-Lab.html', lambda r: r.fulfill(body='<main class="lab"></main>'))
    page.goto(base+'?partial#counterfactual?state=IL&month=10&omit=peaks')
    expect(page.locator(".lab .status")).to_contain_text("could not be loaded")
    page.unroute('**/Signal-Lab.html')
    page.get_by_role('button',name='Retry',exact=True).click()
    expect(page.locator("#cf-adjusted")).to_have_text("182",timeout=12000)
    page.locator("#home").click()
    # Simulate a stalled snapshot body by shortening only its deadline.
    page.add_init_script("""(() => {
      const timeout=window.setTimeout.bind(window);
      window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===30000 && window.stall ? 80 : ms,...args);
      window.stall=true;
      const native=window.fetch.bind(window);
      window.fetch=(url,opts)=>{
        if(window.stall && String(url).endsWith('signal-lab.json')){
          window.stall=false;
          return Promise.resolve({ok:true,json:()=>new Promise((_,reject)=>{
            opts.signal.addEventListener('abort',()=>reject(new Error('timed out')),{once:true})
          })})
        }
        return native(url,opts)
      };
    })()""")
    # Use the first deferred read on the standalone entry point.
    page.goto(base+"Signal-Lab.html#signal-lab?tab=time-vault")
    expect(page.locator("#load-status")).to_contain_text("took too long")
    page.get_by_role("button", name="Reload Signal Lab").click()
    expect(page.locator("#count")).to_have_text("21")
    print("PASS partial HTML and stalled JSON recover the requested tab")


def sample(page):
    requests=[]
    page.on('request',lambda r:requests.append((r.method,r.url)))
    tab=page.get_by_role('button',name='Practice data',exact=True)
    assert not any('practice.bin' in r for r in page.evaluate("performance.getEntriesByType('resource').map(r=>r.name)"))
    page.route('**/data/practice.bin',lambda r:r.fulfill(body=b'partial'))
    tab.click()
    expect(page.locator('.status').first).to_contain_text('retry')
    expect(page.locator('.kpi strong').first).to_have_text('62,566')
    page.unroute('**/data/practice.bin')
    tab.click()
    expect(page.locator('.kpi strong').first).to_have_text('100,000',timeout=20000)
    # Hold the first yield of the new filter and check what a user can read.
    state=page.evaluate("""() => {
      let t=0;
      performance.now=()=>t+=16;
      const f=document.querySelector('.filters select');
      try {
        f.value='India';f.dispatchEvent(new Event('change'));
        return [document.querySelectorAll('.kpi strong').length,!!document.querySelector('[aria-busy=true]')];
      } finally {delete performance.now}
    }""")
    assert state==[0,True],state
    expect(page.locator(".kpi strong").first).to_have_text("12,543")
    expect(page.locator("[aria-busy=true]")).to_have_count(0)
    page.get_by_role('button',name='Historical reports',exact=True).click()
    expect(page.locator('.kpi strong').first).to_have_text('62,566')
    tab.click()
    expect(page.locator('.kpi strong').first).to_have_text('12,543')
    assert sum(url.endswith('practice.bin') for _,url in requests)==2
    assert all(method=='GET' and not urlsplit(url).path.endswith('.csv')
               and url.startswith(('blob:', 'http://127.0.0.1:')) for method,url in requests), requests
    print("PASS practice snapshot, retry, no CSV fetch or upload, pending totals and filter retention")


def missing_script(page):
    base=page.url
    for path,script,ready in (('', 'app.js','.kpi strong'),('Signal-Lab.html','signal-lab.js','#ratio')):
        endpoint='**/src/'+script+'*'
        page.route(endpoint,lambda route:route.abort())
        page.goto(base+path+'?partial-script')
        expect(page.locator('#launch')).to_contain_text('could not start')
        page.unroute(endpoint)
        page.get_by_role("link",name="Reload dashboard").click()
        expect(page.locator(ready).first).to_be_visible()
        expect(page.locator('#launch')).to_have_count(0)
    print("PASS static fallback and reload on both entry points")


def check_hour_picker(page):
    page.mouse.move(0, 0)
    hours = page.locator('#hour-select')
    expect(hours.locator('option')).to_have_count(24)
    hours.select_option('18')
    for width in (320, 390, 1280):
        page.set_viewport_size({'width':width, 'height':800})
        assert hours.evaluate("""el=>{
            const css=getComputedStyle(el), box=el.getBoundingClientRect();
            const ctx=document.createElement('canvas').getContext('2d');
            ctx.font=css.fontSize+' '+css.fontFamily;
            const text=Math.max(...Array.from(el.options,o=>ctx.measureText(o.text).width));
            return box.left>=0 && box.right<=innerWidth && box.height>=44 &&
                parseFloat(css.paddingRight)>=30 && el.clientWidth-parseFloat(css.paddingLeft)-text>=28;
        }""")
    page.locator('#later').click()
    expect(hours).to_have_value('19')
    page.locator('#earlier').click()
    expect(hours).to_have_value('18')


def credits(engine):
    with dashboard(False, engine=engine) as page:
        base = page.url
        expect(page.locator('.kpi strong').first).to_have_text('62,566')
        page.locator('.civil-filters select').first.select_option('UK')
        tab = page.get_by_role('button', name='Historical reports', exact=True)
        expect(tab).to_have_attribute('aria-pressed','true')
        bar = page.locator('.credits-bar')
        expect(bar.locator('a')).to_have_count(7)
        expect(bar.locator('a[href*="credits.html"]')).to_have_count(0)
        expect(bar.get_by_role('link',name='Kaggle datasets')).to_have_attribute('href','https://www.kaggle.com/datasets')
        assert bar.locator('a').evaluate_all("items=>items.every(a=>a.target==='_blank' && a.relList.contains('noopener') && !a.pathname.endsWith('.csv'))")
        expect(page.get_by_role('button',name='Practice data',exact=True)).to_be_visible()
        assert page.evaluate("performance.getEntriesByType('resource').every(r=>!r.name.endsWith('credits.html'))")
        page.get_by_role('button', name='About this data').click()
        expect(page.locator('.modal a[href*="credits.html"]')).to_have_count(0)
        expect(page.locator('.modal a[href="https://nuforc.org/terms/"]')).to_be_visible()
        page.keyboard.press('Escape')
        credit = page.context.browser.new_page()
        credit.goto(base+'credits.html')
        expect(credit.locator('h1')).to_contain_text('acknowledgements')
        assert credit.evaluate("window.opener===null")
        query = credit.get_by_role('searchbox')
        for width, height in [(320,740),(390,844),(844,390),(1280,900)]:
            credit.set_viewport_size({'width':width,'height':height})
            for term,expected in [('133',0),('28',22),('NASA',16),('dvids',28)]:
                query.fill(term)
                expect(credit.locator('#links li:visible')).to_have_count(expected)
            query.fill('Skywatcher')
            expect(credit.locator('#links li:visible')).to_have_count(5)
            query.fill('1006119')
            expect(credit.locator('#links li:visible')).to_contain_text('Gemini')
            query.fill('no-such-record')
            expect(credit.locator('#total')).to_contain_text('No matches')
            query.press('Tab')
            credit.keyboard.press('Enter')
            expect(query).to_be_focused()
            expect(query).to_have_value('')
            expect(credit.locator('#total')).to_have_text('223 source links')
            credit.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)")
            assert credit.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        assert credit.evaluate("performance.getEntriesByType('resource').every(r=>new URL(r.name).origin===location.origin)")
        credit.close()
        expect(page.locator('.civil-filters select').first).to_have_value('UK')
        page.get_by_role('button', name='Classifications', exact=True).click()
        expect(bar).to_be_visible()
        expect(page.locator('.library h2')).to_have_count(7)
        expect(page.locator('.library h3')).to_have_count(0)
        page.locator('.signal-link').click()
        expect(page.locator('.lab .credits-bar a')).to_have_count(7)
        check_hour_picker(page)
        page.goto(base+'Signal-Lab.html')
        check_hour_picker(page)
        expect(page.locator('.lab .credits-bar a')).to_have_count(7)
        print('PASS credits navigation, search, keyboard, no third-party fetch, layouts and filter retention')


def run_production_checks(engine='chromium'):
    credits(engine)
    cold_launch(engine)
    smoke(engine)
    with dashboard(False, engine=engine, fixture=True) as page:
        test_guide.run(page, expect)
    with dashboard(False, engine=engine) as page:
        test_phase171.night(page, expect)
    if engine=='chromium':
        test_phase171.refresh()
        with dashboard(False) as page:
            test_phase171.sample_and_shapes(page, expect)
        for test in [bad_snapshot, interruptions, sample, missing_script]:
            with dashboard(False) as page:
                test(page)


if __name__=='__main__':
    if len(sys.argv)==3 and sys.argv[1]=='--compare':
        benchmark(Path(sys.argv[2]).resolve(), 'base')
        benchmark(ROOT, 'candidate')
    else:
        run_production_checks(sys.argv[1] if len(sys.argv)>1 else 'chromium')
