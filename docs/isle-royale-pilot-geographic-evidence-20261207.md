# Pilot geographic evidence — 2026-12-07
Status: **not accepted for public routing**. This is a direct investigation of downloaded original geographic artifacts, not a code-only review or independent release signoff.

## Reproducibility
- PR #32 head 9237cb25446af8261581f3cf7f89ebbb9f9c1f7e: Verify repository success, browser workflow success (synthetic fixture), NWS source probe success; Vercel success. Geographic workflow 47905392670 failed on eastern water timeout, but saved the complete available evidence artifact 16098298229 (21,489,324 bytes).
- Earlier evidence 47835392461 artifact 16067595106. Both ZIPs were actually downloaded and inspected. USGS NHD water, NPS national trails, UTM zone 16N (EPSG:32616), Shapely/GEOS independently measured the geographic traces. No independent human/agent release review has occurred.
- Current harvest identifies 18/20 named endpoint masks, 36 campground references, all 16 official carries; zero accepted carries.
- Source: https://www.nps.gov/isro/upload/Web-Accessible_Optimized_2026-Greenstone.pdf page 6 (visually inspected), https://www.nps.gov/tripideas/paddle-and-portage-interior-lakes-at-isle-royale.htm , national NPS trails FeatureServer and USGS NHD /12.

## Three independent containment checks
| Waterbody | UTM route miles | Outside polygon meters | Minimum mapped boundary distance meters |
|---|---:|---:|---:|
| Chickenbone | 1.2435 | 0 | 0.007 |
| Livermore | 0.4304 | 0 | 3.335 |
| LeSage | 0.6262 | 0 | 2.412 |

All three are contained in original source polygons. None passes a physical landing/access review. The Chickenbone trace nearly touches the modeled boundary; all three deserve a clearance and source-resolution review. A 5 m audit threshold is a review trigger, not a real-world safety distance. The modeled route endpoints may be offset from the trails by up to 30 m. Never fill those gaps with undocumented lines.

## Additional mapped carries
The national NPS dataset includes explicitly labeled Portage lines that the earlier mainline matcher did not include. UTM measurements from the actual source features:
| Official # | Water connection | Published miles | Mapped miles | Source feature ID | Endpoints to mapped water boundary (m) |
|---|---|---:|---:|---|---|
| 2 | Siskiwit–Intermediate | 0.4 | 0.3418 | b7160342-3313-4cc6-bd04-73b511874cf2 | 9.13 / 25.18 |
| 3 | Intermediate–Richie | 0.6 | 0.5069 | 35057f6e-293a-4360-ba18-82a6e5fcc5ef | 8.65 / 15.15 |
| 4 | Wood–Whittlesey | 0.6 | 0.5379 | eb09fd31-baba-4d04-adf7-87b2b9c7bb31 | 12.60 / 5.15 |
| 5 | Whittlesey–Chippewa | 0.6 | 0.5573 | 1c7a7a40-8baa-41c5-805e-37e94ea20c95 | 10.71 / 11.2 approx using wider harbor mask |

For #4, the Wood-side source endpoint is adjacent to the USGS polygon labeled Siskiwit Lake, not a separately named Wood polygon. The official campground description confirms access from Siskiwit (https://www.recreation.gov/camping/poi/258925). Model named areas separately from physically connected water components; verify the channel and alias before allowing transitions. Do not mark missing named Wood polygon as absence of water. For #5 the previous centroid-based harbor clip gave an erroneous 96.97 m gap; wider original source clip gives about 11.2 m. Updated candidate crop, still not accepted. For #6 the southern Richie to northwestern Chippewa trail remains unresolved: 1.2 mi official, approximately 2.16 mi traced mainline, about 240–260 m from the mapped harbor at the published distance. Do not infer a paddleable stream or invent a shortcut.

## Campground defects
The existing point reference table is orientation only. Direct UTM measurement found West Chickenbone about 1,165 m from mapped Chickenbone water; East Chickenbone about 2,932 m; Lake Richie Canoe about 441 m from Richie; McCargoe Cove about 476 m from water; Intermediate Lake reference is also displaced. Some other points fall *inside* mapped water. These are not legitimate landing coordinates. Never snap these centroids to the nearest shoreline. Acquire the national NPS POI dataset and reconcile identity with official descriptions, actual access trails/docks/shore imagery. A campsite footprint is separate from a canoe landing; model the final foot approach and boat storage if required. NPS describes West Chickenbone as more accessible by water than East, which is not on the shore. The NPS sample paddling itinerary includes West Chickenbone, Lake Richie Canoe and Chippewa. Sources: https://www.recreation.gov/camping/poi/258894 , https://www.recreation.gov/camping/poi/258895 , https://www.recreation.gov/camping/poi/258910 .

## Priority decision
Keep the NPS-published McCargoe–Richie–Chippewa route as a validation scenario, but do not block independent evidence for the alternate interior corridor Richie–Intermediate–Siskiwit–Wood–Whittlesey–Chippewa. First release pilot should cover a fully reviewed connected subnetwork and verified overnight access; neither corridor is yet accepted. Continue #6 discrepancy investigation independently. New national POI acquisition and UTM audit scripts are committed and wired into evidence CI. East water acquisition omits redundant full-Lake-Superior geometry and retries; no successful retry yet confirmed. Final landing geometry, permits/closures, alias/channel, independent review and real browser itinerary evidence remain required. No production changes or new paid infrastructure.
