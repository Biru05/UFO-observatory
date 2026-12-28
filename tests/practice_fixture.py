"""Fictional input for automated tests only. The original CSV stays off the server."""
import base64
from functools import lru_cache
import hashlib
from pathlib import Path
from datetime import date, timedelta
import random



def records():
    rng = random.Random(191)
    start = date(1900, 1, 1)
    days = (date(2025, 1, 1) - start).days
    places = ['Australia', 'Brazil', 'Canada', 'China', 'Germany', 'India', 'UK', 'USA']
    shapes = ['Triangle', 'Disc', 'Orb', 'Cylinder', 'Unknown']
    yield 'sighting_id,date,location,shape,duration_seconds,description,evidence,credibility_score'
    for i in range(1, 100001):
        day = start + timedelta(days=rng.randrange(days))
        country = rng.choice(places)
        shape = rng.choice(shapes)
        duration = rng.randint(1, 3600)
        desc = rng.choice(['Demo A', 'Demo B', 'Demo C', 'Demo D'])
        flag = rng.choice(['Yes', 'No'])
        score = rng.randint(100, 1000)
        yield f'{i},{day},{country},{shape},{duration},{desc},{flag},{score // 100}.{score % 100:02}'



@lru_cache(maxsize=1)
def data():
    return ('\n'.join(records())+'\n').encode('ascii')


def install(page):
    # Replace the integrity pin only in this test page's script response.
    # Production still rejects these invented rows, as verified by test_phase171.
    path = Path(__file__).resolve().parents[1] / 'src/csv-engine.js'
    original = '1ydcAwb0h2DcFrIseYbItgEETjzxbIjX5pHtmfFJqTQ='
    digest = base64.b64encode(hashlib.sha256(data()).digest()).decode()
    source = path.read_text()
    assert original in source
    page.route('**/src/csv-engine.js', lambda r: r.fulfill(
        body=source.replace(original, digest), content_type='text/javascript'))


def submit(page, payload=None):
    page.locator('input[type=file]').set_input_files(
        {'name': 'practice.csv', 'mimeType': 'text/csv', 'buffer': data() if payload is None else payload})
