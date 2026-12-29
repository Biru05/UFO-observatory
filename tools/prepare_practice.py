"""Build the chart snapshot from the unchanged original sample. Run at the repo root."""
import csv
from datetime import date
from decimal import Decimal
import hashlib
from pathlib import Path
import struct
import sys

countries = ['Australia','Brazil','Canada','China','Germany','India','UK','USA']
shapes = ['Cylinder','Disc','Orb','Triangle','Unknown']


def encode(source):
    if hashlib.sha256(source.read_bytes()).hexdigest() != 'd7275c0306f48760dc16b22c7986c8b601044e3cf16c88d7e691ed99f149a934':
        raise ValueError('Expected the original practice dataset')
    data = bytearray()
    with source.open(newline='') as f:
        for i, row in enumerate(csv.DictReader(f), 1):
            assert int(row['sighting_id']) == i
            day = (date.fromisoformat(row['date']) - date(1900,1,1)).days
            flags = countries.index(row['location']) + 8*shapes.index(row['shape']) + 64*['No','Yes'].index(row['evidence'])
            score = Decimal(row['credibility_score'])*100
            assert score == int(score)
            data.extend(struct.pack('<HHHB',day,int(row['duration_seconds']),int(score),flags))
    assert len(data) == 700000
    return data


if __name__ == '__main__':
    Path('data/practice.bin').write_bytes(encode(Path(sys.argv[1])))
