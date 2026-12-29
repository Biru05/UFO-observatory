"""Check the what-if calculator independently against the published aggregates."""
import json
from pathlib import Path

from test_observatory import dashboard, expect

ROOT = Path(__file__).resolve().parents[1]


def reconcile(actual):
    tests = json.loads((ROOT/'data/patterns.json').read_text())['data']
    history = json.loads((ROOT/'data/persistence.json').read_text())['bands']
    original = json.loads((ROOT/'data/time-machine.json').read_text())['states']
    assert len(original) == 50 and len(actual) == 8
    checked = 0
    for mask, result in enumerate(actual):
        band = 'other' if mask & 2 else 'all'
        skip = mask & 1
        expected = {}
        for state in original:
            row = []
            for m in range(12):
                full = sum(original[state]['observed'][m::12])
                retained = tests[band+str(skip)]['series'][state][m][0]
                evening = tests['evening'+str(skip)]['series'][state][m][0] if mask & 2 else 0
                holiday = full - tests['all'+str(skip)]['series'][state][m][0]
                peak = history[band][state][12 if skip and m == 6 else m][1]
                removed = peak[1] if mask & 4 and peak else 0
                row.append((full,holiday,evening,removed,retained-removed))
            expected[state] = row
        expected['US'] = [tuple(map(sum,zip(*month))) for month in zip(*expected.values())]
        assert set(result)==set(expected)
        for state, months in expected.items():
            for m, counts in enumerate(months):
                cell = result[state][m]
                assert min(counts)>=0 and counts[0]==sum(counts[1:])
                assert tuple(cell[k] for k in ('original','holiday','evening','peaks','adjusted'))==counts
                for index, field in [(0,'original'),(-1,'adjusted')]:
                    ordered = sorted([r[index] for r in months], reverse=True)
                    assert cell[field+'Rank']==ordered.index(counts[index])+1
                    assert cell[field+'Tied']==(ordered.count(counts[index])>1)
                checked += 1
    assert checked==4896
    print('PASS 4,896 state/month/scenario comparisons including ties and national rollups')


def investigate(p):
    p.locator('.cf-launch').click()
    expect(p.locator('#cf-ready')).to_be_visible()
    expect(p.locator('#cf-original')).to_have_text('6,014')
    expect(p.locator('#cf-adjusted')).to_have_text('6,014')
    p.locator('#cf-july').click()
    expect(p.locator('#cf-adjusted')).to_have_text('2,099')
    expect(p.locator('#cf-rank-after')).to_have_text('7th of 12')
    expect(p.locator('#cf-outcome')).to_contain_text('November leads with 2,929')
    expect(p.locator('#cf-peak-info')).to_contain_text('816 July 4 evening')
    expect(p.locator('#cf-flow strong')).to_have_text(['6,014','−948','−2,967','Off','2,099'])
    reconcile(p.evaluate("""async () => {
       const info=await (await fetch('./data/signal-lab.json')).json()
       const input=await PatternRadar.readSnapshot(info.sources.nuforc.sha256)
       return Array.from({length:8},(_,i)=>Counterfactual.model(input,
           ['holiday','evening','peaks'].filter((_,bit)=>i & (1<<bit))))
    }"""))
    p.locator('#cf-evening').click()
    expect(p.locator('#cf-adjusted')).to_have_text('5,066')
    expect(p.locator('#cf-outcome')).to_contain_text('August leads')
    p.locator('#cf-reset').click()
    expect(p.locator('#cf-adjusted')).to_have_text('6,014')
    expect(p.locator('#cf-reset')).to_be_disabled()
    assert 'omit=none' in p.url
    p.reload()
    expect(p.locator('#cf-adjusted')).to_have_text('6,014')
    p.locator('#cf-illinois').click()
    expect(p.locator('#cf-adjusted')).to_have_text('182')
    expect(p.locator('#cf-peak-info')).to_contain_text('67 reports on 31 Oct 2004')
    p.locator('#cf-evening').click()
    expect(p.locator('#cf-adjusted')).to_have_text('107')
    expect(p.locator('#cf-peak-info')).to_contain_text('24 reports on 1 Oct 2005')
    p.locator('#cf-share').click()
    expect(p.locator('#cf-status')).to_contain_text('link')
    if p.locator('#cf-link').is_visible():
        expect(p.locator('#cf-link')).to_have_value(p.url)
    url=p.url
    p.locator('#tm-tab').click()
    expect(p.locator('#tm-headline')).to_contain_text('3,677')
    p.locator('#cf-tab').click()
    expect(p.locator('#cf-adjusted')).to_have_text('107')
    assert p.url==url
    p.reload()
    expect(p.locator('#cf-place')).to_have_value('IL')
    expect(p.locator('#cf-month')).to_have_value('9')
    expect(p.locator('#cf-adjusted')).to_have_text('107')
    p.locator('#cf-july').click()
    p.locator('#cf-bars [aria-pressed=true]').press('ArrowRight')
    expect(p.locator('#cf-bars button').nth(7)).to_be_focused()
    expect(p.locator('#cf-adjusted')).to_have_text('2,272')
    p.locator('#cf-compare summary').click()
    expect(p.locator('#cf-options button')).to_have_count(8)
    p.locator('#cf-options button').last.click()
    expect(p.locator('#cf-adjusted')).to_have_text('2,154')
    p.locator('#cf-states summary').click()
    expect(p.locator('#cf-rows tr')).to_have_count(50)
    p.locator('#cf-rows').get_by_role('button',name='Illinois',exact=True).click()
    expect(p.locator('#cf-place')).to_have_value('IL')
    expect(p.locator('#cf-place')).to_be_focused()


