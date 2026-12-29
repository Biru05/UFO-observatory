# UFO Observatory

A standalone interactive dashboard with animated UFO silhouettes, rotating draggable globes, filters, focus views and a paginated archive. No build process, account, Tableau connection or API key required.

## Credits, resources and acknowledgements

The **Credits & acknowledgements** footer links to the source websites. See the [credits page](credits.html) for the full directory. The **Historical reports** tab uses the existing 2000–2013 summaries. The practice link opens the Kaggle dataset directory because the exact listing is unverified. The directory is static and uses native disclosure controls. Search runs on the page. Opening it in a new tab preserves the dashboard. For the audit and publication decisions, see [ATTRIBUTION.md](ATTRIBUTION.md). This independent, non-commercial portfolio project is for education, experimentation and technical exploration. No commercial exploitation is intended.

**Rights review pending.** NUFORC restricts redistribution. The permitted scope of the historical summaries needs written clarification. See the [attribution register](ATTRIBUTION.md) before sharing the build or its data.

## Phase 19.1 · Accessibility and provenance

- Header controls wrap when the text size increases. Classifications uses second-level headings for each shape. Diagram and sky resizing waits for the next animation frame to avoid changing layout while the browser is delivering resize notifications.
- In **Local CSV**, open the Reports guide to see the median for the selected records. Missing, non-positive and invalid durations are excluded from that calculation. Public reports retain the peak-year guide.
- The Credits directory searches labels, source categories and URLs. Changing category counts cannot introduce matches. **About this data** shows the source notes and terms without changing filters.
- **Practice data** opens the original 100,000 records on demand. The public snapshot contains the chart and archive fields. The original CSV, descriptions and airport distances are omitted. The source licence is still unverified.
- The browser checks the snapshot digest and row count. Switching sources retains filters and archive position. Use **Open CSV** for a separate authorised file. Rebuild the snapshot with `python tools/prepare_practice.py /path/to/original.csv`.
- The automated browser tests generate fictional input in memory and pin that fixture only for their test pages. Production rejects the fixture. Test data never replaces the original practice file in the dashboard.

## Guided analytics and contextual help

Select **Guide** on the dashboard or in Signal Lab for an optional tour of the current view. Hover over an information icon or tab to it for a short explanation. Tap it or press Enter for reading instructions and a small experiment. Expand **What to keep in mind** for a worked example or a limitation.

The guide uses visible chart values and leaves filters, archive pages and experiment settings alone. Close it before trying a suggested change. Escape dismisses a tooltip or the guide and leaves the underlying explorer available. No account, tracking or local storage is required.

### Phase 18.1

Coverage shows the all-country denominator alongside the ring. Its suggested action follows the selected country. What If opens with the full July totals and no exclusions. Select July across the US to apply the two-exclusion example. Clear exclusions to see July in first place, exclude July 4 to see third place, then exclude evenings to see seventh. Help follows the active rules, including on shared links.

Opening help pauses Time Machine and its globe. Select Play to resume. Disclosed explains file batches, while Observed and Posted explain report dates. In the practice sample, open a shape for a separate two-step tour of its timeline and countries. Heading names and help controls are separate for keyboard and screen reader navigation.

When adding a chart, pass a topic key to the panel renderer or mark its Signal Lab heading with `data-guide`. The topic stays attached when a caption or panel order changes. Night Shift also validates the overlap of both exclusions for each year and comparison day.

Run `python tests/test_guide.py` with Playwright Chromium for targeted checks. The browser workflow also runs them in Firefox and WebKit.

## Phase 17.1 · Corrective hardening

- In **Night Shift**, the year buttons keep their focus and use the current date and time exclusions. For August 8 with both exclusions, 2010 shows 2 reports against a nearby mean of 3.5.
- **Practice data** checks the local file against the release digest and 100,000-row count in `src/csv-engine.js`. Failed checks preserve the current selection. NUFORC-format imports use their own schema validation.
- Shape details use the same calculation version as the filtered dashboard. If processing pauses, a closed or superseded dialog cannot display stale totals.
- Run `python tests/test_phase171.py` for the offline refresh checks. The release suite runs 224 year selections on each Lab entry point in Chromium, Firefox and WebKit. Chromium also checks incomplete and altered sample files, retry, all five shape cards during slow calculation, and closing and reopening a card.

## Phase 17 · Production hardening and final assessment

- Shared Signal Lab links open directly. Night Shift leaves the mountain scene and Earth images unloaded until you return to Overview. Map experiments can still request the globe.
- Public data requests have a 30-second deadline including body reads. Retry keeps the selected experiment. A missing entry script leaves an HTML reload link on both entry points.
- Night Shift checks 48 hourly totals against 14 annual records each, including exclusion subsets. Closed cases checks the structure and bounds of the percentages. Inconsistent snapshots offer a retry before rendering.
- Changing practice filters clears previous values while new results are pending. A failed calculation offers a retry.
- Run `python tests/test_production.py` with Playwright Chromium for the release checks. Use `firefox` or `webkit` as the first argument for the cold launch and mobile smoke tests. Run the full browser suite for the remaining regressions. Engine tests do not establish physical device performance.

## Phase 16 · Cinematic refinement and materials

The release proceeds directly from Phase 13. Statistical anomaly detection and the investigation workspace remain deferred. No data, attribution, filter or calculation changes are included.

