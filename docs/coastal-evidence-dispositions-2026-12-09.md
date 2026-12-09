# Isle Royale coastal evidence dispositions — 2026-12-09

**Overall status: HOLD.** These are evidence dispositions, not a geographic receipt, visitor-route release, or navigation approval. The interior baseline remains unchanged. GPX/GeoJSON navigation exports remain disabled. No sheltered/exposed classification is assigned to unreviewed coastline.

## NOAA MN0904A / CUSP

**Accepted, with a strict historical-source scope.**

The official NOAA NGS Project Completion Report for MN0904A states that the project covers Isle Royale, uses imagery acquired in 2009, and that no field operations were performed on Isle Royale. It further states that a standard FGDC horizontal accuracy was not calculated because there was no island ground control/aerotriangulation; the 2.0 m at 95% confidence figure for compiled features was estimated from ABGPS/IMU exterior orientation and comparison with two third-order stations.

The acquired official MN0904A project vector identifies source ID GC10840. Its 1,006 line features include 713 SHORELINE features. The CUSP Great Lakes vector contains 495 GC10840 features. Bidirectional 50 m sampling of the MN0904A and CUSP shoreline linework shows all samples within 2 m. This is accepted as a source-lineage and historical geometry reconciliation, not as current shoreline accuracy.

**Not accepted:** present-day shoreline, current landing locations, bathymetric safety, route clearance, or navigation. The 2009 survey and estimated accuracy are not a substitute for current imagery, field verification, or corridor-specific chart review.

## NOAA ENC review

The acquired Michigan ENC package was parsed for the ten relevant cells in a 5 km island review envelope. The audit retains per-cell edition/update/scale, coverage polygons, chart features, and spatial distances to the NHD-derived land boundary.

- 40 OBSTRN features, 617 UWTROC features, and 15 WRECKS features were inventoried.
- 4,392 deduplicated sounding points in 40 SOUNDG groups were inventoried, with depth values retained as encoded and not tide-adjusted.
- 15 RESARE features carry RESTRN=16 and INFORM references to 40 CFR 140. S-57 RESTRN=16 means **discharging prohibited**. This is a vessel-sewage discharge restriction, not a navigation-exclusion code.
- 13 RECTRC features plus available NAVLNE, FAIRWY, RIVERS and caution-area layers were inventoried as charted route/passage evidence.
- Five chart cells contain CATCOV=2 no-coverage areas. The summed intersections total approximately 579.1 km² before deduplicating overlaps.

This completes the source-layer inventory within the review envelope. It does **not** clear any specific narrow passage or route corridor: there is no accepted coastal route geometry to intersect against these features, and CATCOV=2 areas remain uncharted in those cells.

## USGS 3DHP / EDH

The USGS 3DHP service identifies layer 90 as “Spatial Metadata - EDH Workunit Area.” The acquired geometry query returned zero local features; the independent count-only query is now retained as a second check. The local 404 waterbody and 1,179 flowline features retain NHD workunit lineage. They are not EDH coverage and must not be described as new 3DHP EDH data.

**Disposition:** the coverage question is resolved as no local EDH workunit area returned in the Isle Royale query envelope. EDH is not an available coastal source for this area.

## Portage dispositions

The NPS 2026 guide is authoritative for published distances and descriptions, but page 6 explicitly says, “Do not use this map for navigation.” The NPS national trail layer has 71 features; its trail geometry is from the ISRO_trails2010 source system and its XY accuracy is unknown. Candidate trail lines below are real source geometries, not synthetic fixtures, but none is accepted as a numbered carry or landing pair.

| Portage | NPS 2026 published description | Candidate source geometry | Disposition |
|---|---|---|---|
| 1 Malone Bay–Siskiwit Lake | 0.3 mi; 40 ft; gradual slope | NPS Portage OBJECTID 7552 (0.342 mi) is near the Siskiwit Lake polygon and 2009 shoreline; Ishpeming Trail OBJECTID 9010 is near the Malone Bay POI. They are not one connected, verified endpoint pair. | Unresolved; no accepted landing geometry. |
| 5 Lake Whittlesey–Chippewa Harbor | 0.6 mi; 140 ft; steep grades and rocky | NPS Portage OBJECTID 10198 (0.557 mi) has one endpoint near Lake Whittlesey and one near the 2009 shoreline; the shore endpoint is not proven to be Chippewa Harbor. | Unresolved; endpoint identity missing. |
| 6 Chippewa Harbor–Lake Richie | 1.2 mi; 160 ft; hilly | NPS Indian Portage Trail OBJECTID 8061 and the retained candidate segment map approximately 2.163 mi. | Blocked by 0.963 mi discrepancy (about 80% above published distance), plus landing identity. |
| 7 Moskey Basin–Lake Richie | 2.0 mi; 120 ft; gradual but long | NPS Lake Richie Trail OBJECTID 10148 is 1.928 mi; one end is near Lake Richie and the other is near the shoreline/Moskey Basin POIs. OBJECTID 8795 is a separate Moskey Basin Access Trail. | Candidate only; access-area and landing geometry not confirmed. |
| 12 Lake Superior–Pickerel Cove | 0.1 mi; 10 ft; short and sweet | No defensible NPS portage line identified near the Pickerel Cove POI. | Unresolved; no source-backed landing pair. |
| 13 Lane Cove–Stockly Bay | 0.1 mi; 8 ft; short and sweet | NPS Portage OBJECTID 8900 is 0.048 mi; endpoints are 7.2 m and 1.9 m from the 2009 shoreline. Lane Cove Trail OBJECTID 7780 is nearby. | Candidate only; Stockly Bay endpoint not established. |
| 14 Five Finger Bay–Duncan Bay | 0.2 mi; 5 ft; short and sweet | NPS Portage OBJECTID 9897 is 0.104 mi; endpoints are 4.1 m and 1.6 m from the 2009 shoreline. | Candidate only; bay endpoint identities not established. |
| 15 Duncan Bay–Tobin Harbor | 0.8 mi; 175 ft; extremely steep | NPS Portage OBJECTID 9345 is 0.740 mi; endpoints are 2.9 m and 2.2 m from the 2009 shoreline. | Candidate only; both named bay endpoints remain unverified. |
| 16 Tobin Harbor–Rock Harbor | 0.2 mi; 40 ft; gradual up and down | NPS Tobin Harbor Cutoff Trail OBJECTID 7703 is 0.232 mi; endpoints are 11.6 m and 14.3 m from the 2009 shoreline. Related Tobin Harbor access/trail features exist. | Candidate only; carry endpoints not source-linked. |

All distances above are source measurements or official NPS descriptions, not accepted route distances. NPS point-of-interest locations are marked as arbitrary points with unknown XY accuracy; distance to a campground or boat-launch POI does not establish a landing. The NPS guide page 6 lists Portage 14 at 5 ft elevation change, while the repository's structured official-portage JSON currently records 8 ft; this source-data discrepancy remains unresolved.

## Remaining acceptance gates

1. Download and inspect all 132 original NOAA 2022 RGBN tiles, including visual review of the contact sheet and tile-specific hashes.
2. Complete corridor-specific ENC review once real coastal landing and route geometry is independently established.
3. Obtain source-backed landing endpoints for Portages 1, 5, 6, 7 and 12–16; resolve Portage 6's discrepancy with NPS evidence.
4. Independently review the complete coastal-plus-interior network and issue the corridor-level geographic receipt.
5. Obtain owner desktop/mobile experience confirmation. Only the owner can provide this.

No merge is authorized by this evidence disposition.