def globe_and_layout(p):
    base=p.url
    p.goto(base+'Signal-Lab.html#counterfactual?state=CO&month=10&omit=evening')
    expect(p.locator('#cf-rank-after')).to_have_text('Joint 1st of 12')
    p.locator('#cf-july').click()
    p.locator('#cf-states summary').click()
    p.locator('#cf-compare summary').click()
    for w in (320,360,390,768,1024,1280,1440):
        p.set_viewport_size({'width':w,'height':844})
        for font in ('','20px'):
            p.evaluate("font=>document.documentElement.style.fontSize=font",font)
            assert p.evaluate("""() => document.documentElement.scrollWidth<=innerWidth &&
              ['#counterfactual','#cf-bars','.cf-map','.cf-story','#cf-flow'].every(sel=>{
                 const box=document.querySelector(sel)
                 return box.scrollWidth<=box.clientWidth+1
              })"""),(w,font)
    p.evaluate("document.documentElement.style.fontSize=''")
    p.wait_for_function("""() => {
        const c=document.querySelector('#cf-earth')
        return c.width>300&&c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>0
    }""")
    assert p.locator('#cf-bars i').first.evaluate("e=>getComputedStyle(e).transitionDuration==='0s'")
    p.locator('#cf-orbit').click()
    expect(p.locator('#cf-orbit')).to_have_text('Stop')
    p.locator('#ec-tab').click()
    expect(p.locator('#cf-orbit')).to_have_text('Orbit')
    p.locator('#cf-tab').click()
    p.emulate_media(reduced_motion='no-preference')
    # Sample the drawn circle radii to verify that the globe moves and settles.
    p.evaluate("""() => {
        const ctx=document.querySelector('#cf-earth').getContext('2d')
        const arc=ctx.arc.bind(ctx)
        window.radii=new Set()
        ctx.arc=(x,y,r,...rest)=>{radii.add(r.toFixed(4));return arc(x,y,r,...rest)}
    }""")
    p.locator('#cf-evening').click()
    p.wait_for_function('radii.size>100')
    p.locator('#cf-fit').click()
    p.locator('#cf-home').click()
    p.goto(base+'Signal-Lab.html#counterfactual?state=constructor&month=20&omit=oops&file=private')
    expect(p.locator('#cf-status')).to_contain_text('Unknown settings')
    expect(p.locator('#cf-adjusted')).to_have_text('6,014')
    assert 'private' not in p.url


def delay_and_retry(p):
    base=p.url
    pattern='**/data/persistence.json'
    held=[]
    p.route(pattern,lambda route:held.append(route))
    with p.expect_request(pattern):
        p.goto(base+'#counterfactual?state=IL&month=10&omit=peaks',wait_until='domcontentloaded')
    p.locator('.lab nav button').first.click()
    held[0].continue_()
    p.wait_for_function("typeof document.querySelector('#counterfactual').restoreView==='function'")
    assert '#signal-lab' in p.url
    p.locator('#cf-tab').click()
    expect(p.locator('#cf-adjusted')).to_have_text('182')
    p.unroute(pattern)
    p.route(pattern,lambda route:route.fulfill(json={}))
    p.route('**/assets/regions.png',lambda route:route.abort())
    p.reload()
    expect(p.locator('#cf-status')).to_contain_text('Unable to verify')
    p.unroute(pattern)
    p.get_by_text('Retry comparison').click()
    expect(p.locator('#cf-adjusted')).to_have_text('182')
    expect(p.locator('#cf-map-note')).to_contain_text('Static US view')
    expect(p.locator('#cf-earth')).to_be_visible()
    p.wait_for_function('''() => {
        const c=document.querySelector('#cf-earth')
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
        let terrain=0,markers=0
        for(let i=0;i<pixels.length;i+=16){
            if(pixels[i+3]===255)terrain++
            if(pixels[i+1]>190&&pixels[i+2]>140)markers++
        }
        return terrain>1000 && markers>20
    }''')
    expect(p.locator('#counterfactual .tm-camera')).to_be_hidden()
    p.locator('#cf-states summary').click()
    expect(p.locator('#cf-rows tr')).to_have_count(50)
    p.locator('#cf-evening').click()
    expect(p.locator('#cf-adjusted')).to_have_text('107')


def run_counterfactual_checks():
    for check in (investigate,globe_and_layout,delay_and_retry):
        with dashboard(False) as page:
            page.set_default_timeout(10000)
            check(page)
        print('PASS counterfactual',check.__name__)


if __name__=='__main__':
    run_counterfactual_checks()
