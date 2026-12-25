# UFO Observatory

A standalone interactive dashboard with animated UFO silhouettes, rotating draggable globes, filters, focus views and a paginated archive. No build process, account, Tableau connection or API key required.

## Publish with GitHub Pages

1. Create a public repository named `ufo-observatory`.
2. Extract the ZIP locally. Upload its CONTENTS, keeping the `src`, `assets` and `data` folders intact. `index.html` must be at repository root. Do not upload the ZIP itself.
3. Commit the upload to the `main` branch.
4. Open repository Settings → Pages. Choose Source: Deploy from a branch; Branch: main; Folder: /(root); Save.
5. Wait for the Pages deployment to finish. Open the published URL shown in Settings → Pages.

If you upload through the browser, drag the `src`, `assets` and `data` folders together with `index.html`, `README.md` and `.nojekyll` onto the upload area. Some file pickers hide `.nojekyll`; the site also works without it because no build-specific paths are used.

## Data and privacy

The included CSV is a static copy of the supplied 100,000-row dataset. Uploading it to a public repository makes the CSV and dashboard publicly accessible. Data is processed in the visitor's browser; there is no backend, analytics, or Tableau login. Tableau changes do not automatically update this version. To update the data, replace `data/ufo_sightings_1900_2024.csv` with a file having the same columns. The app uses relative paths and works under a GitHub project URL.

## Local preview

Do not double-click index.html: browsers block local CSV fetches. If Python is installed, run `python -m http.server 8000` in this folder and open http://localhost:8000.

## Controls

- Drag the globe, pinch to zoom or use the + and − buttons. When the globe has keyboard focus, use the arrow keys to turn it, Space to toggle rotation, + and − to zoom and Home to reset.
- Choose **Explore Earth** from Overview, Archive or a shape’s focus panel. Select countries from the map or list. **View pair** brings both comparison countries into view. The initial comparison pairs the highest report count with a nearby country when possible. With a country filter applied, the explorer stays on that country.
- Choose **Play** to step through the filtered years, or months if a single year is selected. The chart shows the two countries on a common scale, with the selected period’s counts below. **All years** or **All months** restores totals. Playback is local to the explorer. Only the explicit country filter button changes the dashboard.
- Close the explorer with Escape or **Close**. It restores the previous zoom and orientation.
- Open shape cards or expand charts for focus mode. Escape closes a focus view.
- On Overview, choose **View scene** to expand the illustrated night sky. Use **Close** or Escape to return with your filters intact.
- The Motion control in either view pauses the scene, shapes and globes. Motion starts off when the browser requests reduced motion. The scene also pauses when it leaves the viewport.
- Archive displays 40 records per page, newest first, and supports all dashboard filters.

The mountain lake is an AI-generated illustration. The spacecraft, light and reflections are drawn in the browser. The scene is decorative and represents no specific report.

The map uses modern Natural Earth boundaries and NOAA ETOPO1 relief for geographic context. Borders remain fixed during playback. Markers identify countries because the CSV has no sighting coordinates. Lighting and atmospheric effects are illustrative. Report counts come from the Kaggle CSV alone. A zero means no matching rows in this file. Evidence flags and credibility scores are supplied dataset fields, not independent verification. Source descriptions repeat across the file.

Third-party notices are in `src/vendor/NOTICE.txt`.

## Phase 5.5 · Sample quality

Open **Data checks** above the filters in Overview or Archive. Counts use the full loaded CSV even when dashboard filters change. The sample is flagged as likely synthetic when at least 1,000 rows share one trimmed description and no dates fall after day 28. This is a screening heuristic. It cannot establish origin, and absence of the flag does not establish authenticity. The current file has 100,000 distinct IDs, one description and zero dates on days 29–31. IDs identify rows, not independent events.

The loader requires nonblank descriptions, unique trimmed IDs and valid YYYY-MM-DD calendar dates within 1900–2024. It checks score bounds, nonnegative durations and supported categories. The footer gives the local session opening time, not an update date. The public CSV download contains all rows.

## Data sources and interpretation

The original Observatory and Archive use the supplied Kaggle CSV. Its exact Kaggle listing and creator have not been verified. Every row shares the same description. Report counts describe this file, and should not be treated as estimates of real-world prevalence. The evidence KPI uses the selected country, shape and years as its denominator, before filtering by evidence flag.

