"""Regression cases from the independent review of the Phase 17 release."""
import base64
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from prepare_signal_lab import write_snapshot, validate_nights


def refresh():
    published = ROOT / 'data/signal-lab.json'
    snapshot = json.loads(published.read_bytes())
    validate_nights(snapshot['civilian'])
    with TemporaryDirectory() as folder:
        src = Path(folder)
        dest = src / 'out.json'
        # Include exact hours, the evening boundary, the two flanking weeks,
        # an invalid 24:00 clock, a non-US row and the final comparison year.
        (src / 'nuforc.csv').write_text(
            'datetime,country\n6/27/2000 19:15,us\n7/4/2000 20:00,us\n'
            '7/4/2000 19:00,us\n7/4/2000 19:59,us\n7/4/2000 23:15,us\n'
            '7/4/2000 24:00,us\n7/4/2000 12:30,ca\n7/11/2000 21:00,us\n'
            '8/8/2013 00:01,us\n')
        (src / 'pursue.csv').write_text('Release Date,Incident Date\n5/8/26,1976\n')
        (src / 'disclosure.csv').write_text(
            'title,event_date,canonical_url\nPURSUE Release 01: 158 UAP files,2026-05-08,'
            'https://disclosurearchives.com/events/pursue-release-01-may-2026\n')
        subprocess.run([sys.executable, str(ROOT / 'tools/prepare_signal_lab.py'),
                        str(src), str(dest), '--retrieved', '2026-12-25'], check=True)
        civil = json.loads(dest.read_bytes())['civilian']
        assert (civil['usableRows'], civil['excludedRows']) == (7, 1)
        assert [r[0] for r in civil['annual']['7/4']] == [
            [1, 4, 1], [1, 2, 0], [1, 2, 0], [1, 1, 0]]
        assert civil['annual']['8/8'][3][13] == [0, 1, 0]
        write_snapshot(snapshot, dest)
        assert dest.read_bytes() == published.read_bytes()
        for change in ('missing', 'short', 'drift'):
            damaged = deepcopy(snapshot)
            fields = damaged['civilian']
            if change == 'missing':
                del fields['annual']
            elif change == 'short':
                fields['annual']['6/6'][1].pop()
            else:
                fields['annual']['8/8'][3][13][1] += 1
            try:
                write_snapshot(damaged, dest)
            except ValueError:
                pass
            else:
                raise AssertionError('Accepted ' + change)
            assert dest.read_bytes() == published.read_bytes()
    print('PASS refresh CLI builds all 48 comparisons and preserves valid output on failure')


def night(page, expect):
    base = page.url
    annual = json.loads((ROOT / 'data/signal-lab.json').read_bytes())['civilian']['annual']
    for path in ('#signal-lab', 'Signal-Lab.html'):
        page.goto(base + path)
        expect(page.locator('#ratio')).to_have_text('6.87×')
        result = page.evaluate("""() => {
          const get=id=>document.getElementById(id);
          const update=(id,value)=>{
            const el=get(id);
            if(el.type==='checkbox')el.checked=value;else el.value=value;
            el.dispatchEvent(new Event('change',{bubbles:true}));
          };
          const cases=[];
          for(const opt of get('day').options){
            update('day',opt.value);
            for(let mask=0;mask<4;mask++){
              update('evening',!!(mask&1));update('round',!!(mask&2));
              const years=Array.from(get('ns-years').children);
              years.forEach((b,i)=>{
                b.click();
                const selected=years.filter(e=>e.getAttribute('aria-pressed')==='true');
                cases.push([opt.value,mask,i,b.title,b.getAttribute('aria-label'),
                            get('ns-detail').textContent,b.dataset.trend,
                            selected.length===1 && selected[0]===b]);
              });
            }
          }
          return cases;
        }""")
        assert len(result) == len({tuple(r[:3]) for r in result}) == 224
        for date, mask, i, title, label, detail, trend, selected in result:
            a, count, c = annual[date][mask][i]
            mean = (a+c)/2
            expected = f'{2000+i} · {count} reports vs {mean:g} nearby mean'
            assert selected and title == label == detail == expected, (date, mask, expected, detail)
            assert trend == ('above' if count > mean else 'below' if count < mean else 'tie')
        year = page.locator('#ns-years button').nth(10)
        year.press('Enter')
        expect(page.locator('#ns-detail')).to_have_text('2010 · 2 reports vs 3.5 nearby mean')
        expect(year).to_be_focused()
    print('PASS 224 Night Shift transitions on each entry point and keyboard activation')


def sample_and_shapes(page, expect):
    data = (ROOT / 'data/ufo_sightings_1900_2024.csv').read_bytes()
    digest = 'sha256-' + base64.b64encode(hashlib.sha256(data).digest()).decode()
    assert page.evaluate('CsvEngine.sample.integrity') == digest
    endpoint = '**/*.csv'
    short = b''.join(data.splitlines(keepends=True)[:1001])
    page.route(endpoint, lambda route: route.fulfill(body=short))
    page.get_by_role('button', name='Kaggle sample').click()
    retry = page.get_by_role('button', name='Retry loading', exact=True)
    expect(retry).to_have_count(1)
    expect(page.locator('.kpi')).to_have_count(0)
    page.unroute(endpoint)
    # A valid row count alone cannot detect a changed score.
    altered = data.replace(b'9.95', b'8.95', 1)
    assert altered != data
    page.route(endpoint, lambda route: route.fulfill(body=altered))
    retry.click()
    expect(retry).to_have_count(1, timeout=15000)
    expect(page.locator('.kpi')).to_have_count(0)
    page.unroute(endpoint)
    retry.click()
    expect(page.locator('.kpi strong').first).to_have_text('100,000', timeout=20000)
    expect(retry).to_have_count(0)
    # Force each aggregation to yield at its first time check.
    page.evaluate("""() => {
      let clock=performance.now();
      performance.now=()=>clock+=16;
    }""")
    try:
        cards = page.locator('.cards .shape-card')
        dialog = page.get_by_role('dialog')
        expect(cards).to_have_count(5)
        for i in range(5):
            card = cards.nth(i)
            count = card.locator('strong').inner_text()
            card.click()
            expect(dialog.locator('.kpi strong').first).to_have_text(count)
            expect(dialog.locator('.error, .notice')).to_have_count(0)
            dialog.get_by_role('button', name='Close', exact=True).click()
            expect(card).to_be_focused()
        # Close a still-loading dialog in the same task and immediately reopen.
        cards.first.evaluate("""b=>{
          b.click();document.querySelector('.modal .close').click();b.click();
        }""")
        expect(dialog.locator('.kpi strong').first).to_have_text(cards.first.locator('strong').inner_text())
        expect(dialog.locator('.kpi')).to_have_count(3)
    finally:
        page.evaluate("delete performance.now")
    print('PASS short and altered sample rejected, clean retry, all five shapes after yields and reopen')


if __name__ == '__main__':
    refresh()
