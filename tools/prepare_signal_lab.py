"""Generate the Signal Lab snapshot from locally supplied source CSVs.

Usage: python tools/prepare_signal_lab.py INPUT_DIR data/signal-lab.json --retrieved YYYY-MM-DD
INPUT_DIR must contain nuforc.csv, pursue.csv and disclosure.csv.
Only aggregates and public release metadata are exported.
"""

import argparse
from collections import Counter
import csv
from datetime import date, datetime, timedelta
import hashlib
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit


AARO_URL = ("https://www.aaro.mil/Portals/136/Images/UAP%20Reporting%20Trends/"
            "AARO_Trends_1996_2024_508.pdf")
NIGHT_DATES = ((7, 4), (10, 31), (6, 6), (8, 8))
SOURCES = {
    "nuforc": "https://huggingface.co/datasets/jason1966/NUFORC_ufo-sightings/blob/main/scrubbed.csv",
    "pursue": "https://github.com/DenisSergeevitch/UFO-USA/blob/main/metadata/uap-csv.csv",
    "disclosure": "https://disclosurearchives.com/data",
}


def read_source(path, fields):
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        missing = set(fields) - set(reader.fieldnames or [])
        if missing:
            raise ValueError(f"{path.name} is missing columns {sorted(missing)}")
        rows = list(reader)
    if not rows:
        raise ValueError(f"{path.name} has no records")
    return rows


def civilian_counts(rows):
    counts, unrounded = Counter(), Counter()
    excluded = 0
    for row in rows:
        if row["country"].strip().lower() != "us":
            continue
        try:
            raw_date, raw_time = row["datetime"].split()
            observed = datetime.strptime(raw_date, "%m/%d/%Y").date()
            if not 2000 <= observed.year <= 2013:
                continue
            observed_time = datetime.strptime(raw_time, "%H:%M").time()
        except ValueError:
            excluded += 1
            continue
        key = (observed, observed_time.hour)
        counts[key] += 1
        if observed_time.minute != 0:
            unrounded[key] += 1
    if not counts:
        raise ValueError("No usable US records in the 2000–2013 analysis window")
    # Both views use the same US clock-time population, including DC and Puerto Rico.
    # Bit 0 excludes evening hours. Bit 1 excludes exact hours.
    days, annual = {}, {}
    years = range(2000, 2014)
    offsets = (-7, 0, 7)
    for month, day in NIGHT_DATES:
        key = f"{month}/{day}"
        dates = [[date(y, month, day) + timedelta(days=offset) for offset in offsets]
                 for y in years]
        days[key] = [
            [[sum(series[d, hour] for d in column) for hour in range(24)]
             for series in (counts, unrounded)]
            for column in zip(*dates)
        ]
        annual[key] = []
        for mask in range(4):
            series = unrounded if mask & 2 else counts
            stop = 20 if mask & 1 else 24
            triples = [[sum(series[d, hour] for hour in range(stop)) for d in row]
                       for row in dates]
            annual[key].append(triples)
    return {"days": days, "usableRows": sum(counts.values()),
            "excludedRows": excluded, "annual": annual}


def incident_gap(value):
    value = (value or "").strip()
    years = set(re.findall(r"\b(?:19|20)\d{2}\b", value))
    if len(years) == 1:
        year = int(years.pop())
    else:
        match = re.fullmatch(r"\d+/\d+/(\d\d)", value)
        if not match:
            return None
        year = int(match[1])
        year += 1900 if year > 26 else 2000
    return 2026 - year if year <= 2026 else None


def release_index(rows):
    if {row["Release Date"].strip() for row in rows} != {"5/8/26"}:
        raise ValueError("The PURSUE file must contain only the 8 May 2026 release")
    gaps = [incident_gap(row["Incident Date"]) for row in rows]
    counts = [list(pair) for pair in sorted(Counter(gap for gap in gaps if gap is not None).items())]
    if not counts:
        raise ValueError("The release index has no usable incident years")
    return {"rows": len(rows), "gapCounts": counts}


