# Interior expedition activation

Status: corridor-level geographic review requested; production pin intentionally absent. This is not an accepted release.

The owner directed a simpler, usable planning experience: a paddler chooses the start, adds water points, connects a published carry by selecting its entrance and exit, then designates a day endpoint and continues the next day. The tool estimates effort and retains the itinerary. A custom day endpoint is not a claim of designated overnight camping or safe access; only an NPS-designated campground may be marked as a verified overnight stop.

## Proposed connected corridor

Original source SHA-256: `7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a`; source artifact 16130263643. The original source remains in the production-excluded preview directory. The source is candidate evidence, not approved runtime data.

Proposed water masks:
- chickenbone-lake
- intermediate-lake
- lake-lesage
- lake-livermore
- lake-richie
- lake-whittlesey
- mccargoe-cove (clipped; no offshore inference)
- siskiwit-lake (Wood Lake alias retained)

Proposed published portage connectors:
- 2: siskiwit-lake-intermediate-lake
- 3: intermediate-lake-lake-richie
- 4: wood-lake-lake-whittlesey
- 8: lake-richie-lake-lesage
- 9: lake-lesage-lake-livermore
- 10: lake-livermore-chickenbone-lake
- 11: chickenbone-lake-mccargoe-cove

Proposed named stops:
- arrival: McCargoe Cove dock-area reference only; no exact dock or pickup claim
- west-chickenbone
- richie-canoe
- intermediate
- wood

Exclude Chippewa Harbor, its pickup approach and portages 5 and 6, plus any other unsupported connector. The earlier 4.6-mile carry summary includes portage 5 and must not be reused as the released corridor total.

## Geographic acceptance: one corridor-level review

Use one independent desk-based review of the exact source snapshot and implementation head. The reviewer should reconcile the published NPS portage identities and distances, waterbody identity, Wood/Siskiwit alias, NPS campground references, authoritative shoreline geometry, mapped trail alignment, connected topology and material access contradictions. Distinguish a plausible source-representation offset from a genuine contradiction. Quantify approach gaps and keep them out of drawn route geometry and mileage. Field survey and exact landing coordinates are not required for this planning product.

Record one review receipt with:
- exact implementation head and original source SHA-256
- independent reviewer identity, role, separate session and review permalink
- evidence links, concise corridor summary and limitations
- accepted feature IDs and explicit exclusions (at minimum p5-a, p5-b, chippewa-area, chippewa-harbor and lake-whittlesey-chippewa-harbor)

The 22-point approach-gap ledger in `docs/isle-royale-planning-geography-release-standard.md` is diagnostic evidence, not 22 individually authenticated decisions. The production allowlist separately enforces the proposed water, place and portage scope and requires one connected water/portage graph with an accepted overnight campground.

## Engineering and owner acceptance

At the exact PR head:
- verify CI and the browser workflow for the direct user-directed trip-sketch interaction
- verify planning-tier isolation, explicit per-carry gap/evidence disclosures, persistence/restore, custom day endpoints and designated overnight status
- verify GPX/GeoJSON remain disabled for approximate planning geography
- verify the release loader rejects unsupported or disconnected geography, Chippewa/portage 5, missing overnight stops, unpinned or hash-mismatched assets
- verify production build excludes raw rehearsal data and only publishes the allowlisted runtime files when a valid pin exists

The owner reviews the preview and confirms the direct workflow at the relevant desktop and mobile widths. No separate creative-review receipt or per-feature signature is required for ordinary map features.

## Release contract

The production pin remains `null`. A future pin must contain the exact release network SHA-256, geographic receipt SHA-256, source revision and implementation head. The receipt must be independent, corridor-level, planning-only and source-backed. The build must fail closed if the pin, receipt, connected corridor or allowlisted feature inventory is incomplete. Until the receipt is recorded and owner experience acceptance is complete, the existing public planner remains unchanged.

No new paid infrastructure.