- **View scene** opens the mountain lake. Toggle **Aurora** independently of **Motion**. The choice follows the scene back to Overview until reload. Escape returns focus to the launch button. The illustration is decorative and does not represent a report.
- **Compact view** hides the illustration on Overview. Archive and Classifications keep their headings. Returning to Overview restores the compact layout.
- The dashboard and both Signal Lab entry points share a glass treatment and short heading transitions. Reduced motion starts with a still scene. A smaller canvas budget, cached sky texture and lighter panel effects limit work on small screens.
- Run `python tests/test_presentation.py` with Playwright Chromium to check ten layout widths, still lighting, focus, compact navigation and the return trip from What if? The browser workflow includes these checks.

## Phase 13 · Counterfactual Observatory

Open **Signal Lab → What if?** from either entry point, or go directly to `#counterfactual`. The opening map shows July across the US before any exclusions. The terrain preview and interactive globe share one projection, with circles drawn from the active counts. Select July across the US to check whether July still leads after removing July 4 and evenings. The experiment uses the same 50,835 NUFORC reports, 50 states and 2000–2013 observation dates as Pattern radar. Dashboard filters, uploaded reports and the practice sample stay separate.

| US selection | July reports | July rank | Leading month |
| --- | ---: | ---: | --- |
| Original | 6,014 | 1 | July · 6,014 |
| Without July 4 | 5,066 | 3 | August · 5,459 |
| Without evenings | 2,231 | 7 | November · 2,929 |
| Without July 4 and evenings | 2,099 | 7 | November · 2,929 |

- **Combine exclusions.** July 4 removes every occurrence of that calendar date. Evening removes remaining reports recorded from 20:00 through 23:59, leaving 24:00 outside that window. Of the 3,783 July evening reports, 816 occurred on July 4. Removing 948 July 4 reports and then 2,967 remaining evening reports avoids double counting.
- **Test concentrated dates.** For each state and calendar month, remove the single busiest remaining observation date across all 14 years if it has at least two reports. Only the earliest tied date is removed. This uses the peak matching the active time band and holiday rule. National totals sum the 50 state results, so the dates can differ by state. Try `#counterfactual?state=IL&month=10&omit=peaks`. October in Illinois falls from 249 to 182 after removing 67 reports on 31 October 2004. Excluding evenings first changes the peak to 1 October 2005.
- **Explore.** Select a month with the chart, arrow keys or month menu. The original outline and adjusted fill use the same zero baseline. Select a state on the globe, in the location menu or in the accessible table. Circle area represents reports on a fixed scale. Orbit is opt-in. System reduced motion disables automatic transitions. Select any of the eight scenarios or clear all exclusions. Copy scenario link saves only public settings.
- **Interpretation.** Each rank is one plus the number of months with more reports. Counts pool 14 years and do not adjust for month length or exposure. These comparisons describe sensitivity to exclusions. They cannot attribute reports to fireworks, establish a cause, identify objects or count distinct events.
- **Verification.** The calculator reuses the digest-checked Pattern radar monthly and peak aggregates. Run `python tests/test_counterfactual.py` with Playwright Chromium. The Signal Lab suite also runs these checks, including 4,896 independent comparisons of state and national results, late loads, link restoration, map failure, ties, keyboard selection and compact layouts.

## Phase 12.6 · Reliable results and shared investigations

