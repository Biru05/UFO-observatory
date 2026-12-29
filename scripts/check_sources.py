"""Inventory or check the Observatory's public source links, without visitor data."""
import argparse
from collections import Counter, defaultdict
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


def inventory():
    files = ['src/' + n + '.js' for n in
             ('app', 'runtime', 'release', 'release-data', 'atlas', 'reading-room', 'civilian')]
    files += ['Signal-Lab.html', 'data/signal-lab.json']
    text = {f: (ROOT / f).read_text(encoding='utf-8') for f in files}
    urls = set(re.findall(r"""['"](https://[^'"\s]+)['"]""", '\n'.join(text.values())))
    urls = {u for u in urls if not u.endswith(('=', '/document/', '/video/', '/release_1/', '#map=12/'))}
    release = text['src/release-data.js'].split('const release01=', 1)[1]
    records = json.JSONDecoder().raw_decode(release)[0]['files']
    for _, _, _, _, path, video in records:
        if path:
            urls.add('https://www.war.gov/medialink/ufo/release_1/' + path)
        if video:
            urls.add('https://www.dvidshub.net/video/' + video)
    entries = re.findall(r"\[\d+,'[^']+','([\w-]+)'\]", text['src/reading-room.js'])
    urls.update('https://drstevengreer.com/document/' + s + '/' for s in entries)
    refs = text['src/app.js'].split('const refs=', 1)[1].splitlines()[0]
    clips = re.findall(r",'([a-zA-Z0-9_-]{11})'\]", refs)
    urls.update('https://www.youtube.com/watch?v=' + s for s in clips)
    if not (records and entries and clips):
        raise ValueError('Source formats changed. Inspect the link inventory.')
    # Cite the listing for provenance. Do not request the unverified raw mirror.
    urls = {u.removesuffix('/blob/main/scrubbed.csv') if u.startswith('https://huggingface.co/') else u for u in urls}
    urls = {u.removesuffix('/blob/main/metadata/uap-csv.csv') for u in urls}
    by_host = defaultdict(list)
    for url in sorted(urls):
        by_host[urlsplit(url).hostname].append(url)
    # Check one link from each source before starting the next round.
    return [batch[i] for i in range(max(map(len, by_host.values())))
            for batch in by_host.values() if i < len(batch)]


def status(url, head):
    args = ['curl', '-q', '--globoff', '--proto', '=https', '--max-redirs', '5',
            '--location', '--silent', '--connect-timeout', '5', '--max-time', '12',
            '--output', os.devnull, '--write-out', '%{http_code}']
    args += ['--head'] if head else ['--range', '0-0', '--max-filesize', '65536']
    result = subprocess.run(args + [url], capture_output=True, text=True)
    return int(result.stdout) if result.stdout.isdigit() else 0


def check(url):
    code = status(url, True)
    if code in (404, 410, 405, 501):
        first = code
        code = status(url, False)
        if first in (404, 410) and code in (404, 410):
            return 'missing', code
    return ('reachable' if 200 <= code < 300 else 'review'), code


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--list', action='store_true', help='List links offline')
    parser.add_argument('--limit', type=int, help='Check only the first N links')
    args = parser.parse_args()
    urls = inventory()[:args.limit]
    if args.list:
        print(*urls, sep='\n')
        return 0
    counts = Counter()
    notes = []
    for url in urls:
        state, code = check(url)
        counts[state] += 1
        if state != 'reachable':
            notes.append(f"- {state} ({code or 'network error'}) {url}")
            print(notes[-1], flush=True)
        time.sleep(.25)
    summary = f"{len(urls)} checked · {counts['reachable']} reachable · {counts['review']} for review · {counts['missing']} missing"
    print(summary)
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            print('## Observatory source links', summary, '', *notes, sep='\n', file=f)
    return int(bool(counts['missing']))


if __name__ == '__main__':
    raise SystemExit(main())
