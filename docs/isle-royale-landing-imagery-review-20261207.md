# Pilot landing imagery review — December 7, 2026

Review of the original 19 retrieved 768 × 768 aerial images in Actions run 47909359599, artifact 16098288754. Head b4cbaa5f4bafb2c1912a34c141943d925fda5262 passed repository, source evidence, synthetic Chromium, live forecast and Vercel checks. Images were viewed directly in three contact sheets with the requested center crosshair. This is an engineering visual review, not independent geographic acceptance. Exact returned extents and imagery acquisition dates were not established. Do not derive precise coordinates from these images or treat tree-covered routes as surveyed landings.

| Evidence | Visual observation | Disposition |
|---|---|---|
| p11-from | Dock visible adjacent to open shore and trail endpoint | Strong access-area corroboration; dock endpoint and legal approach need reconciliation |
| p11-to | Vegetated shoreline, endpoint near trees | Approximate shoreline area; no identifiable carry landing |
| p10-from / p10-to | Both requests timed out | Retry; not reviewed |
| p9-from | Endpoint in trees behind shore | Need access trail/shore transition, not nearest-point shortcut |
| p9-to | Shoreline immediately adjacent | Approximate access area only |
| p8-from | Narrow visible shoreline immediately adjacent | Approximate access area only |
| p8-to | Endpoint behind forested shore | Need access spur and landing evidence |
| p2-0 | Endpoint adjacent to shallow bay/shore | Approximate access area; verify shallows |
| p2-1 | Endpoint in forest away from visible open water | Discrepancy; verify source registration and actual carry approach |
| p3-0 | Small shoreline indentation near endpoint | Approximate access area only |
| p3-1 | Shoreline near apparent rock feature | Approximate access area only |
| p4-0 | Small cove immediately adjacent | Verify Wood/Siskiwit named area and access |
| p4-1 | Endpoint at wooded shoreline | Approximate access area only |
| p5-0 | Shoreline at head of small indentation | Approximate access area only |
| p5-1 | Forested harbor shore adjacent | Verify actual landing |
| camp-14317 Wood | Peninsula shoreline with apparent open area | Facility area corroboration; not landing |
| camp-14986 McCargoe | HTTP 502 | Retry; separately visible dock in p11-from image is not proof of campground approach |
| camp-15040 Intermediate | Wooded shore close to reference | Facility area corroboration; no access path resolved |
| camp-15086 Whittlesey | Shoreline and possible short linear feature | Facility area corroboration; feature not identified as landing |
| camp-16059 Chippewa | Dock-like feature visible at shoreline | Strong dock area corroboration; access path and exact endpoint still required |
| camp-16331 West Chickenbone | Wooded peninsula, reference behind shore | Facility area corroboration; no visible landing |
| camp-16631 Richie Canoe | Reference near shore, shallow water coloration | Facility area corroboration; reference not campsite or surveyed landing |

No accepted landing or overnight access created. Keep the original source geometry, published route mileage, reference point, visual corroboration and uncertainty as distinct evidence. New imagery requests disable aspect adjustment and retry once; exact returned extent/imagery vintage still need metadata before coordinate digitization.

## Important engineering defect found by inspecting successful evidence
The independently computed Siskiwit candidate was 2.447 mi. The original runtime mesh receipt reported 26.07636 mi in both directions (1331 vertices, 24.72/15.64 ms, 40.73 ms compile; 4365 triangles, 8745 nodes, 8760 edges). Containment alone passed but the route was unusable: centroid/portal traversal produced artificial zigzags.

Corrective commits f68b4c6 and bcde86a add bounded visibility shortcuts with exact original-mask validation and a real-source distance-quality regression gate: runtime distance must not exceed 1.35 × the independently computed candidate. This is a quality criterion for this particular benchmark, not a claim of universal optimality. The new route has not yet passed CI. The runtime currently validates the original polygon, not a hard five-meter margin; do not equate a successful runtime test with the earlier buffered candidate test. No production release.
