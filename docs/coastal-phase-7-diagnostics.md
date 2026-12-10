# Isle Royale coastal phases 7–8 — planning-only diagnostics, HOLD

Implementation code head for the completed phase 8 engineering and chart-screening work: 8d12692167f3cb2c4ac502ca29c706a69fcfa30a. The subsequent commit to this document is documentation-only; it does not change routing, meshes, source masks, or planner code.

## Phase 8 route-search diagnosis and correction

The phase 7 browser failure was not caused by the accumulated 102.26–102.66 mile partial itinerary itself. That distance represented the first three real regional route transitions, not a duplicated or straight-line calculation. The actual failure occurred on the fourth transition: the selected Northeastern–North Shore seam endpoint belonged to North Shore source polygon component 1, while the final North Shore waypoint belonged to component 0. The components were separated by approximately 8.17 km. The mesh correctly returned no-mesh-path; the grid fallback then exhausted 17,760,399 geometry checks and reported budget-exceeded.

Two routing changes address this without relaxing source-water constraints:

1. The compiled water mask now identifies the source polygon component containing each endpoint. A route attempt between separate source components is rejected immediately instead of spending the grid-search budget on a connection that cannot exist inside that region mask.
2. Cross-region route search now evaluates in-region source-water routes using their actual route costs and searches alternate seam sequences. It no longer chooses a regional path from straight-line seam estimates alone. The successful return path is Northeastern → South Shore → Western → North Shore.

The full four-region browser rehearsal now completes at every required viewport. Each viewport returns 12 paddle legs, 34 geometry vertices and all four regional evidence IDs. The diagnostic cycle measures 205.790 miles at 360, 390 and 1440 px, and 205.792 miles at 768 px. This is a source-water connectivity test around the island, not a proposed itinerary, travel-time estimate, safety assessment, or claim that a 205.79-mile trip is practical. The route was not shortened by crossing land or by relaxing source-water assertions.

The actual-cost seam search uses 8–10 route attempts per extension, with at most four seam hops. Component-disconnected alternatives are recorded as no-water-component-connection; no route request in the accepted four-region rehearsals returned budget-exceeded.

## Chart-derived route exclusions and corridor screening

The first full-geometry ENC audit found eight additional blocking chart features inside the 50 m screening corridor: seven UWTROC features with unknown depth and one CATWRK=2 dangerous wreck with unknown depth. They were not the previously dispositioned McCargoe rock. The features were:

- US4MI2UF UWTROC: 02260009C2180001, 02260009C2160001, 02260009C2140001, 02260009C2170001, 02260009C21A0001, 02260009C2150001 and 02260009C1F60001.
- US4MI2VG WRECKS: 0226218047841552, CATWRK=2, WATLEV=3, QUASOU=2.

All are sourced from Chart 14976, with feature source date 1994-12-10. The seven rocks carry QUASOU=2 (depth or least depth unknown), with WATLEV 3 or 4. The wreck is explicitly encoded CATWRK=2 (dangerous), WATLEV=3, QUASOU=2. These were treated as blocking chart features, not dismissed because their points missed the centerline.

The candidate coastal meshes now carry source-attributed ENC exclusions for unknown-depth UWTROC and dangerous unknown-depth wrecks. The route engine removes mesh edges and attachments within 55 m of these features. That is the existing 50 m corridor screen plus a 5 m computational guard; it is not a navigational safety radius or a substitute for chart positional accuracy. The obstacle inventory contains 696 source features extracted from the ten ENC cells and assigns only features within 500 m of each regional mesh to that mesh. The original ENC bytes and attributes remain preserved.

The resulting full-geometry audit found no blocking unknown-depth rock or dangerous wreck within the returned four-region route corridors. The remaining hazard records are:
- Portage 16 OBSTRN 02262B37A2991552, CATOBS=6 foul area, in US4MI2VG. Portage 16 remains excluded from routable geography. Its endpoint approach buffer intersects the foul area; no landing was relocated and no alternative approach was accepted.
- McCargoe UWTROC 022600D59F731552, in US4MI2VG, scale 1:45,000, edition 3/update 2, VALSOU=11.5 m, QUASOU=6 (least depth known), EXPSOU=1 (within surrounding depth range), WATLEV=3, source Chart 14976 dated 1994-12-10. It is 13.922 m from the phase 6 coastal leg centerline, does not intersect the centerline, and is within the generic 50 m screen. For this planning-only shallow-draft canoe corridor it is dispositioned as a non-blocking charted feature; retain the ENC annotation and age/position uncertainty. This is not a safety certification or a statement about present-day seabed conditions.

The audit result is PASS-charted-feature-screening, not geographic acceptance or navigation safety clearance. It covers 40 corridor targets and 11 ENC feature layers (440 indexed-versus-exhaustive comparisons). The 24 unique returned phase 7 route-leg geometries are all within the full source-water mask (maximum outside distance 0 m). Their 50 m corridor buffers total 73,008,847.116 m²; all-chart coverage is complete (zero uncovered area). The detailed-scale coverage difference is 13.956 m² in total, approximately 0.000019% of the corridor area. The audit records all feature intersections and limitations; it does not certify unreviewed coastline.

## Four-region browser acceptance

Phase 8 full-region browser run 48457742899 completed successfully. All required viewport runs passed:

