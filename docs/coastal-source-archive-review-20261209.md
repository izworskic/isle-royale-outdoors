# Coastal source archive review — 2026-12-09

Status: **HOLD — candidate evidence only**. No coastal geometry, portage, landing, exposure class or visitor route is accepted by this acquisition.

- PR #36 branch: `release/interior-expedition-planning`
- Acquisition head: `11aeb7feba671d4b9f594bfae1042139095956af`
- Workflow: https://github.com/izworskic/isle-royale-outdoors/actions/runs/48392910972
- Staging artifact: https://github.com/izworskic/isle-royale-outdoors/actions/runs/48392910972/artifacts/16328972512
- Artifact size: 113,740,284 bytes
- Artifact ZIP SHA-256: `fd300ed698abbaa7f6fc58c7eadc124a36f35f5ce060e76309aa126dcd6b276f`
- Manifest time: 2026-12-09T20:02:38.750282Z
- Manifest status: `HOLD`

The 90-day Actions artifact is staging, not the durable immutable evidence archive required for release. Raw source bytes remain outside `public/`.

## Acquisition results

| Source | Result | SHA-256 | Qualification |
|---|---|---|---|
| NOAA Great Lakes CUSP vector (51,417,188 bytes) | Acquired candidate | `e3bc8709d6aa243bd70b836a96e8664269eb47dbb6a2e3c51b4693bf1eca3b1f` | 577 Isle Royale-envelope features: 495 GC10840, 82 GC10841; feature dates 2009-06-14 to 2009-08-11; 2.0 m horizontal-accuracy attribute. Reconcile with official MN0904A project delivery and complete topology. |
| NOAA MN0904A project metadata | Acquired | `9d1ac0fa03e202c68a9df09aafe55ea9c74af1330bd186fcd137724068e860a6` | Metadata is not project vector geometry. |
| NOAA MN0904A report | Acquired | `759db19a61b73bc9c8b0e841b77f00dbbccd626dca463cf0c8ed4722e3051a68` | Report is not project vector geometry. |
| NOAA 2022 imagery metadata | Acquired | `9078e1b8fd9d13beb6c6d3c9bbf11bf82d64fdce6f42abb03cd43b7619dc1ed2` | Describes 0.25 m GSD, EPSG:6345, acquisition 2022-09-07; actual flightline coverage is not the full catalog bbox. |
| NOAA 2022 imagery bulk index | **Unavailable** | — | HTTP 404; actual relevant GeoTIFF tiles not acquired or inspected. |
| NOAA Michigan ENC bulk (31,311,759 bytes) | Acquired candidate | `b41f6742595a215a1b04bf1134137c02d0d0b58dde875419dac6b239253035f5` | 2,302 ZIP members including S-57 cells. Catalog has 111 Lake Superior cell records; exact Isle Royale coverage polygons, scale, edition/update and chart features remain uninspected. |
| NOAA ENC catalog | Acquired | `6f4501ec53ae72e29c2a8e8f40658b97ba27e89652dac6dcb7cdc9ae72f53753` | Catalog availability does not prove local chart coverage. |
| USGS 3DHP waterbodies | Acquired candidate | `60d3366185903c9c3245e5a58a29bb9d655d4444abe2e14cbd632f0c58e43058` | 404 records; all inspected records are NHD-workunit lineage. Lake Superior feature KYLWH has 328,788 vertices and 2,361 rings. |
| USGS 3DHP flowlines | Acquired candidate | `1c4b83b28d0587ec03d5ed69da20d6683edca3f62bbc709fe3e0f82160216a9b` | 1,179 records; all inspected records are NHD-workunit lineage. |
| USGS 3DHP EDH workunits | Zero local features | `e7fff91cfcfcd253f07a2196fbe476443964ce97534b4849daa542ce65a30a53` | EDH query returned zero features in the queried island envelope. Do not describe NHD-lineage records as EDH coverage. |
| NPS national trails | Acquired candidate | `2bf7904cd761cdcde17c14c6979916a7ebfd740f2688072b9da30f9377a2b037` | 71 features; reconcile all 16 official portage identities and endpoints. |
| NPS 2026 Greenstone guide | Acquired | `4f76ecc93c621346d9cf205bb0348cbab545b086c43d38fd5feccb94827a1884` | Published portage descriptions/distances, not landing survey geometry. |
| NPS Superior campgrounds | Acquired | `8ef44739c26ccca63eb8192a9b79c04f7eda805409dda0343544db808068501c` | Reconcile access classifications to trail geometry and imagery. |
| NPS Voyageur II | Acquired | `1d105c68b908a3f3182d3fb2054aa1656e2cc0c898bdb7676ee9cee69482f42d` | Reference only; no schedule/reservation guarantee. |
| NPS sea-kayaking guidance | Acquired | `e0d69cff88e51cb03dadef1344d1ba42bd223c7e5ff455d640d4f2a19a81263d` | Preserve experienced sea kayaker / appropriate sea kayak guidance. |
| NWS marine zones | Snapshot acquired | `6da2b2cc0186400f90f6538a7eb61ca72ef2ea5466de3bcaf7a1e06e732e82a2` | Not a live forecast. |
| NWS Isle Royale forecast | Snapshot acquired | `65a9cb161e3db0ac25037f5452e0d9b957e15a567e98566bb17207eae286cf62` | Time-sensitive; show retrieval/validity and stale/unavailable state. |

