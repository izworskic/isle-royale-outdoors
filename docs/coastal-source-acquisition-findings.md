# Phase 1 source inspection results

Status: **HOLD / candidate evidence only**. Acquisition implementation head: `84c1d7a547d351d59280ce8525b54616bfae1e65`.

The staged source artifact is approximately 113 MB and retained the original interior evidence ZIP with all three expected member hashes verified. It is a 90-day Actions artifact, not durable release storage.

## NOAA 2009 Isle Royale shoreline / CUSP

Direct inspection of the downloaded Great Lakes CUSP shapefile found 88,673 features overall and 577 features from Isle Royale project source IDs in the island bounding envelope:

| Source ID | Features | Bounds (longitude/latitude) | Source dates | Horizontal accuracy attribute |
|---|---:|---|---|---|
| GC10840 | 495 | -89.3181532, 47.8237411 to -88.2602754, 48.2636748 | 2009-06-14, 2009-07-11, 2009-07-12, 2009-08-06 | 2.0 m |
| GC10841 | 82 | -89.4925544, 48.0331921 to -89.1251939, 48.1853724 | 2009-08-11 | 2.0 m |

The features include 533 natural lake/pond line features, 20 bulkhead/seawall features, 18 marsh/swamp features, two wharf/quay features, one ramp, one rip-rap feature and one river/stream feature. Source IDs corroborate the MN0904A/GC10840 and adjacent GC10841 shoreline survey lineage. This is useful candidate vector data, not yet the official project download or a closed, accepted water mask. NOAA describes the survey as imagery-interpreted and explicitly not for navigation.

## NOAA ENC

The Michigan bulk package contains 499 S-57 cell files. Its catalog has 111 Lake Superior-labelled cell records, all with corresponding .000 members. This proves regional package availability only. It does not prove exact Isle Royale cell coverage. S-57 cell coverage polygons, scale, edition/update and relevant chart features still need parsing. US4MI2VK is described as Lake Superior lake-center east of Isle Royale and is not proof of shoreline coverage.

## USGS 3DHP

The second archive acquired full original feature responses: 404 waterbodies (14.56 MB) and 1,179 flowlines (2.17 MB). Every record in both responses is attributed to workunitid `NHD`; the sole `Ocean or Great Lake` waterbody is GNIS Lake Superior (`id3dhp` KYLWH), also NHD-derived. The queried EDH workunit layer returned zero features. This is 3DHP-hosted geometry, but it is not evidence of local EDH workunits or replacement EDH coverage. The Lake Superior feature has 328,788 vertices, 2,361 rings and is valid as a single polygon in the offline inspection. It exceeds the engine's 50,000-vertex mask limit and must be clipped into regional candidate components with explicit seam topology.

## Candidate regional compilation

An offline EPSG:32616 clipping experiment on the original Lake Superior polygon produced four candidate region masks, all below the 50,000-vertex engine limit:

| Region | Components | Vertices | Artificial clip edges |
|---|---:|---:|---:|
| Western | 1 | 14,959 | 8 |
| North shore | 3 | 7,900 | 16 |
| Northeastern | 1 | 9,075 | 6 |
| South shore | 3 | 7,808 | 14 |

The region overlaps produce candidate seam areas, but those overlaps are still broad and their portal geometry has not been accepted. Artificial clip edges must not be counted as physical shoreline or used for offshore-distance calculations. The compiler and runtime seam graph remain separate work. These are clipped NHD-derived candidates, not NOAA-validated coastal routes.

## NOAA 2022 imagery

NOAA InPort identifies acquisition on 2022-09-07, ground sample distance 0.25 m, EPSG:6345, and nominal bounds -89.38/-88.15 longitude and 47.78/48.31 latitude. The record explicitly warns that actual coverage follows flight lines and may not fill the bounding rectangle. The official bulk index returned HTTP 404. Metadata is retained; actual imagery tiles remain unacquired.

## Other sources

NPS national trails returned 71 features. The 2026 Greenstone PDF, Superior campground reference, Voyageur II page and sea-kayaking guidance were acquired. NWS marine-zone and forecast pages were acquired as timestamped snapshots, not live-condition guarantees.

## Explicit HOLD items

- NOAA bulk imagery index is returning HTTP 404; obtain original GeoTIFF tiles through the official distribution path and verify actual flight-line coverage.
- The initial NOAA NSDE service endpoint was incorrect. Acquisition now uses the official NOAA InPort WAF metadata endpoint; that metadata does not replace actual project vector delivery.
- The official MN0904A project vectors must be acquired or CUSP source lineage reconciled as candidate delivery; no silent substitution.
- 3DHP waterbody/flowline geometries are archived, but all acquired records are NHD-workunit lineage; EDH workunit coverage is zero in the queried envelope. Reconcile lineage and coverage before using them as accepted coastal evidence.
- Parse ENC S-57 coverage polygons and inspect relevant cells/editions.
- Create a durable immutable archive. Actions artifacts expire after 90 days and are staging only.
- No coastal mask, regional mesh, landing, portage or exposure class is accepted or promoted.

The source archive workflow is an acquisition diagnostic, not a release gate. A successful diagnostic run means its manifest and inspection report were produced; manifest status remains HOLD until all required evidence is acquired and independently reviewed.