| Viewport | Result | Route legs | Paddle miles |
|---|---|---:|---:|
| 360 px | Pass | 12 | 205.790 |
| 390 px | Pass | 12 | 205.790 |
| 768 px | Pass | 12 | 205.792 |
| 1440 px | Pass | 12 | 205.790 |

Each route contains North Shore, Western, South Shore and Northeastern source-water evidence. The route legs are diagnostic connectivity output only. GPX/GeoJSON navigation exports remain disabled.

## Imagery disposition

The four phase 6 native opacity measurements remain unchanged: coastal water 99.95727%, interior water 70.08116%, portage traces 80.61092%, and landing areas 66.66742%. There is still no blanket continuous-imagery acceptance.

The supplemental Lane Cove NAIP request succeeded for that unrelated hiking endpoint only: USDA NAIP dated 2022-09-06, native 0.6 m, 200 × 200 pixels resampled to 0.5 m, 31,372/31,372 valid nonzero target pixels. TIFF SHA-256: ae64bfceca29c8660ff6fed2088aa38ae4059051575fb2e3419d381ae4dd4a8b. Artifact 16356237155. This does not resolve inland or continuous coastal coverage.

The preserved interior baseline contains 23 retained landing PNGs whose bytes and hashes are inventoried, but the inventory is not an independent image-quality acceptance. The NOAA 2022 imagery tile index is acquired; 132 original raster tiles still require original-byte acquisition and visual inspection. The interior source archive remains a candidate planning source, not an accepted release.

## Immutable evidence and hashes for independent review

Phase 8 evidence artifact 16359193362, SHA-256 8138fdc512e811d5de2ab46e0e94e22c274a4227b59f99cb545221a7cb115548, contains the candidate network, route traces, route diagnostics, screenshots, chart obstacle inventory, and full ENC audit.

Key derived evidence hashes:
- Four-region candidate network: f218cb1901566f83ab70ae85e24c98a730cb9de6b71a197dab9e07537faa96ef.
- ENC full audit: aff39ef96e1fc6cb503d1fb55900f0bb878c3b42a3d5527dcbc771d3099ebd17.
- Chart obstacle inventory: 2b5f60c35c43b79da062644dc94627195c2c09eaeaf9dd10cf49d11dac425eed.
- 360 px returned route trace: f3ed0f60f5b776b4d09deb6f6423c0edf53047519f682b07121a49f988a56380.
- 390 px returned route trace: b044a8f7442ce581a878fbe08795cbb41158faa057da3345ea74b2af5163d3e3.
- 768 px returned route trace: 29d1a2dd7d88d582ab06776ece2a0bd8f65deb31e7685bc4387e2292e26c0907.
- 1440 px returned route trace: 1d964ec5924e492bf7485a7e60cc49fbc0fea2a97177a025fb935c6586f9cf2c.
- Interior evidence inventory: 19a42a3238049d17a6510bd4b465bae3b6e57ea3c82f708c70032a6f3fa0a3ca.

Source archive artifact 16359404483 SHA-256 a0268b9f7fb27c8255e8230633cbb9c9db189e31bb2d493552d8d952cf02d9f2; manifest.json SHA-256 1116fdb2103cdff3cf93a524effb65a75082437b499c3670a6e0da01f381547a. The manifest was captured at implementation code head 8d12692167f3cb2c4ac502ca29c706a69fcfa30a. Principal source-file hashes:
- NOAA ENC Michigan archive: b41f6742595a215a1b04bf1134137c02d0d0b58dde875419dac6b239253035f5.
- NOAA CUSP Great Lakes archive: e3bc8709d6aa243bd70b836a96e8664269eb47dbb6a2e3c51b4693bf1eca3b1f.
- USGS 3DHP water features: 60d3366185903c9c3245e5a58a29bb9d655d4444abe2e14cbd632f0c58e43058.
- NPS national trails: 2bf7904cd761cdcde17c14c6979916a7ebfd740f2688072b9da30f9377a2b037.
- Retained interior baseline ZIP: 45eaf50e8bcbb54102a182015b2a5f4a526e6be8e4a7dcc4e7786e30ad3298d2.
- Original interior interactive rehearsal network: 7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a.

## Geographic receipt — not issued

No separately authenticated independent geographic reviewer or verifiable receipt exists. Automated Codex reviews are not a geographic receipt. Do not self-sign or infer a reviewer identity.

To issue the receipt, a reviewer distinct from the implementing session must authenticate separately and publish a verifiable review permalink bound to the exact implementation commit and immutable source archive. The review must hash and inspect the candidate network, all returned route geometries, imagery evidence, ENC evidence and source archives; explicitly enumerate accepted and excluded water regions, regional connections/seams, landings and portages; confirm Portage 16 exclusion and the McCargoe disposition; reconcile every route exclusion and charted feature; quantify imagery and source limitations; and issue an explicit planning-only decision. The receipt must not assign sheltered-versus-exposed safety classifications to unreviewed coastline. The activation validator and allowlist must bind to the exact reviewed network.

Owner desktop/mobile experience confirmation is a separate gate and remains outstanding. Only the owner can provide it; it has not been inferred from browser automation.

## Release controls

The interior implementation remains preserved. The interior release pin is null. Production activation remains disabled. GPX/GeoJSON navigation exports remain disabled. No sheltered-versus-exposed classifications have been assigned to unreviewed coastline. The phase 8 chart-screening and browser passes do not satisfy the missing independent geographic receipt or owner confirmation. PR #36 remains HOLD and must not be merged.
