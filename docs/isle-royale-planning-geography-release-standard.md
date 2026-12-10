# Isle Royale planning-geography release standard

Owner direction, December 8, 2026: this is a user-directed trip sketch, not a navigation system or automatic expedition optimizer. Use authoritative published portage connectivity and distances, designated campground references, authoritative shoreline geometry, ordinary source reconciliation, and clear uncertainty labels. Do not require field surveys, exact landing coordinates, or a separately authenticated receipt for every ordinary map feature.

## Product promise

The planner lets a paddler choose a start, add water points, connect a published carry by selecting its two ends, and designate a day endpoint. It estimates paddle, carry and walking effort and retains the itinerary. A day endpoint is not automatically a designated overnight campsite or a statement of safe/legal access. Only an NPS-designated campground may be marked as a verified overnight stop. Custom user-selected endpoints remain valid trip-sketch endpoints and must carry a clear warning.

The tool is not a navigation chart, survey, live access-condition report, or statement that a route is safe. Approximate water/land joins are acceptable for planning when source identity and published connectivity agree. Keep the two approach endpoints and measured gap; never draw an invented line across the gap or include it in mapped mileage. A material contradiction, uncertain waterbody identity, restricted access or unsupported transition must be excluded.

## Simple, testable release checks

1. **Source provenance.** Preserve the original candidate network and report. Verify the source SHA-256, source revision, NHD/NPS dataset identity and relevant imagery references. The current source network SHA-256 is `7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a`. The source snapshot is candidate evidence, not accepted runtime data.
2. **Corridor identity.** Use the published NPS portage table for waterbody names, official carry identities and distances. The proposed corridor is limited to portages 2, 3, 4, 8, 9, 10 and 11, with the Wood Lake / Siskiwit Lake alias explicitly preserved. No automatic promotion of other official portages.
3. **Mapped joins.** Compare the source water polygons, NPS trail/carry geometry, NPS access descriptions and relevant imagery. Quantify noncoincident approaches and classify them as plausible source-representation offsets, unresolved, or materially contradictory. A small distance alone is not proof. Exact landing coordinates and field survey are not release requirements.
4. **Connected scope.** The runtime bundle may contain only the allowlisted interior waters, named stops and portages. Every included waterbody must belong to one connected graph through allowed portages; every named place must attach to an included waterbody; at least one accepted overnight campground must remain. Exclude Chippewa Harbor, its pickup approach and portages 5 and 6. Exclude any other unsupported connector rather than blocking the sound remainder.
5. **One independent corridor review.** Record one independent desk-based review for the exact source snapshot and implementation head. The review should give a concise feature-level disposition for the corridor, the accepted and excluded feature IDs, evidence links, summary, limitations, reviewer identity/role/session and a permalink. The 22-point gap ledger below is diagnostic context, not 22 individually signed or authenticated decisions. A generic CI or code review is not geographic acceptance.
6. **Engineering verification.** At the exact head, test the direct user workflow, route connectivity, planning-tier isolation, portage-gap disclosure, persistence/restore, offline field notebook, disabled GPX/GeoJSON exports, release allowlist and fail-closed pin behavior. A planning trip must not accept a portage that omits the planning-gap metadata.
7. **Owner experience check.** The owner reviews the preview and confirms the direct workflow: choose start, add water points, connect a published portage, close a day at either a custom endpoint or designated campground, and continue the next day. No separate creative-review receipt or weighted score is required for this routine workflow.

## Runtime and disclosure contract

- Planning estimates are distinct from candidate rehearsal and from surveyed/navigation-grade data.
- The approach gaps at portages are separately quantified, omitted from the drawn route and excluded from mapped mileage. Show each carry's source evidence ID and gap values in both the interactive day summary and offline field notebook.
- A custom day endpoint is valid without a campsite claim. Display that it is not a designated overnight campground and that lawful access/overnight arrangements must be confirmed. Rest days and verified overnight stops still require a designated campground.
- The public planner must not load candidate rehearsal files or arbitrary user-supplied network JSON. It loads only a pinned, reviewed, allowlisted connected corridor.
- No GPX or GeoJSON navigation export for approximate planning geography. A missing pin, missing asset, hash mismatch, unsupported connector, disconnected network or missing overnight campground fails closed.
- No new paid infrastructure.