## Candidate regional compilation

The offline compiler projected the Lake Superior polygon to EPSG:32616 and generated four candidate masks. Each is below the engine's 50,000-vertex limit.

| Region | Components | Vertices | Artificial edges |
|---|---:|---:|---:|
| Western | 1 | 14,959 | 8 |
| North shore | 3 | 7,900 | 14 |
| Northeastern | 1 | 9,075 | 9 |
| South shore | 3 | 7,808 | 9 |

Candidate overlaps exist, but representative-point portals are not accepted navigable connections. Artificial clip edges must never be treated as shoreline or used for offshore-distance calculations. The masks and seams have not been accepted against NOAA shoreline vectors, actual imagery and ENC features.

## Phase 1 disposition

**Completed:** source acquisition workflow; retained interior archive hash verification; CUSP vector, ENC bulk/catalog, 3DHP water/flowline and NPS/NWS reference acquisition; 3DHP lineage inspection; four bounded candidate Superior masks.

**Still blocking phase 1 acceptance and all coastal promotion:**

1. Obtain actual NOAA 2022 imagery tiles; current bulk index returns HTTP 404.
2. Reconcile official MN0904A/GC10840 vector delivery with CUSP lineage and inspect original shoreline topology.
3. Parse ENC S-57 coverage polygons and inspect Isle Royale cells, scale, edition/update and charted obstacles.
4. Resolve 3DHP lineage: all acquired water/flowline records are NHD-workunit lineage; EDH query returned zero local workunits.
5. Create a durable immutable archive with source and output hashes. Actions artifacts are staging only.
6. Independently validate coastal seams, physical shoreline edges, narrow passages, island holes, access approaches, exposure classes and all 16 NPS carries.

The regional masks are candidate-only, not runtime visitor routes. No production pin, geographic receipt or activation is implied.

## Preserved interior evidence

Retained interior archive artifact 16130263643, SHA-256 `45eaf50e8bcbb54102a182015b2a5f4a526e6be8e4a7dcc4e7786e30ad3298d2`. Verified member hashes:

- Network: `7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a`
- NHD water: `4ad3d5461ebc6bdcff3d396b29893a268406b00b65841c5f58451c53a093fa70`
- NPS trails: `9d37c7caea1e180d3b14a5a621efe78f0a13d8491303cb4fa706b8324b9c28a6`

This is retained candidate evidence, not untouched original HTTP response bytes or independent geographic acceptance.


## Acquisition update — 2026-12-09T20:12:58Z

This later successful acquisition supersedes the earlier imagery-index HTTP 404 entry above. The provider's HTML index was not the tile-index archive; the subsequent acquisition workflow retrieved the actual shapefile tile index and VRT.