- **Practice data** associates the Overview, Archive and Atlas totals with the active filters. An interrupted calculation restarts on return. Timeline and score labels adapt to the width of the chart. Drag the timeline slider for exact values.
- **Time Machine** keeps the Observed posting window in shared links. Try `#time-machine?clock=observed&state=US&year=2009&window=120` for 3,386 reports posted within 120 days. Reset returns to 30 days and 1,580 reports. Older links without a window use 30 days.
- **Constellation** retains the requested investigation while assets load or retry. Open `#constellation?focus=issuer-department-of-war&links=sources&view=list` and search connections for PR31. Public lists show 20 connections per page. The graph still shows four or eight. The rule counts cover the full set. Search text stays off the URL. Select a row to share the record or switch to its graph page.
- **Source review** covers Release 01 entries 159–161. September 2023 FBI serials 3, 4 and 5 point to filenames numbered 5, 3 and 4 respectively. The release browser and Constellation show warnings and link to the release index while the original paths remain in the snapshot. Verify each document heading before restoring direct links.
- **Source pairing** follows the [Release 01 metadata mirror](https://github.com/DenisSergeevitch/UFO-USA/blob/main/metadata/uap-csv.csv). The PDF Pairing field on PR20 names D12. The PDFs are separate. PR20 names Kuwait in the title and Iraq in its indexed location. The explicit pairing replaces one broad area comparison.
- **Monthly shares** are checked against 81 state-month totals pinned from Time Machine. Run `python scripts/constellation.py --months` to regenerate the reference in `src/evidence-index.js` after a reviewed data update. A mismatch prevents display and offers a retry.

## Evidence Constellation

Open **Signal Lab → Constellation** or use `#constellation`. Start with **Syria · video & PDF**, then **Compare rules**. Six entries point to one mission PDF. Under Sources only you can reach 82 other records. Removing agency and catalogue links leaves five. The extra 77 come from a shared index. The graph cannot determine whether the witnesses or observations are independent.

| Rule | What stays visible | Links | Separate groups |
| --- | --- | ---: | ---: |
| All links | Everything, including 447 dotted matches on indexed area and agency | 1,039 | 37 |
| Focused (default) | Source links, 17 shared topics and 251 NUFORC pattern comparisons | 592 | 37 |
| Sources only | 21 references, one explicit pairing, 28 pairs sharing a PDF, 106 monthly totals and 168 index memberships | 324 | 94 |
| Sources without indexes (diagnostic) | Source links after removing the 168 index memberships | 156 | 246 |

- **Compare rules** counts each reachable entry once. Direct means one link from the centre. Indirect means the shortest path takes two or more links. Totals exclude the centre. Separate groups are connected components across the whole catalogue, including entries with no links. Removing a shortcut can make a direct neighbour indirect. An unchanged reach count can hide this change.
- **Trace path** uses the fewest links under the selected rule. Try tracing Newfoundland to Tehran and switch to Sources only. A shared flight-crew topic is a research lead. Where a source path exists, the result checks whether it requires a shared index. A dotted link uses an area field that can cover a region as large as the Pacific Ocean.
- **Browse** with the five investigations, mobile menu, search, keyboard or list view. Back and the trail return to previous centres under the current rule. Reset view restores Newfoundland in Focused. Public links preserve the rule, centre, selection and list or graph view. Older links selecting an area match open in All links with an explanation. Private comparisons have no sharing controls or history entries in the URL.
- **Coverage** includes all 162 PURSUE Release 01 entries, selected case files, archive guides and historical civilian groups. Four entries without a listed issuer remain searchable under “Agency unlisted”. The previous placeholder node and its four artificial links were removed. The 388 entries represent a mixture of cases, files, indexes and aggregates. They cannot be counted as incidents.
- **Repeated PDFs** are grouped by identical release paths. Nine shared paths cover 24 entries. Two links to a document do not count as two documents. Separate videos can cite the same PDF. Matching paths cannot detect copies at different URLs.
- **Loading** starts when you open Constellation or request a local comparison. Only public mode needs the grouped report data. A failed download or mismatched snapshot offers a retry. Per-rule adjacency and component sizes are cached. Search renders 24 matches per batch. The diagram pauses outside the viewport and supports reduced motion.
- **Civilian groups** use 50,835 NUFORC reports in the 50 US states from 2000 through 2013. The display threshold of four or more reports per recorded date, state and shape retains 106 groups covering 594 reports. Groups connect to the full monthly state total in Time Machine. Two groups are compared when they share a date, or when a specific shape matches and they share a state or fall within seven days. Other, Unknown and Unspecified are excluded from shape matching. These are exploratory rules. The threshold is independent of the statistical tests in Pattern radar.
- **Private files** stay separate. Import a CSV and select **Archive → Connect** on a row. Only filtered rows within 30 calendar days that share a specific shape or fall within 50 km using two atlas-checked coordinate pairs qualify. A comparison scans the current selection. No private rows enter the public graph, history or links. The practice demonstration sample is excluded.

To reproduce the public counts, run `python scripts/constellation.py /path/to/scrubbed.csv` using the same historical NUFORC file as Time Machine and compare stdout with `src/report-groups.js`. The generator checks the input digest and takes monthly denominators from the existing timeline. Run `python tests/test_constellation.py` with Playwright Chromium, or run the Signal Lab suite in `tests/test_radar.py`.

## Phase 11.5 · Reading the timeline

- **Posted** shows the number of posting dates and the share of reports on the busiest one. The national result pools reports by date before finding the maximum. December 2009 has 1,169 postings on one date. A period with no postings has no busiest-day share.
- **Observed → How long until posting?** compares this period with the same period one year earlier. Select a 30, 60, 90 or 120 day window. All observations have at least 120 days before 8 May 2014. A warning identifies reports with less than 365 days of follow-up. The lag includes both submission and publication time.
- **Night Shift → Does it repeat?** shows how often the date beats the mean of the two nearby weekdays. Select a year to read the counts. Up, down and equal signs indicate above, below and tied. Both checkboxes update all 14 years. With July 4 selected, 14 years fall above the comparison, or 11 after applying both exclusions. These are descriptive comparisons.
- **Fit 50** includes Alaska and Hawaii. Recenter restores the starting camera or centres the selected state. The hover label follows the current frame. Playback controls now sit below the readout at all widths.
- Signal Lab retains a pending shared view across tab switches and keeps civilian selections while exploring releases. Unavailable dates show a coverage message. Release metadata is checked against the current nine-entry inventory in `src/signal-lab.js`. If a release fails verification, both release displays offer a fresh request and civilian playback remains available.

## Phase 11 · Historical Time Machine

Open **Signal Lab → Time Machine**, follow the replay link in the NUFORC Overview timeline, or use `#time-machine`. The player starts paused. Choose a state, year or month, use the scrubber, or play at half, normal or double speed. Switch between three timelines.

- **Observed** groups the same 50,835 reports as Pattern radar by reported observation date in 2000–2013.
- **Posted** groups those reports by the archive’s posting date. The final 542 postings fall in 2014 through 8 May. That partial year has no observation coverage in this cohort. A posting count excludes reports whose observations fall outside the study.
- **Disclosed** follows nine 2026 PURSUE releases in the bundled Disclosure Archives snapshot. Its 602 listed files are independent of NUFORC report totals. Release 01 has 158 files in that catalogue and 162 entries in the separate index used in the reading room. These are separate inventories. There is no incident-level join.

Try **December 2009 · Posting surge**. Of 1,169 reports posted in December, 65 describe observations in December and 1,104 describe earlier observations. Switching to Observed shows the 206 reports dated to December, including 141 posted later. The same-period categories compare calendar periods. **How long until posting?** groups elapsed days separately, which can include time before submission as well as processing. No mechanism or cause is inferred.

Circle area represents counts on one scale for all states and both clocks at a given time interval. Locations are schematic state label positions. Drag, zoom, orbit or recenter the globe. The state list includes all 50 states even when the camera hides some markers. Selecting a state filters the bar chart and readout and highlights that state on the comparison map. The chart scale stays fixed across playback for the chosen state and interval. Zero counts and dates outside coverage are distinguished in the bar labels.

Copy view link saves the active public timeline, period and state or release in the URL fragment. Playback and orbit pause on exit. The main dashboard can open Archive trails and return to the same period. The standalone Signal Lab omits that embedded archive shortcut. No private file, filter or filename enters the replay.

### Reproduce the timeline

Run `python scripts/time_machine.py /path/to/scrubbed.csv /tmp/signal-lab.json > /tmp/time-machine.json` from the root with the same pinned source as Radar. Compare both outputs with `data/time-machine.json` and `data/signal-lab.json`. The optional second argument writes Night Shift annual groups in the order all hours, excluding evenings, excluding exact hours, then both exclusions. Each yearly triple holds the week before, chosen date and week after. The generator checks each state’s monthly observations against the approved annual series in `data/persistence.json`. The result contains aggregate counts and coverage metadata only. Review intentional changes and update the matching fetch integrity digest in `src/time-machine.js`. Run `python tests/test_time_machine.py` with Playwright and Chromium. The existing Signal Lab test command also runs these checks.

## Phase 10.5 · How often does a pattern repeat?

In **Signal Lab → Pattern radar**, select **Illinois in October** and choose **Compare without this date**. The 249 October reports include 67 on 31 October 2004. Six of 14 years were above the equal daily benchmark. Excluding those reports and one calendar day changes the ratio from 1.44× to 1.09×. This is a descriptive sensitivity check selected after seeing the data. The original test and multiple-testing correction remain visible and unchanged.

- The annual chart recomputes the selected benchmark for each year. The two seven-year ratios pool the reports within each period. A year without an eligible total is omitted from the count of years above expectation. Open the monthly and yearly tables for exact counts. On very narrow devices, the state tiles reflow into a list and the months into two rows.
- The busiest date is the earliest of any tied dates, with the number of ties shown. A peak requires at least two reports on the same date. No single-report date is shown. For the peer benchmark, the selected day is removed from both the state and the other 49 states. With July 4 omitted, all of these calculations exclude that day before the comparison.
- Select a state to enable the other-states comparison. The national view uses the calendar model. **Copy view link** encodes only the public state, month, benchmark, recorded time, July 4 setting and peak comparison in the URL fragment. A reload restores that selection. Dashboard imports and filenames stay out of the link.
- Archive trails groups four-digit matches by catalogue identifier and date coverage. Try **1948** for the Rendlesham catalogue number and four collection spans, or **0706** for the Rice collection.

The extra aggregate is loaded only with Radar. Each time band in `data/persistence.json` stores 12 monthly entries and a thirteenth for July excluding July 4. Entries contain 14 counts and either a null peak or the peak date, local count, tie count and nationwide count on that date. The nationwide count permits removal of the same date from peer reports. No complete daily series, narratives or coordinates are included.

## Phase 10 · Pattern radar

Open **Signal Lab → Pattern radar**, use the invitation below the NUFORC Overview charts, or open `#pattern-radar` directly. The fixed study covers 50,835 reports in the 50 states in 2000–2013. It excludes seven DC and seven Puerto Rico rows from the 50,849 US-coded reports. No Practice sample, local import, witness text or individual report coordinates enter this panel.

**Try the July question.** Keep all 50 states selected. Compare 6,014 July reports with an equal daily rate, then exclude evenings and omit July 4. Click the state tiles, month bars, or use the location and month selectors. Try Washington in July or Florida in December to compare a state with the other 49. Inspect test shows the calculation and the underlying counts. Diamonds flag adjusted results. State positions are schematic and colours encode proportional departures from expected counts with a limit of ±60%.

**Models and limits**

- The calendar model conditions on each location’s count and uses eligible month days divided by all eligible days. Four leap days are included. Omitting July 4 removes the date in each of 14 years and recalculates the denominator. Tests are two-sided exact binomial.
- The peer model multiplies the state total by the selected month’s share of pooled reports in the other 49 states. It applies a two-sided Fisher exact test to the state versus the rest and the month versus the rest. Reporting volumes weight the pooled share. The tiles reveal geographic concentrations. There is no formal spatial cluster test.
- The recorded evening window is 20:00–23:59. The Overview convention keeps 24:00 outside the window. Each result has an unadjusted Wilson 95% interval for the selected month share. Holm adjustment covers (51 calendar + 50 peer locations) × 12 months × 3 time bands × 2 holiday choices = 7,272 tests. The threshold is .05. Calendar and peer models are exploratory. Repeated reports, shared events and changes in reporting behaviour can undermine independence. Counts cannot establish cause, object identity or population risk.

**Rebuild and verify**

Use the authorised historical NUFORC input specified below. The generator checks its SHA-256 against the existing snapshot. With Python 3.12 and SciPy 1.17.0, run `python scripts/patterns.py /path/to/scrubbed.csv /tmp/persistence.json > /tmp/patterns.json`. Compare both outputs with the corresponding files in `data/`. Browser fetch integrity checks and the offline suite verify both approved files. For an intentional snapshot change, review the regenerated files and update their base64 SHA-256 digests in `src/patterns.js` together. The static site requires no Python service. Run `python tests/test_patterns.py` for independent probability enumeration and `python tests/test_radar.py` for Chromium interaction, navigation, data failure and recovery tests.

## Archive trails · Source library

Open Archive in NUFORC and select **Archive trails**, or choose the same tab from the Overview source library. Search by title, place, identifier or a four-digit year inside a listed span. **Compare Haines** opens two collections with overlapping dates. A span represents catalogue coverage or the stated example date. It cannot establish a continuous series of events. None of these references enter Pattern radar or reporting totals.

- [The National Archives · UFO reports](https://www.nationalarchives.gov.uk/explore-the-collection/explore-by-time-period/postwar/ufo-reports/) supplies five catalogue examples including the Rendlesham account, a civil aviation form, correspondence on Belgium, a letter and illustrated claims. Text fragments target the relevant headings where supported. The reference numbers work independently of those links.
- [Bemidji State University · UFOArchives](https://libguides.bemidjistate.edu/ufoarchives) is a discovery guide. Five selected holdings are linked to their own institutional descriptions or finding aids. Access arrangements vary. These are catalogue summaries, without copies of personal papers or witness accounts.

## Phase 9.6 · Data integrity and mobile controls

- **Local imports** check the number of fields before assigning columns. Open About this data for the excluded data row numbers (starting at 1 after the header). Quoted commas and blank fields are supported. All shapes clears the filter even if a shape is literally named All.
- **My cities** holds a possible country conflict when a same-name city in a different country is within 15 km and no same-name candidate in the recorded country is within 25 km. These distances allow for city-centre offsets and nearby names across borders. They cannot establish country boundaries. Archive retains the original report. Reports still aggregates the supplied country code.
- **Signal Lab** checks incident counts before displaying date percentages. Night shift offers previous and next hour controls, direct selection and keyboard navigation with arrows, Home and End. In short landscape views Atlas puts search beside the globe.
- **Browser checks** run on pull requests into main. Run python tests/test_phase96.py from the repository root for the local import fixtures, three landscape sizes, invalid and undated snapshots, 63 public filter combinations and ten intercepted retries.


## Phase 9.5 · Atlas performance and mobile controls

Open **Atlas** and choose a rendering mode beside Close. The mode lasts until the Atlas closes. Changing it preserves the selected place, filters, camera position and zoom.

| Mode | How the Atlas draws |
| --- | --- |
| Auto (default) | Adapts the moving globe to recent drawing time. Limits peak resolution on devices reporting fewer cores or less memory. |
| Saver | Uses a smaller canvas budget, slower automatic rotation updates and no background refinement. |
| Detail | Uses a larger moving globe and requests the sharpest available static relief after movement ends. |

Rendering modes change the display only. They cannot improve geographic precision, add new terrain or change the number of reports. The motion switch works independently.

**On a phone**, use the arrows above the globe to change places. Tap the place name to open its details, the magnifying glass to jump to search or **↑ Map** to return. Drag to move, pinch to zoom and tap a pin to select it. When touch areas overlap the closest hit wins. You can also select a place by name in the list. A cancelled gesture clears its active pointer.

**Rendering and privacy.** While moving, the Atlas projects a smaller preview and draws the markers independently. After 110 ms at rest, supported browsers can refine the globe in a dedicated worker using the same projection. The worker receives the bundled base map, camera geometry and a region colour selection. It receives no imported file, report list or witness text. Results from outdated views are discarded. If workers or OffscreenCanvas are unavailable the Atlas draws locally at a capped resolution. Rendering pauses when the map scrolls out of view, the document is hidden or Streets covers the map. Closing Atlas releases the worker and cached bitmap.

**Regression checks.** Run `python tests/test_observatory.py` with Playwright and Chromium, and `python tests/test_sources.py` for offline link inventory checks. To use a custom executable, set `UFO_CHROMIUM_PATH`. The quality tests exercise background rendering and a simulated browser without workers. The mobile checks cover selection, search, keyboard return and narrow screens.

## Phase 9 · Cinematic Earth and continuous geographic zoom

Open **Atlas**, leave **Tehran** selected and choose **City**. The camera follows a great-circle path to the selected town and changes magnification on a logarithmic scale. Choose **Next place** to pull back, turn toward the next town and return to the same scale. **Globe** returns to orbit.

- **Explore the scale.** Drag the slider, pinch, use the mouse wheel or press + and − on the map. Use the slider’s arrow keys for smaller steps, or Home and End for the limits. The camera centres on the selected place as you move in. Above the local view, the readout shows camera coordinates and magnification. At local scales it shows the outer ring radius in kilometres. Each of the four rings adds one quarter of that radius.
- **Read the map.** The global relief blends into a north-up distance plot. Eight case places also have shaded terrain near the centre. Blue dots represent nearby reference places in the case layer. The gold diamond marks the selected town or reference location. Lighting is illustrative and pulses highlight a selection. They carry no time, probability or event information. Local labels are sampled for clarity.
- **Respect geographic precision.** Region and City start at 50 km and 15 km. The minimum offline radius is 5 km. The Reports layer stops at 6× without distributing a country total to cities. World cities and My cities use distance plots. Private rows stay on the device. Streets requires a separate choice and an internet connection for an eligible public place.
- **Control motion.** Atlas starts with the dashboard motion setting. The switch beside the slider controls the open Atlas. With motion off, preset changes apply immediately and selection effects stop. Manual rotation remains available. Enabling system reduced motion stops the active flight at its destination. Rendering uses a lower detail budget while moving, restores detail at rest and pauses frame requests in hidden tabs.

To check the interaction, run `python tests/test_observatory.py` with Playwright and Chromium available. The suite covers immediate input, zoom across map scales, a change of destination, interrupted flight, mobile layout, report limits, missing assets and reduced motion.

## Phase 8.6 · Keep an investigation open

- **Signal Lab** opens in the same tab. Use the return link or browser Back to resume public filters, an open local file and the current Archive page. The Lab uses its own public snapshot. Reloading the page or selecting **Forget CSV** clears the local investigation.
- **Why the US totals differ**. Overview includes 50,849 US rows. Night Shift uses 50,530 with usable clock times. It excludes 319, including entries marked 24:00. Overview retains those entries on the recorded date outside the evening interval.
- **CSV loading**. A temporary Web Worker parses and checks the sample or local file, then sends batches of up to 2,000 rows to the dashboard. Progress appears during loading. If workers are unavailable the browser runs the same parser on the main thread. Large files can take longer and temporarily reduce responsiveness.
- **Small screens**. Reports and Mapped appear above Field Notes at widths up to 700 px.

### Source checks

Run `python3 scripts/check_sources.py --list` for the offline inventory, `python3 tests/test_sources.py` for offline tests or `python3 scripts/check_sources.py` to check all public links using curl. Add `--limit 16` to sample across hosts. No imported data or visitor coordinates enter these requests. The GitHub Actions workflow runs monthly on the default branch when Actions is enabled. It also supports manual dispatch. Inspect the run summary for links needing review.

Only a 404 or 410 confirmed by a second request counts as missing and fails the link check. Timeouts, rate limits and blocked automated requests need manual review. An HTTP success cannot verify document contents or video playback.

## Phase 8.5 · Location checks and navigation

- **Reports** reflects pending and completed calculations on imported practice data. A pending calculation never displays a zero total.
- **World cities** accepts region names and numeric GeoNames IDs. Try **Sakai** and compare Osaka, Fukui, Ibaraki and Tokyo. Names shared within a country have identifiers in the results. The selected entry shows coordinates. Administrative names are available for 34,202 of the 34,313 entries. The remainder use available codes or country names.
- **View source** opens above the Atlas. Use **Back to Atlas** or Escape to return to the selected case, search and map. Another Escape closes the Atlas. Keyboard pagination moves focus into the updated list or table.
- **Local CSV** coverage has two measures. Reports uses the recorded country code. My cities uses a city name and coordinates. A row can qualify for either, both or neither. The Archive shows a **City check** for every valid local row.
- **City matching**. The screen rejects invalid coordinates and the zero pair. When the city and country match GeoNames, the nearest candidate must be within 100 km. Known regions restrict the match. If the closest candidate in that region is over 5 km farther away than the nearest candidate overall, the row gets flagged. A distance gap under 2 km between eligible candidates also requires review. Conflicting and ambiguous rows stay in Archive and off the local map. Missing reference data, unknown names and unrecognized region labels leave otherwise usable coordinates unverified. These thresholds help spot discrepancies and cannot establish an incident location.
- The web app loads a static public index when checking a file with coordinates. The imported fields stay in memory. The standalone preview embeds the index.

To recreate the index with the matching GeoNames files, run `python scripts/atlas_index.py cities15000.zip admin1CodesASCII.txt assets/atlas/cities.bin`. The source links are in `src/vendor/NOTICE.txt`. Newer snapshots may change the counts.

## Phase 8 · Earth Atlas

Choose **Atlas** next to Overview. Drag the globe, pinch or scroll to zoom, or focus the map and use the arrow keys, +, −, Home and Space. **Region** and **City** centre on a place with 50 km and 15 km outer rings. The north-up plot pans and zooms down to a 5 km outer ring. **Globe** returns to orbit. Escape closes the Atlas. Camera flights respect reduced motion.

- **Case places** opens on Tehran. Eight named places in the PURSUE Release 01 selection have shaded relief and nearby place labels. A marker can refer to a town, station or observer. It cannot establish a precise flight path or incident location. **View source** opens the corresponding release entry. The maps show modern terrain and generalized geographic features.
- **Reports** carries the current source and filters into a country view. Of the 62,566 public reports, 55,410 have a mapped country. The other 7,156 remain in the denominator. **Browse cities** opens the reference index limited to that country. No national totals are allocated to cities. **Filter dashboard** explicitly applies a country selection.
- **World cities** searches 34,313 reference places and shows neighbouring names by distance. Try Noida, then select **City**. City markers provide context only. The list covers all matches even when the globe limits overlapping markers. **Streets** and the street map link request a public location from OpenStreetMap only after selection. Street maps require internet access.
- **My cities** appears only for a local file. Add optional decimal latitude and longitude columns to the scrubbed format. Valid latitudes are −90 to 90 and longitudes are −180 to 180. The app groups matched rows by GeoNames ID and unverified rows by country code, state and city. It starts another group when a point is over 20 km from every existing group anchor for that identity. The first filtered point anchors each group, so order and filters can affect grouping. Centres use the median on each axis rounded to 0.01°. Empty city names and missing or invalid coordinates are excluded from this layer. They remain in the local archive if their timestamps are valid. Coordinates stay in memory on the device. No street requests are available in this layer.

The Atlas reads its own static assets on demand. Serve the project over HTTP and preserve the assets/atlas directory. The compressed city index uses the browser's DecompressionStream API. The index and terrain are independent of the reporting pipeline. If a terrain image is unavailable, distance rings and place labels still work.

### Map data

The city index is a gzip-compressed JSON array derived from GeoNames cities15000. Each row contains the place name, country code, first administrative code, latitude, longitude, GeoNames ID and administrative name. The source rows were sorted by population and coordinates rounded to four decimal places. The eight WebP images follow the order of release01.places. Each covers a 180 km square centred on its town, with a local equirectangular scale of 111.195 km per degree of latitude and a cosine adjustment for longitude. The images combine Mapzen Terrarium elevation tiles at zoom 9 with Natural Earth 1:10m layers. Geographic labels and surfaces are approximate. See src/vendor/NOTICE.txt and **Map sources & precision** for credits.

## Phase 7 · Explore the Overview

The default scene can be collapsed with **Compact view**. **Show scene** restores the illustration without changing the selected source or filters. At narrow widths, the public Overview shows a summary of its filters. Expand **Filters** to edit them.

### Field notes

- **Evening** compares the percentage of reports at 20:00–23:59 with the four-hour window's 16.7% share of the day. The two arcs use a common 0–100% scale. The denominator includes every hour in the selected period, country and shape. Clock time is used as recorded. This comparison does not measure hours of darkness, exposure or the probability of seeing an object.
- **Exclude evenings** updates the filters, metrics, timeline, globe and Archive. **Restore all hours** reverses it. With all hours selected, the dashed timeline shows the counterfactual counts. In a restricted time window it shows the all-hours reference. Drag the slider or use its arrow keys to compare both counts for the same period. Peak comparisons handle tied maxima and empty selections. One-year local files use calendar months.
- Try all countries, then UK, for 2000–2013. Excluding evenings leaves 2012 in the lead overall but moves the UK's peak from 2009 to 2006. These are reporting patterns within a historical file.
- **Coverage** deliberately uses all countries for the current hours, period and shape. **Inspect unmapped** selects rows lacking a supported country. The map stays empty for those rows. Choosing **Show all countries** preserves the other filters.
- Public shape cards compare fixed seven-year shares on a common 0–25% scale. The difference in percentage points is calculated before rounding. The practice view compares each filtered shape share with its share of the full sample, including excluded categories at zero. The gold marker shows the full-file reference.

## Phase 6 · Choose a source

**NUFORC** is the default. The Overview and Archive show statistical summaries of 62,566 civilian reports dated 2000–2013. This is the same historical file as the Night shift experiment, which uses only US reports. The window excludes sparse earlier history and partial 2014. A report is a submission, not a unique or verified event. Changes in reporting activity and geographic coverage can affect the results.

- **Country** uses the recorded code. The 7,156 rows without a country code are included in totals under Unspecified and excluded from Earth. Map shares use only the 55,410 mapped rows before filters. These points indicate countries, not individual sightings.
- **Recorded time** splits 20:00–23:59 from all other times. No time-zone conversion is applied. A recorded 24:00 stays on its stated date outside that window. The evening indicator and Archive percentage use all hours under the active geography and date filters. The annual table reconciles the selection with mapped and unmapped counts.
- **Period** compares two equal seven-year windows or the entire range. The five illustrated shape cards are a fixed full-window reference. Select one to compare its share of all reports across the two windows. Unknown is a source label.
- **Practice data** loads a public snapshot. Its evidence and credibility fields do not apply to NUFORC. Each source keeps its own filters for the page session. Refreshing starts on NUFORC.
- **Open CSV** reads a local scrubbed-format file you are authorised to use, up to 40 MiB. UTF-8 headers must include datetime, city, state, country, shape and duration (seconds). Dates use M/D/YYYY HH:MM. Invalid timestamps are skipped and counted. No event deduplication is attempted. Supported country codes are us, ca, gb, au, de, br, cn and in. Missing or unrecognised codes remain in totals and are omitted from country markers. Local rows use 1-based file ordinals, not official IDs. City names alone do not produce map markers. The duration median excludes blanks, malformed values and nonpositive seconds. Select **Forget CSV** to discard the file from the app. It is never sent to a server or stored by the app.
- **Signal Lab**, **PURSUE** and **Greer library** retain their own scopes. Neither document counts nor experiment results add to reporting totals.

### Reproducing the public statistics

The input fingerprint is recorded in `data/signal-lab.json`. The [historical snapshot listing](https://huggingface.co/datasets/jason1966/NUFORC_ufo-sightings) has an unknown licence. Review [NUFORC's terms](https://nuforc.org/terms/) and obtain any necessary authorisation. Do not commit source CSVs or witness accounts. No individual NUFORC records, comments or coordinate pairs are packaged here.

Given authorised access to the matching file outside this repository, run `python scripts/summary.py /path/to/scrubbed.csv > /tmp/summary.js` and compare it with `src/civilian-summary.js`. The script checks the SHA-256 and row count and produces only summary results. No network calls or third-party packages are required. Annual pairs are total and evening counts in the listed country order. The two shape columns represent 2000–06 and 2007–13. Review coverage and attribution before changing the snapshot.

## Publish with GitHub Pages

Only after resolving the [rights review](ATTRIBUTION.md), preserve credits.html, src/vendor/NOTICE.txt and src/vendor/SOFTWARE.txt in every release. Include the notices inline when packaging a single file.

1. Create a public repository named `ufo-observatory`.
2. Extract the ZIP locally. Upload its CONTENTS, keeping the `src`, `assets` and `data` folders intact. `index.html` must be at repository root. Do not upload the ZIP itself.
3. Commit the upload to the `main` branch.
4. Open repository Settings → Pages. Choose Source: Deploy from a branch; Branch: main; Folder: /(root); Save.
5. Wait for the Pages deployment to finish. Open the published URL shown in Settings → Pages.

If you upload through the browser, drag the `src`, `assets` and `data` folders together with `index.html`, `README.md` and `.nojekyll` onto the upload area. Some file pickers hide `.nojekyll`; the site also works without it because no build-specific paths are used.

## Data and privacy

The practice CSV is absent from the current release. Local file processing stays in memory and requires no Tableau login or backend. Keep authorised input files outside the project directory. Removing the file from the latest tree does not erase copies from old commits, caches or forks.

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
- The public NUFORC Archive shows annual summaries. Practice and local CSV archives display 40 records per page, newest first.

The mountain lake is an AI-generated illustration. The spacecraft, light and reflections are drawn in the browser. The scene is decorative and represents no specific report.

The map uses modern Natural Earth boundaries and NOAA ETOPO1 relief for geographic context. Borders remain fixed during playback. Markers identify countries in every source. Lighting and atmospheric effects are illustrative. Each count comes from the selected source. A zero means no matching rows in that scope. In the practice sample the evidence flags and scores are supplied fields with no independent verification.

Third-party notices are in `src/vendor/NOTICE.txt`.

## Phase 5.5 · Sample quality

Open **Data checks** in Overview or Archive after selecting Practice data. The checks use the full file regardless of filters. It has 100,000 distinct IDs, one repeated description and zero dates on days 29–31. The interface highlights these patterns as possible signs of synthetic data. They do not establish its origin.

The loader requires nonblank descriptions, unique trimmed IDs and valid YYYY-MM-DD calendar dates within 1900–2024. It checks score bounds, nonnegative durations and supported categories. The footer gives the local session opening time, not an update date.

## Data sources and interpretation

Practice mode in Overview and Archive uses the same public practice snapshot. It was described as a Kaggle dataset. Its exact listing, creator and redistribution licence remain unverified. The evidence KPI uses the selected country, shape and years as its denominator before filtering by evidence flag.

Signal Lab is available from the main navigation. It uses separate sources for each experiment: aggregated NUFORC reports, PURSUE index metadata and the Disclosure Archives release timeline, and historical AARO closed-case percentages. Each experiment explains its source and denominator. See `tools/prepare_signal_lab.py` for the aggregate calculations.

## Browser regression checks

Install Playwright for Python, run `python -m playwright install chromium`, then run `python tests/test_observatory.py` from the project root. Set `UFO_CHROMIUM_PATH` to use an existing Chromium binary.

## Refresh the Signal Lab data

Signal Lab reads the versioned aggregate snapshot at `data/signal-lab.json`. It is served alongside the app and never requests data from upstream sources in the visitor's browser.

1. Place authorised copies of the inputs listed under **Sources and snapshot quality** in a directory outside the repository. Name the NUFORC scrubbed snapshot `nuforc.csv`, the Release 01 PURSUE mirror `pursue.csv` and the Disclosure Archives export `disclosure.csv`.
2. From the project root, run `python tools/prepare_signal_lab.py /path/to/inputs /tmp/signal-lab.json --retrieved YYYY-MM-DD` using the actual retrieval date. This one command builds both hourly and annual Night Shift counts and checks all 48 comparisons before writing. No timeline command is needed for Signal Lab.
3. Compare the staged file with `data/signal-lab.json`. Check the source hashes, row counts, dates and release numbers. Run `python tests/test_phase171.py`. For the same edition, repeat step 2 with `data/signal-lab.json` as the output for an atomic replacement. Changed inputs or analytical results require a staged review with the related summary, Radar, timeline and release checks before publication. Rerun the full browser checks before merging.
4. The AARO closed-case percentages are a transcription of the historical chart ending on 10 October 2024. Keep them separate from the three CSV sources.

Civilian counts, document-index rows, editorial release totals and official closed cases have different units and coverage. The experiments keep their populations separate. The public snapshot includes no civilian record text, names or coordinates.

## PURSUE Release 01

Open **Explore** on Overview or **Sources** inside Explore Earth. This is an independent snapshot of the 8 May 2026 release. The CSV filters, comparisons and timeline continue to use the practice file.

- The [official portal](https://www.war.gov/UFO/release/01/) provides the original material. The searchable metadata uses the [Release 01 CSV mirror](https://github.com/DenisSergeevitch/UFO-USA/blob/main/metadata/uap-csv.csv), SHA-256 `43297d1cf176869a7bcd10613ba926aedf16863c1ea6e7a9497ae2e5f47762fa`, also used in Signal Lab. There are 120 PDF rows, 14 images and 28 media rows, including one NASA audio excerpt. Each row represents a file. A single event can have multiple files.
- PDF/image links and DVIDS IDs come from the index. Serial 153 has a malformed URL and links to the official index instead. External destinations can change. Blank agencies remain unlisted. Original captions and date strings can contain errors. This snapshot does not refresh automatically.
- Seven locality references come from the independent COMETA report in the NASA collection, sections 2.1, 2.3, 2.5, 3.1, 4.1, 4.3 and 4.4. Detroit comes from the indexed location of FBI Serial 844. These are context for reading, not coordinates of observed objects. Inclusion in an archive does not establish the validity of a claim.
- Town centres and nearby place names are derived from [GeoNames](https://www.geonames.org/) via cities.json 1.1.67 under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Surrounding towns are sampled for legibility. The offline local map uses east and north distances from the selected town centre, approximated at that latitude. The circles indicate distance only.
- The Streets control requests an [OpenStreetMap](https://www.openstreetmap.org/copyright) frame around the selected locality. It requires a network connection. The index, globe and town maps work offline in the self-contained preview. Media and documents remain on their source sites.

## Greer reading room

Choose **Explore** on Overview, then **Greer library**. The [public library](https://drstevengreer.com/document-library/) listed 150 distinct IDs on 25 December 2026. The snapshot indexes the visible category and ID fields only. It excludes document bodies and the separate full archive. Eight listings have one of three incident categories. The other 142 entries include 80 with no displayed category. A blank category does not establish what a document contains.

The case cards link to the catalog and its entries. The [UK National Archives transcript](https://cdn.nationalarchives.gov.uk/documents/ufo-transcript-aug-09.pdf) and [FBI explanation](https://www.fbi.gov/news/stories/ufos-and-the-guy-hottel-memo) provide additional context. The Hottel memo is an extra reading example from the uncategorized listings. The private collection never contributes observations or coordinates to either the practice or PURSUE views. Links require an internet connection.
