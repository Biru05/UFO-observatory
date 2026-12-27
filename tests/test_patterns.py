"""Offline checks for the 50-state statistical panel. Standard library only."""
import json
from pathlib import Path
from math import isclose, exp, lgamma, log, log1p, fsum

ROOT = Path(__file__).resolve().parents[1]


def log_choose(n, k):
    return lgamma(n+1)-lgamma(k+1)-lgamma(n-k+1)


def two_sided(low, high, observed, log_mass):
    threshold = log_mass(observed) + 1e-8
    return min(1, fsum(exp(v) for i in range(low, high+1)
                       if (v := log_mass(i)) <= threshold))


def verify():
    payload = json.loads((ROOT/'data/patterns.json').read_text())
    source = json.loads((ROOT/'data/signal-lab.json').read_text())
    assert payload['sha256'] == source['sources']['nuforc']['sha256']
    data = payload['data']
    tests = []
    for name, group in data.items():
        series, days = group['series'], group['days']
        assert len(series) == 51 and sum(days) == 5114-14*int(name[-1])
        totals = [row[0] for row in series['US']]
        N = sum(totals)
        for state, cells in series.items():
            assert len(cells) == 12
            n = sum(cell[0] for cell in cells)
            for month, (x, *pairs) in enumerate(cells):
                assert len(pairs) == (1 if state == 'US' else 2)
                if name.startswith('all'):
                    assert x == sum(data[t+name[-1]]['series'][state][month][0]
                                    for t in ('evening', 'other'))
                if state == 'US':
                    assert x == sum(row[month][0] for code,row in series.items() if code != 'US')
                p = days[month]/sum(days)
                # Enumerate probability masses independently of the SciPy generator.
                value = two_sided(0, n, x, lambda k:
                                  log_choose(n,k)+k*log(p)+(n-k)*log1p(-p))
                tests.append((value, *pairs[0]))
                if state != 'US':
                    m = totals[month]
                    den = log_choose(N,n)
                    value = two_sided(max(0,n+m-N), min(m,n), x, lambda k:
                                      log_choose(m,k)+log_choose(N-m,n-k)-den)
                    tests.append((value, *pairs[1]))
    assert len(tests) == payload['tests'] == 7272
    bound = 0
    for i, (value, raw, adjusted) in enumerate(sorted(tests)):
        bound = min(1, max(bound, value*(len(tests)-i)))
        assert isclose(value, raw, rel_tol=1e-7), (value,raw)
        assert isclose(bound, adjusted, rel_tol=1e-7), (bound,adjusted)
    print('PASS 7,272 exact tests and Holm adjustments')


def check_history():
    import base64
    import hashlib
    from datetime import date
    code = (ROOT/'src/patterns.js').read_text()
    for name in ['patterns','persistence']:
        raw = (ROOT/'data'/f'{name}.json').read_bytes()
        pin = base64.b64encode(hashlib.sha256(raw).digest()).decode()
        assert f"read('{name}','{pin}')" in code, f'Unapproved {name} snapshot'
    base = json.loads((ROOT/'data/patterns.json').read_text())
    history = json.loads((ROOT/'data/persistence.json').read_text())
    assert base['sha256'] == history['sha256']
    bands = history['bands']
    assert set(bands) == {'all','other','evening'}
    for h,band in bands.items():
        assert set(band) == set(base['data']['all0']['series'])
        for state,rows in band.items():
            assert len(rows) == 13
            for i,(annual,peak) in enumerate(rows):
                m = 6 if i == 12 else i
                group = base['data'][h+str(int(i == 12))]
                assert len(annual) == 14
                assert sum(annual) == group['series'][state][m][0]
                for y,n in enumerate(annual):
                    assert isinstance(n,int) and n >= 0
                    if h == 'all':
                        assert n == sum(bands[t][state][i][0][y] for t in ['other','evening'])
                    if state == 'US':
                        assert n == sum(values[i][0][y] for k,values in band.items() if k != 'US')
                    if i == 12:
                        assert n <= rows[6][0][y]
                if peak:
                    day,top,ties,national = peak
                    d = date.fromisoformat(day)
                    assert 2000 <= d.year <= 2013 and d.month == m+1
                    assert i != 12 or d.day != 4
                    assert 2 <= top <= annual[d.year-2000] and ties >= 1
                    assert top*ties <= sum(annual)
                    assert top <= national <= band['US'][i][0][d.year-2000]
                    if state == 'US':
                        assert top == national
    assert bands['all']['IL'][9][1] == ['2004-10-31',67,1,80]
    print('PASS annual counts, source identity, peak date checks and file integrity')


if __name__ == '__main__':
    verify()
    check_history()
