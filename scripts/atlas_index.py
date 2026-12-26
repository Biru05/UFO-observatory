"""Build the public Atlas search index from two local GeoNames snapshots."""
import argparse
import gzip
import io
import json
from pathlib import Path
from zipfile import ZipFile


def build(archive, regions):
    areas = {}
    for line in regions.read_text(encoding="utf-8").splitlines():
        if line.strip():
            key, name, *_ = line.split("\t")
            areas[key] = name
    with ZipFile(archive) as z, z.open("cities15000.txt") as data:
        rows = [row.rstrip("\n").split("\t") for row in io.TextIOWrapper(data, encoding="utf-8")]
    rows.sort(key=lambda row: -int(row[14]))
    result, seen = [], set()
    for row in rows:
        identifier, country, state = int(row[0]), row[8], row[10]
        lat, lon = round(float(row[4]), 4), round(float(row[5]), 4)
        if identifier in seen or not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise ValueError(f"Check GeoNames ID {identifier}")
        seen.add(identifier)
        result.append([row[1], country, state, lat, lon, identifier, areas.get(f"{country}.{state}", "")])
    if not result or not areas:
        raise ValueError("Both source files must have records")
    payload = json.dumps(result, ensure_ascii=False, separators=(",", ":")).encode()
    return gzip.compress(payload, compresslevel=9, mtime=0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cities_zip", type=Path)
    parser.add_argument("admin1_txt", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.write_bytes(build(args.cities_zip, args.admin1_txt))
