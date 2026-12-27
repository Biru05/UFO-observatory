"""Build phase 11 aggregate timelines from the same NUFORC source as Radar."""
import csv
import hashlib
import json
from datetime import datetime
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]


def generate(path):
    source = json.loads((ROOT/'data/signal-lab.json').read_text())['sources']['nuforc']
    radar = json.loads((ROOT/'data/persistence.json').read_text())
    if hashlib.sha256(path.read_bytes()).hexdigest() != source['sha256'] or radar['sha256'] != source['sha256']:
        raise ValueError('NUFORC snapshot mismatch')
    # Last posting in this cohort is 8 May 2014. Keep the partial year explicit.
    states = {code: dict(observed=[0]*168, posted=[0]*173, sameMonth=[0]*168, sameYear=[0]*14,
                         observedRecent=[0]*168, observedLong=[0]*168,
                         postedRecent=[0]*173, postedLong=[0]*173)
              for code in radar['bands']['all'] if code != 'US'}
    latest = None
    with path.open(encoding='utf-8-sig', newline='') as stream:
        for i, row in enumerate(csv.DictReader(stream), 1):
            code = row['state'].strip().upper()
            if row['country'].strip().lower() != 'us' or code not in states:
                continue
            seen = datetime.strptime(row['datetime'].split()[0], '%m/%d/%Y').date()
            if not 2000 <= seen.year <= 2013:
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
    return dict(version=1, source=source['sha256'], lastPosting=latest.isoformat(), states=states)


if __name__ == '__main__':
    print(json.dumps(generate(Path(sys.argv[1])), separators=(',', ':')))