## Source evidence packet

- Original candidate network: `public/isle-royale-map/expedition-preview/interactive-rehearsal-network.json`; SHA-256 above; original acquisition artifact 16130263643.
- Five-day rehearsal report: `public/isle-royale-map/expedition-preview/five-day-rehearsal.json`. Its 22 anchor points are retained for diagnostic comparison only.
- Federal NHD SHA-256: `4ad3d5461ebc6bdcff3d396b29893a268406b00b65841c5f58451c53a093fa70`.
- National NPS trails SHA-256: `9d37c7caea1e180d3b14a5a621efe78f0a13d8491303cb4fa706b8324b9c28a6`.
- NOAA coastal comparison uses 2009 archive photography. It is historical shoreline corroboration, not current navigability or a survey.
- Relevant NPS references:
  - https://www.nps.gov/thingstodo/portage-from-mccargoe-cove-to-chickenbone-lake.htm
  - https://www.nps.gov/thingstodo/portage-from-lake-livermore-to-lake-lesage.htm
  - https://www.nps.gov/thingstodo/portage-from-lake-lesage-to-lake-richie.htm
  - https://www.nps.gov/thingstodo/portage-from-lake-richie-to-chippewa-harbor.htm
  - https://www.nps.gov/isro/planyourvisit/greenstone-campground-table.htm
  - https://www.nps.gov/isro/learn/management/superintendents-compendium.htm
- The earlier 4.6-mile official-carry summary includes excluded portage 5 and must not be reused as the released corridor total. Recompute totals from the selected allowlisted carries.

## Diagnostic approach-gap ledger

The 22 source anchors below preserve the current measured reference-to-approach offsets. They help the corridor reviewer identify where to look; they are not separate release gates or individually authenticated receipts.

| ID | Water / role | Reference-to-approach m | Review focus |
|---|---|---:|---|
| p11-a | McCargoe carry | 23.70 | NOAA shoreline comparison; distinct from ferry dock; NHD conflict near dock |
| p11-b | Chickenbone carry | 30.17 | Forested access, mapped trail end |
| p10-a | Chickenbone carry | 4.90 | Source alignment, wooded shore |
| p10-b | Livermore carry | 0.00 | Coincidence is not survey |
| p9-a | Livermore carry | 25.09 | Southwest access corroboration; vegetation and spur |
| p9-b | LeSage carry | 14.27 | Shore indentation and trail |
| p8-a | LeSage carry | 17.25 | Narrow shore |
| p8-b | Richie carry | 25.18 | Access spur under trees |
| p2-a | Siskiwit carry | 14.18 | Shallow/vegetated bay |
| p2-b | Intermediate carry | 30.23 | Western access corroborated; canopy/wet area |
| p3-a | Intermediate carry | 0.00 | Coincidence is not survey |
| p3-b | Richie carry | 20.20 | Rock/shallow shore |
| p4-a | Wood/Siskiwit carry | 17.65 | Alias and physical connection |
| p4-b | Whittlesey carry | 10.20 | Forested shoreline |
| p5-a | Whittlesey carry | 15.76 | Excluded from this release |
| p5-b | Chippewa carry | 16.24 | Excluded from this release |
| west-chickenbone | Camp approach | 24.48 | Official paddle access; campsite vs approach |
| richie-canoe | Camp approach | 0.00 | Canoe-only camp, not hike-in camp; POI is not a landing |
| intermediate | Camp approach | 6.77 | Official access; separate camp and carry |
| wood | Camp approach | 3.78 | Official Wood/Siskiwit description |
| chippewa-area | Pickup water approach | 5.53 | Excluded; pier point and actual pickup arrangement differ |
| arrival | McCargoe arrival approach | 18.29 | Dock-area reference; distinct from p11-a |

## Current status

No independent corridor-level geographic review is recorded, and the production release pin remains null. The source network is still candidate evidence. Do not describe the corridor as accepted or activate it until the one corridor-level review is recorded, exact-head engineering checks pass, and the owner completes the experience check.
