# Planning geography acceptance standard and independent review packet
Owner direction, December 7, 2026: distinguish accepted trip-planning geography from surveyed navigation-grade geography. This document operationalizes that distinction for PR #32. It does not constitute independent approval, a claim of present-day conditions, or permission to merge.

## Product promise and scope
The product estimates distances, effort and day-to-day connectivity using authoritative published access descriptions and reconciled mapped geography. It is not a navigation chart, a survey, a live access-condition report, or a statement that a route is safe. Independent desk-based geographic acceptance is appropriate for that product promise. Field survey is not universally required. A known contradiction, uncertain connection identity, restricted access or unsupported mapped transition must still be excluded from routing. The original independently verified landing requirement is interpreted as independently verified **planning approach and transition**, not a surveyed point; no automatic promotion or weakening of release checks.

## Evidence levels (separate from runtime review flags)
- Reference only: published facility, named waterbody, or carry fact; not automatically routable.
- Corroborated planning candidate: identity and published access reconciled, original source provenance and positions retained, distances and unresolved gaps measured, image or separate authoritative description supports the access area. Not yet accepted.
- Accepted planning geography: independent qualified geographic review of exact source snapshot and specific approaches finds sufficient evidence for the stated planning use. Document uncertainty and limitations; no material unresolved contradiction. For any noncoincident water/land approach, retain both ends and a logical transition with quantified gap, never draw an invented line. The reviewer must decide whether that gap can be reasonably attributed to source representation or remains a real geographic conflict. A small offset alone is insufficient. Acceptance of general access is not acceptance of a particular exact landing.
- Surveyed navigation-grade: current field/survey evidence with appropriate accuracy and scope; not required for this product, and never inferred from prior levels.

The existing candidate-only rehearsal remains isolated. A real accepted-planning runtime contract must be separately reviewed before it can load any approved estimates. The current normal compiler requires coincident endpoints and reviewed assets; do not simply rename candidate-only to accepted, supply bogus review receipts, snap a trail into water, enable rehearsal in production, or remove the production preview exclusion. Maintain source and uncertainty on actual visitor-visible day/leg/approach, distinguish mapped water distance from omitted transition distance, retain authoritative carry mileage, and prevent unreviewed GPX/navigation claims. Unavailable/blocked connections remain unavailable, no straight-line fallback. Current park restrictions and operator arrangements remain separate checks. A limited pilot release must disclose coverage and disabled routes; do not describe it as whole-island routing.

## Reviewer rubric (each anchor; signed decision)
1. Identity: named waterbody and designated portage/camp/dock verified against NPS authority; Wood/Siskiwit alias specifically reviewed, no unreviewed channel assumption.
2. Provenance: source provider, dataset, date/revision, original point/line/polygon, artifact SHA and returned imagery extent; record any shared lineage or historical source limitation.
3. Geometry: water approach inside the original validated water component; mapped trail alignment and logical continuity, independent comparison to relevant source imagery or corroboration; exclude dock structure, artificial clip and restricted outlet. For gaps, classify likely mapping/registration offset, unknown, or contradicted. No numeric threshold alone is acceptance. Record distances and whether gap is omitted.
4. Access: authoritative evidence of designated paddle/camp/dock access; no contradiction with closures or observed geography. Canopy or seasonal wet terrain may justify qualified planning-area acceptance if reviewer explains why actual connection remains supported; cannot imply visible exact landing, depth, or guaranteed passage. Facility reference alone cannot substitute for water approach.
5. Outcome: accept-planning-estimate, return-for-correction, or exclude. Reviewer records evidence links, confidence scope, limitations and reason. Must accept all transitions used by the released corridor, or exclude them and re-run core scenario without unsupported routes. Independent reviewer identity, role, session and exact implementation SHA and dataset revision required.

