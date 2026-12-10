# PR #36 — Phase 10 evidence disposition

**Reviewed implementation commit:** `d31cf510d7d013fcf80876af9baa15b34097d353`  
**PR:** #36, open / draft / unmerged  
**Branch:** `release/interior-expedition-planning`  
**Interior baseline:** `08d7c84f`, preserved  
**Disposition:** HOLD / DO NOT MERGE

This document is an implementer evidence reconciliation. It is not an independent geographic acceptance or receipt.

## 1. Continuous imagery

The exact phase 9 native-resolution audit measures the union of 50 m buffers around the returned 103.7-mile four-region cycle, at 0.25 m pixels.

- Target: 268,728,123 pixels.
- Opaque: 196,303,611 (73.04915%).
- Masked or partial alpha: 43,145,668 (16.05551%).
- Outside selected-tile read footprint: 29,278,844 (10.89534%).
- Total unconfirmed: 72,424,512 (26.95085%).
- 61 candidate tiles; 327 blocks with unconfirmed pixels; zero raster read errors.

Nearest-leg attribution of the 256 m diagnostic blocks: north shore 138 / 32,109,454 unconfirmed pixels (leg 1); western 81 / 18,422,593 (legs 2–3); south shore 29 / 4,983,683 (legs 4–5); northeastern 79 / 16,908,782 (legs 6–7). These are block-level nearest-route associations, not exact per-region target-pixel totals. Legs 8 and 9 have no associated gap blocks.

The other archived imagery does not materially mitigate this result:
- The 2022-09-06 USGS/USDA NAIP catalog probe returned 14 records (12 overview, 2 primary scenes). Both primary scenes are 0.6 m, four-band and have catalog footprints only in the northeastern part of the island. Only one 100 m locked-window crop from scene 82020 is archived (31,372 valid pixels); the crop is 3.8 km from the nearest corrected route leg. The original bytes for either complete scene are not in the archive.
- An earlier archive contains five 1024 × 1024 NAIP access samples for p2-b, p9-a, p11-a, p5-b and Chippewa-area. Their exact mosaic acquisition date is not certified; they are candidate access images, not corridor coverage.
- NOAA CUSP evidence is a 2009 shoreline vector comparison, not imagery.

**Decision: continuous imagery acceptance withheld.** Reconsider only after additional original authoritative imagery covers the route-buffer gaps, original bytes / dates / extents / masks / hashes are archived, and native-resolution per-leg coverage and visual review are repeated.

## 2. Route and regions

All four regions remain candidate-only: north-shore, western, south-shore and northeastern. None is independently accepted; no whole region is excluded. Candidate connection sequence: north-shore → western → south-shore → northeastern → north-shore. None of the four seams is independently accepted.

The corrected circuit has nine paddle legs, 103.702–103.703 mi across the four browser widths. The route is a diagnostic water-geometry circuit, not an accepted navigation track. The 109-mile NPS water-mileage reference is not a kayak track. No sheltered/exposed classifications are assigned.

## 3. Portages and landings

The official 2026 NPS table contains 16 portages. All 16 are dispositioned in `portage-landing-disposition.json`.

- P1, P5, P6, P7, P12, P13, P14, P15 and P16 are explicitly excluded from this coastal circuit with their source-backed reasons.
- P2, P3, P4, P8, P9, P10 and P11 are inland connectors not used by the nine coastal paddle legs; they remain preserved in the interior implementation. Their non-use here is not a finding that the NPS portages do not exist.
- All nine returned route legs have mode `paddle`. There are zero portage legs and zero accepted landing pairs.
- The four regional route stops are in-water waypoints, not accepted shore landings or overnight campgrounds.

P16 correction: the chart evidence is an ENC `OBSTRN` polygon (US4MI2VG, LNAM 02262B37A2991552), 11.471 m from the candidate centerline and intersecting its 50 m diagnostic buffer, but not the centerline itself. This is not a demonstrated direct collision and does not automatically exclude the whole corridor. The P16 portage candidate remains excluded pending review.

**Disposition complete; landing acceptance withheld.** There is no verified overnight stop or landing in the route. NPS requires permits for overnight stays at campgrounds, docks and anchorages. The circuit is not a complete multi-day expedition itinerary.

## 4. Independent corridor clearance and receipt

ENC computational screening passed: 176 preparation comparisons and 451 completed-route comparisons; 41 targets; 25 distinct four-region trace geometries; zero blocking chart features; zero measured centerline outside source water; 0 m² overall chart coverage gap; 6.520 m² summed detailed-chart gap. This is not independent geographic clearance.

A receipt worksheet is included. Reviewer identity, role, authenticated session evidence, review permalink, reviewer decision, and reviewer-accepted/excluded IDs are intentionally blank. No identity is fabricated and this implementer session does not self-sign. A separately authenticated reviewer must review exact commit `d31cf510d7d013fcf80876af9baa15b34097d353`, the immutable archives and evidence hashes, then publish the verifiable receipt.

## 5. Release restrictions

- Interior baseline `08d7c84f` remains preserved.
- Production activation pin remains null.
- GPX/GeoJSON navigation exports remain disabled.
- No sheltered-versus-exposed safety classifications are assigned to unreviewed coastline.
- Owner desktop/mobile experience confirmation remains outstanding and can only be supplied by the owner.

## 6. Sources

- NPS, *The Greenstone 2026*, p. 6: https://www.nps.gov/isro/upload/Web-Accessible_Optimized_2026-Greenstone.pdf#page=6
- NPS, Lake Richie–Chippewa Harbor portage: https://www.nps.gov/thingstodo/portage-from-lake-richie-to-chippewa-harbor.htm
- NPS, Isle Royale kayaking on Lake Superior: https://www.nps.gov/isro/planyourvisit/kayaking-lake-superior.htm
- NPS, camping and overnight permits: https://www.nps.gov/isro/planyourvisit/camping.htm
- NPS, 2026 campground table: https://home.nps.gov/isro/planyourvisit/greenstone-campground-table.htm