Signal Lab is available from the main navigation. It uses separate sources for each experiment: aggregated NUFORC reports, PURSUE index metadata and the Disclosure Archives release timeline, and historical AARO closed-case percentages. Each experiment explains its source and denominator. See `tools/prepare_signal_lab.py` for the aggregate calculations.

## Browser regression checks

Install Playwright for Python, run `python -m playwright install chromium`, then run `python tests/test_observatory.py` from the project root. Set `UFO_CHROMIUM_PATH` to use an existing Chromium binary.

## Refresh the Signal Lab data

Signal Lab reads the versioned aggregate snapshot at `data/signal-lab.json`. It is served alongside the app and never requests data from upstream sources in the visitor's browser.

1. Obtain the three source CSVs listed under the lab's **Sources and snapshot quality**. Use the NUFORC scrubbed snapshot as `nuforc.csv`, the Release 01 PURSUE mirror as `pursue.csv`, and the Disclosure Archives event export as `disclosure.csv`. Keep these files outside the repo.
2. Run `python tools/prepare_signal_lab.py /path/to/input-folder data/signal-lab.json --retrieved YYYY-MM-DD` using the date you obtained the inputs. The script uses the Python standard library.
3. Review changes in row counts, available dates and release numbers before committing. The snapshot records the input hashes. The AARO closed-case percentages are a transcription of the historical chart ending on 10 October 2024.

Civilian counts, document-index rows, editorial release totals and official closed cases have different units and coverage. The experiments keep their populations separate. The public snapshot includes no civilian record text, names or coordinates.

## PURSUE Release 01

Open **Explore release** on Overview or **PURSUE files** inside Explore Earth. This is an independent snapshot of the 8 May 2026 release. The CSV filters, comparisons and timeline continue to use the Kaggle file.

- The [official portal](https://www.war.gov/UFO/release/01/) provides the original material. The searchable metadata uses the [Release 01 CSV mirror](https://github.com/DenisSergeevitch/UFO-USA/blob/main/metadata/uap-csv.csv), SHA-256 `43297d1cf176869a7bcd10613ba926aedf16863c1ea6e7a9497ae2e5f47762fa`, also used in Signal Lab. There are 120 PDF rows, 14 images and 28 media rows, including one NASA audio excerpt. Each row represents a file. A single event can have multiple files.
- PDF/image links and DVIDS IDs come from the index. Serial 153 has a malformed URL and links to the official index instead. External destinations can change. Blank agencies remain unlisted. Original captions and date strings can contain errors. This snapshot does not refresh automatically.
- Seven locality references come from the independent COMETA report in the NASA collection, sections 2.1, 2.3, 2.5, 3.1, 4.1, 4.3 and 4.4. Detroit comes from the indexed location of FBI Serial 844. These are context for reading, not coordinates of observed objects. Inclusion in an archive does not establish the validity of a claim.
- Town centres and nearby place names are derived from [GeoNames](https://www.geonames.org/) via cities.json 1.1.67 under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Surrounding towns are sampled for legibility. The offline local map uses east and north distances from the selected town centre, approximated at that latitude. The circles indicate distance only.
- The Streets control requests an [OpenStreetMap](https://www.openstreetmap.org/copyright) frame around the selected locality. It requires a network connection. The index, globe and town maps work offline in the self-contained preview. Media and documents remain on their source sites.

## Greer reading room

Choose **Explore** on Overview, then **Greer library**. The [public library](https://drstevengreer.com/document-library/) listed 150 distinct IDs on 25 December 2026. The snapshot indexes the visible category and ID fields only. It excludes document bodies and the separate full archive. Eight listings have one of three incident categories. The other 142 entries include 80 with no displayed category. A blank category does not establish what a document contains.

The case cards link to the catalog and its entries. The [UK National Archives transcript](https://cdn.nationalarchives.gov.uk/documents/ufo-transcript-aug-09.pdf) and [FBI explanation](https://www.fbi.gov/news/stories/ufos-and-the-guy-hottel-memo) provide additional context. The Hottel memo is an extra reading example from the uncategorized listings. The private collection never contributes observations or coordinates to either the Kaggle or PURSUE views. Links require an internet connection.
