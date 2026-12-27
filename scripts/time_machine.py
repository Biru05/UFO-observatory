"""Build phase 11 aggregate timelines from the same NUFORC source as Radar."""
import csv
import hashlib
import json
from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]


def generate(path, lab_output=None):
    lab = json.loads((ROOT/'data/signal-lab.json').read_text())
    source = lab['sources']['nuforc']
    radar = json.loads((ROOT/'data/persistence.json').read_text())
    if hashlib.sha256(path.read_bytes()).hexdigest() != source['sha256'] or radar['sha256'] != source['sha256']:
        raise ValueError('NUFORC snapshot mismatch')
    # Last posting in this cohort is 8 May 2014. Keep the partial year explicit.
    states = {code: dict(observed=[0]*168, posted=[0]*173, sameMonth=[0]*168, sameYear=[0]*14,
                         observedRecent=[0]*168, observedLong=[0]*168,
                         postedRecent=[0]*173, postedLong=[0]*173)
              for code in radar['bands']['all'] if code != 'US'}
    # Store counts per period only. National peaks must be computed from
    # the pooled dates rather than by adding the states' different maxima.
    posting = {code: [Counter() for _ in range(173)] for code in [*states, 'US']}
    for row in states.values():
        row['shortFollowup'] = [0]*168
        for window in (60, 90, 120):
            row[f'within{window}'] = [0]*168
    nights = lab['civilian']
    repeat = {key: [[[0]*3 for _ in range(14)] for _ in range(4)] for key in nights['days']}
    nearby = {}
    for key in repeat:
        m, d = map(int, key.split('/'))
        for year in range(2000, 2014):
            for j, shift in enumerate((-7, 0, 7)):
                nearby[date(year, m, d) + timedelta(days=shift)] = key, j
    latest = None
    with path.open(encoding='utf-8-sig', newline='') as stream:
        for i, row in enumerate(csv.DictReader(stream), 1):
            code = row['state'].strip().upper()
            if row['country'].strip().lower() != 'us':
                continue
            seen = datetime.strptime(row['datetime'].split()[0], '%m/%d/%Y').date()
            if not 2000 <= seen.year <= 2013:
                continue
            if seen in nearby:
                hour, minute = map(int, row['datetime'].split()[1].split(':'))
                key, j = nearby[seen]
                for mask, values in enumerate(repeat[key]):
                    if hour < (20 if mask & 1 else 24) and (minute or not mask & 2):
                        values[seen.year-2000][j] += 1
            if code not in states:
                continue
            posted = datetime.strptime(row['date posted'], '%m/%d/%Y').date()
            if posted < seen:
                raise ValueError('Posting predates report')
            latest = max(posted, latest or posted)
            a = (seen.year-2000)*12 + seen.month-1
            b = (posted.year-2000)*12 + posted.month-1
            data = states[code]
            data['observed'][a] += 1
            data['posted'][b] += 1
            gap = (posted-seen).days
            for group in (code, 'US'):
                posting[group][b][posted] += 1
            data['shortFollowup'][a] += (date(2014, 5, 8) - seen).days < 365
            for window in (60, 90, 120):
                data[f'within{window}'][a] += gap <= window
            for key, index in [('observed', a), ('posted', b)]:
                if gap <= 30:
                    data[key+'Recent'][index] += 1
                elif gap >= 365:
                    data[key+'Long'][index] += 1
            if a == b:
                data['sameMonth'][a] += 1
            if seen.year == posted.year:
                data['sameYear'][seen.year-2000] += 1
    assert i == source['inputRows'] and latest.isoformat() == '2014-05-08'
    for code, data in states.items():
        assert sum(data['observed']) == sum(data['posted'])
        for m in range(12):
            assert data['observed'][m::12] == radar['bands']['all'][code][m][0]
    assert sum(sum(d['posted']) for d in states.values()) == 50835
    for key, series in repeat.items():
        for mask, rows in enumerate(series):
            for j, total in enumerate(map(sum, zip(*rows))):
                assert total == sum(nights['days'][key][j][mask >> 1][:(20 if mask & 1 else 24)])
    if lab_output:
        nights['annual'] = repeat
        lab_output.write_text(json.dumps(lab, separators=(',', ':'), ensure_ascii=False) + '\n')
    density = {code: [[len(c), max(c.values(), default=0)] for c in periods]
               for code, periods in posting.items()}
    return dict(version=2, source=source['sha256'], lastPosting=latest.isoformat(),
                states=states, density=density)


if __name__ == '__main__':
    print(json.dumps(generate(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv)>2 else None), separators=(',', ':')))