- Acquisition head: `3a4c57299b47f89862467173fcc6ed67964f1a85`
- Workflow: https://github.com/izworskic/isle-royale-outdoors/actions/runs/48394734959
- Staging artifact: 16329529350
- ZIP size: 113,767,923 bytes
- ZIP SHA-256: `4cd01be6e828cd8b3023845c54af9dc9a5516cac5a468f9d65a341ac8c14b190`
- Manifest status remains `HOLD`.

### NOAA 2022 imagery tile-index result

The acquired tile index contains 180 features in EPSG:4269. After transforming tile footprints into the imagery product CRS EPSG:6345 and comparing them with the island land rings plus a 500 m analysis buffer, 132 tile footprints intersect the requested island coverage. The VRT and tile URLs were acquired.

**The 132 raster tiles themselves have not been downloaded or visually inspected.** This is tile-footprint coverage evidence, not inspected aerial imagery or accepted shoreline/access geometry.

### NOAA ENC S-57 coverage result

I extracted and inspected the catalog-listed Lake Superior cells using the S-57 driver, reading each cell's `DSID` and `M_COVR` layers. Ten cells have coverage polygons intersecting the island land geometry plus a 5 km review buffer:

| ENC cell | Compilation scale | Edition | Update date | M_COVR CATCOV |
|---|---:|---:|---|---|
| US2GRLBB | 1:700,000 | 1 | 2026-05-07 | 1 |
| US2GRLCB | 1:700,000 | 1 | 2026-05-07 | 1 |
| US4MI2UE | 1:45,000 | 5 | 2025-03-21 | 1 |
| US4MI2UF | 1:45,000 | 4 | 2025-05-30 | 1 |
| US4MI2UG | 1:45,000 | 3 | 2025-05-30 | 1 |
| US4MI2VE | 1:45,000 | 4 | 2024-04-17 | 1, 2 |
| US4MI2VF | 1:45,000 | 3 | 2024-04-17 | 1, 2 |
| US4MI2VG | 1:45,000 | 3 | 2024-04-17 | 1, 2 |
| US4MI2VH | 1:45,000 | 3 | 2024-04-18 | 1, 2, 2 |
| US4MI2WH | 1:90,000 | 2 | 2024-04-17 | 1, 2 |

The 1:45,000 regional cells are the useful detailed coverage candidates. CATCOV=2 denotes a no-coverage area and must not be treated as chart coverage. This audit establishes relevant cell footprints and metadata, not a full chart-feature review. Soundings, depth areas, obstructions, rocks, restricted areas and other safety-relevant layers still require an independent spatial inspection against the actual coastal route corridors. US4MI2UH was in the catalog but its coverage polygon did not intersect the island-plus-5-km review area.

### Corrected phase 1 disposition

**Completed at candidate-acquisition level:** CUSP shoreline vector, imagery tile index/VRT and 132 intersecting imagery tile footprints, ENC bulk and ten locally relevant cell coverage polygons, 3DHP water/flowline candidate data, NPS/NWS references, and four bounded Superior masks.

**Still on HOLD:** actual imagery raster downloads and visual inspection; MN0904A survey-vector reconciliation; full ENC feature-layer inspection; EDH coverage (zero local workunits returned, with current 3DHP records retaining NHD lineage); durable immutable evidence archive; independently reviewed coastal geometry, regional seams, access and exposure classification; and all 16 portage dispositions.

The Actions artifact remains temporary staging, not the durable archive. No coastal route or safety conclusion is accepted by this update.


## Engineering verification at the current PR head

Current PR head: `e03895b10b2b528f272000bc1e7c356527b9d618` (owner-approved branch remains `release/interior-expedition-planning`).

At the immediately preceding exact implementation head `3a4c57299b47f89862467173fcc6ed67964f1a85`:
- Repository CI: 144 passed, 0 failed.
- Expedition browser preview: passed.
- Live cartography: passed.
- Retained pilot cartography: passed.

The subsequent change at `e03895b10b2b528f272000bc1e7c356527b9d618` updates this evidence review document only. Its exact-head CI must still be checked before calling the current head green.

The above existing checks do not constitute expanded coastal browser acceptance. No actual coastal routes, coast-to-interior journeys or partial circumnavigation have been exercised in the visitor planner. The regional mask and seam mechanics have synthetic tests only. No coastal safety or navigation claims are authorized.