def release_timeline(rows):
    releases = {}
    for row in rows:
        match = re.match(r"PURSUE Release (\d+):", row["title"])
        if not match:
            continue
        number = int(match[1])
        count = re.search(r"(\d+) (?:more )?UAP files", row["title"])
        url = urlsplit(row["canonical_url"])
        if number in releases or not count or url.scheme != "https" or url.hostname != "disclosurearchives.com":
            raise ValueError(f"Unusable or duplicate metadata for PURSUE release {number}")
        releases[number] = [number, date.fromisoformat(row["event_date"]).isoformat(),
                            int(count[1]), row["canonical_url"]]
    if 1 not in releases:
        raise ValueError("Disclosure Archives is missing PURSUE Release 01")
    return [releases[number] for number in sorted(releases)]


def build(input_dir, retrieved):
    fields = {
        "nuforc": ("datetime", "country"),
        "pursue": ("Release Date", "Incident Date"),
        "disclosure": ("title", "event_date", "canonical_url"),
    }
    rows, metadata = {}, {}
    for source, columns in fields.items():
        path = input_dir / f"{source}.csv"
        rows[source] = read_source(path, columns)
        metadata[source] = {
            "url": SOURCES[source], "retrieved": retrieved, "inputRows": len(rows[source]),
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        }
    return {
        "schemaVersion": 1, "sources": metadata,
        "civilian": civilian_counts(rows["nuforc"]),
        "pursue": release_index(rows["pursue"]),
        "disclosure": {"releases": release_timeline(rows["disclosure"])},
        "aaro": {"url": AARO_URL, "through": "2024-10-10",
                 "outcomes": [["Balloons", 75], ["Drones / UAS", 16], ["Birds", 6],
                              ["Aircraft", 1], ["Satellites", 1], ["Other", 1]]},
    }


def validate_nights(civil):
    dates = {f"{m}/{d}" for m, d in NIGHT_DATES}
    if set(civil.get("annual", {})) != dates or set(civil.get("days", {})) != dates:
        raise ValueError("Night Shift dates are incomplete")
    for key in dates:
        days, annual = civil["days"][key], civil["annual"][key]
        if (len(days) != 3 or len(annual) != 4 or
                any(len(pair) != 2 or any(len(hours) != 24 for hours in pair) for pair in days)):
            raise ValueError(f"Incomplete Night Shift calendar for {key}")
        for mask, triples in enumerate(annual):
            if len(triples) != 14 or any(len(row) != 3 for row in triples):
                raise ValueError(f"Missing yearly data for {key}")
            stop = 20 if mask & 1 else 24
            for index, column in enumerate(zip(*triples)):
                if sum(column) != sum(days[index][mask >> 1][:stop]):
                    raise ValueError(f"Hourly and yearly counts disagree for {key}")


def write_snapshot(bundle, output):
    """Stage any edition, but protect the coupled public snapshots on replacement."""
    validate_nights(bundle["civilian"])
    published = Path(__file__).resolve().parents[1] / "data/signal-lab.json"
    if output.resolve() == published and published.exists():
        current = json.loads(published.read_text(encoding="utf-8"))
        for name, source in current["sources"].items():
            if source["sha256"] != bundle["sources"][name]["sha256"]:
                raise ValueError(f"Changed {name} input. Stage the new edition outside data/ for review.")
        for key in ("civilian", "disclosure", "pursue", "aaro"):
            if bundle[key] != current[key]:
                raise ValueError(f"Changed {key} results. Stage the new edition outside data/ for review.")
    payload = json.dumps(bundle, separators=(",", ":"), ensure_ascii=False) + "\n"
    with TemporaryDirectory(dir=output.parent) as work:
        temp = Path(work) / "snapshot.json"
        temp.write_text(payload, encoding="utf-8")
        temp.replace(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input_dir", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--retrieved", required=True, type=date.fromisoformat)
    args = parser.parse_args()
    bundle = build(args.input_dir, args.retrieved.isoformat())
    write_snapshot(bundle, args.output)