## Evidence packet: exact tested implementation
- Tested head 14e9254142a112b53b314024acaa1d70e5765086.
- Live geographic run https://github.com/izworskic/isle-royale-outdoors/actions/runs/47951063252 (collect and visual both success), source artifact 16118956530, live pilot artifact 16117818237, visual evidence artifact 16119225748.
- Network revision rehearsal-2ed40ff057936d79458d; interactive-rehearsal-network.json SHA256 7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a; five-day-rehearsal.json SHA256 789bc5d36a72a4cf7f256d370ff8e107d9cb2d33add93e56effdcdfe83320856.
- All six regional source records acquired; island-coverage-receipt.json SHA256 217df57c24d8359ae53edb2c7fa641f1f110e6e22cc052312f6940fd0213a545. Federal NHD SHA256 4ad3d5461ebc6bdcff3d396b29893a268406b00b65841c5f58451c53a093fa70; national NPS trails SHA256 9d37c7caea1e180d3b14a5a621efe78f0a13d8491303cb4fa706b8324b9c28a6. Do not substitute state fallback.
- NOAA coastal comparison https://github.com/izworskic/isle-royale-outdoors/actions/runs/47951063411 (success); earlier measured receipt 16117024194. NOAA archive 2009 photography, target accuracy 2m, not current navigability.
- Returned-extent imagery https://github.com/izworskic/isle-royale-outdoors/actions/runs/47951063256 (success, all five target acquisitions), artifact 16119480765. Catalog dates are overlapping footprint metadata, not exact mosaic dates. Prior inspected four images: 16118229857; new P5-b image acquired, independent review required.
- Repository 47951063356, browser 47951063238, retained cartography/pressure 47951063261, weather 47951063240: all success. Vercel exact head success. Retained pressure run uses older snapshot; corrected five-day source run verifies current geometry, seven-day repeat must be run on corrected bundle before final approval. No claim of measured real-user completion.
- 10.779 estimated paddling mi, 4.6 official portage mi, 13.8 walking mi with double carry; excludes uncertain access gaps. 22 candidate anchors. The two intentionally separated dock hypotheses are not exact dock landings.

## Anchor decision ledger (author-prepared, independent decisions pending)
| ID | Water / role | Reference-to-approach m | Review focus | Independent decision |
|---|---|---:|---|---|
| p11-a | McCargoe carry | 23.70 | NOAA shoreline comparison; separate from ferry dock; NHD conflict near dock | Pending |
| p11-b | Chickenbone carry | 30.17 | Forested access, mapped trail end | Pending |
| p10-a | Chickenbone carry | 4.90 | Source alignment, wooded shore | Pending |
| p10-b | Livermore carry | 0.00 | Coincidence not survey | Pending |
| p9-a | Livermore carry | 25.09 | Southwest access corroborated; vegetation and spur | Pending |
| p9-b | LeSage carry | 14.27 | Shore indentation and trail | Pending |
| p8-a | LeSage carry | 17.25 | Narrow shore | Pending |
| p8-b | Richie carry | 25.18 | Access spur under trees | Pending |
| p2-a | Siskiwit carry | 14.18 | Shallow/vegetated bay | Pending |
| p2-b | Intermediate carry | 30.23 | Western access corroborated; canopy/wet area | Pending |
| p3-a | Intermediate carry | 0.00 | Coincidence not survey | Pending |
| p3-b | Richie carry | 20.20 | Rock/shallow shore | Pending |
| p4-a | Wood/Siskiwit carry | 17.65 | Alias and physical connection | Pending |
| p4-b | Whittlesey carry | 10.20 | Forested shoreline | Pending |
| p5-a | Whittlesey carry | 15.76 | Shallow shoreline | Pending |
| p5-b | Chippewa carry | 16.24 | NOAA corroboration; latest image acquired, inspect | Pending |
| west-chickenbone | Camp approach | 24.48 | Official paddle access; campsite vs approach | Pending |
| richie-canoe | Camp approach | 0.00 | Canoe-only camp, not hike-in camp; POI not landing | Pending |
| intermediate | Camp approach | 6.77 | Official access; separate camp and carry | Pending |
| wood | Camp approach | 3.78 | Official Wood/Siskiwit description | Pending |
| chippewa-area | Pickup water approach | 5.53 | Prior point on pier; revised image-derived water point; actual pickup arrangement separate | Pending |
| arrival | McCargoe arrival approach | 18.29 | Image-derived dock reference; source conflict and gap, distinct from p11-a | Pending |

Author disposition: 0/22 independently accepted; no claim of a verified landing. Reviewers should use original reference and candidate coordinates in hashed source artifact, not rounded display values. See prior access acceptance and corroboration review documents for specific NPS/Recreation.gov/imagery sources.

## Independent engineering and Experience OS
Independent high-risk engineering exact-head review required (separate agent session or qualified human). Prior P2 fix is implemented and regression tested; reviewer has not confirmed clearance. Review the geographic contract, evidence separation, import/export, omitted gaps, error states, worker limits and production isolation. Experience OS creative reviewer must inspect actual four-width screenshots, blind five-second task discovery, competing planner task comparison, six weighted dimensions, EVS >=90 each >=85, all vetoes clear; this author does not assign an independent score. Separate reviewer identities and receipts are mandatory. CI passing alone is not review. No merge/publication until these requirements and final production artifact contract are satisfied.
