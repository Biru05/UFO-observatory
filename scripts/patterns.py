"""Rebuild public aggregate counts and test probabilities from the pinned CSV.
Run from the repo root with Python 3.12 and scipy==1.17.0. No narratives leave this process.
"""
import calendar
import csv
import hashlib
import json
import math
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from scipy.stats import binomtest, fisher_exact

STATES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split()


def history_bands(daily):
    """12 months plus July without the fourth. Never export the daily series."""
    bands = {}
    for band in ('all', 'other', 'evening'):
        buckets = {s: [Counter() for _ in range(13)] for s in STATES + ['US']}
        for (state, day, evening), n in daily.items():
            if band != 'all' and evening != (band == 'evening'):
                continue
            for s in (state, 'US'):
                buckets[s][day.month-1][day] += n
                if day.month == 7 and day.day != 4:
                    buckets[s][12][day] += n
        bands[band] = {}
        for s, months in buckets.items():
            rows = []
            for i, dates in enumerate(months):
                annual = [0] * 14
                for d, n in dates.items():
                    annual[d.year-2000] += n
                top = max(dates.values(), default=0)
                tied = [d for d, n in dates.items() if n == top]
                # One report per date gives no meaningful concentration.
                # Never publish a single-report date.
                peak = None
                if top > 1:
                    d = min(tied)
                    peak = [d.date().isoformat(), top, len(tied), buckets['US'][i][d]]
                rows.append([annual, peak])
            bands[band][s] = rows
    return bands


def generate(path, history_path=None):
    source = json.loads(Path('data/signal-lab.json').read_text())['sources']['nuforc']
    if hashlib.sha256(path.read_bytes()).hexdigest() != source['sha256']:
        raise ValueError('Wrong NUFORC snapshot')
    counts = Counter()
    daily = Counter()
    with path.open(encoding='utf-8-sig', newline='') as f:
        for i, r in enumerate(csv.DictReader(f), 1):
            if r['country'].strip().lower() != 'us':
                continue
            date, time = r['datetime'].split()
            d = datetime.strptime(date, '%m/%d/%Y')
            if not 2000 <= d.year <= 2013:
                continue
            state = r['state'].strip().upper()
            if state in STATES:
                hour = int(time.split(':')[0])
                daily[state, d, 20 <= hour < 24] += 1
                counts[state, d.month, 20 <= hour < 24, d.month == 7 and d.day == 4] += 1
    assert i == source['inputRows'] and sum(counts.values()) == 50835
    if history_path:
        history = dict(version=1, sha256=source['sha256'], bands=history_bands(daily))
        history_path.write_text(json.dumps(history, separators=(',', ':'))+'\n', encoding='utf-8')
    months = range(1, 13)
    data = {}
    tests = []
    for band in ('all', 'other', 'evening'):
        for skip in (0, 1):
            days = [sum(calendar.monthrange(y, m)[1] for y in range(2000, 2014))
                    - (14 if skip and m == 7 else 0) for m in months]
            series = {s: [sum(counts[s, m, late, holiday] for late in [0, 1]
                              if band == 'all' or late == (band == 'evening')
                              for holiday in range(2-skip)) for m in months] for s in STATES}
            us = [sum(a) for a in zip(*series.values())]
            series['US'] = us
            data[band+str(skip)] = dict(days=days, series=series)
            for state, row in list(series.items()):
                cells = []
                for m, x in enumerate(row):
                    n = sum(row)
                    cell = [x, binomtest(x, n, days[m]/sum(days)).pvalue]
                    tests.append((cell, 1))
                    if state != 'US':
                        others = us[m]-x
                        cell.append(fisher_exact([[x, n-x], [others, sum(us)-n-others]]).pvalue)
                        tests.append((cell, 2))
                    cells.append(cell)
                series[state] = cells
    # Holm step-down over every available choice, including sensitivity filters.
    adjusted = 0
    for rank, (cell, k) in enumerate(sorted(tests, key=lambda t: t[0][t[1]])):
        adjusted = min(1, max(adjusted, cell[k]*(len(tests)-rank)))
        cell[k] = [float(f'{v:.12g}') for v in (cell[k], adjusted)]
    assert len(tests) == 7272
    return dict(version=1, sha256=source['sha256'], tests=len(tests), data=data)


if __name__ == '__main__':
    print(json.dumps(generate(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else None), separators=(',', ':'), allow_nan=False))
