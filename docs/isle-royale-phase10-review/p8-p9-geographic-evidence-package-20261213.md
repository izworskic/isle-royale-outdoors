# P8/P9 geographic evidence package — desk review, not acceptance

**Experience OS 2.1 · Product Engineering OS · change-intake**  
Repository: \`izworskic/isle-royale-outdoors\` · PR #37 · implementation head reviewed: \`c526f495ea62cea8fa532ebd194d1c9de2cb4af2\`  
Disposition: **HOLD — P8 not signer-ready; P9 not signer-ready.** This is a source reconciliation package, not a geographic signature, owner confirmation, or release authorization.

## Decision

The newly checked NPS national trail geometry improves the evidence of a connected access-trail network, but it does not establish that the shoreline-side transition is a continuous, unambiguous planning-grade approach. NPS trail attributes do not provide a usable positional-accuracy statement for these four features. The small offsets below are comparisons to generalized USGS 3DHP waterbody boundaries, not surveyed landing gaps. A nearby POI or a line joining the portage corridor is not proof of a landing.

Accordingly, desk evidence **cannot close either pair** under \`docs/isle-royale-planning-geography-release-standard.md\`. Do not ask an independent signer to convert these unresolved source representations into an acceptance. A future signer can use this package as a starting index, but first needs source-level endpoint corroboration sufficient to explain each water-to-trail transition. Production pin remains \`null\`; fail closed.

## Per-approach findings

| Pair / end | NPS Public Trails feature | NPS access-trail to USGS 3DHP waterbody-boundary offset | Connection to Indian Portage Trail geometry | Finding |
|---|---:|---:|---:|---|
| P8 — LeSage south | 10105 | 12.1 m | approximately 0.0 m | Candidate only; shoreline join unresolved |
| P8 — Richie north | 10343 | 6.2 m | approximately 0.0 m | Candidate only; shoreline join unresolved |
| P9 — Livermore southwest | 8421 | 4.5 m | approximately 0.0 m | Candidate only; shoreline join unresolved |
| P9 — LeSage northwest | 8047 | 9.5 m | approximately 0.2 m | Candidate only; shoreline join unresolved |

The corridor connections are useful: each access-trail feature meets the published NPS Indian Portage Trail linework within about 0–0.2 m. The separate waterbody offsets are also small. Neither result establishes that the access trail actually reaches the water at the modeled point. The NPS feature records do not supply a defensible horizontal-accuracy value or a current field observation. USGS 3DHP water polygons are generalized hydrography, not a shoreline survey.

### P8 — LeSage / Richie

- **LeSage end:** feature 10105 is a mapped access-trail candidate; its nearest waterbody-boundary comparison is 12.1 m. The official NPS Lake LeSage–Lake Richie portage description supports the carry identity and published carry information, not the exact shoreline endpoint.
- **Richie end:** feature 10343 is a mapped access-trail candidate; boundary offset is 6.2 m. The same official carry description supports the corridor identity, not the physical water-to-trail transition.
- **Pair decision:** **NOT SIGNER-READY.** Both trail features connect to the corridor line, but the endpoint-to-water transition remains unverified. Do not treat either offset as an accepted gap or join.

### P9 — Livermore / LeSage

- **Livermore end:** feature 8421; boundary offset 4.5 m. The official NPS Lake Livermore–Lake LeSage portage description supports the named carry and published distance, not an exact landing.
- **LeSage end:** feature 8047; boundary offset 9.5 m. The same official carry description supports the corridor identity, not the physical shoreline transition.
- **Pair decision:** **NOT SIGNER-READY.** The geometry is consistent with a plausible access-trail connection, but no source checked establishes a continuous, unambiguous shoreline approach at both ends.

## Overnight campground evidence

**Intermediate Lake Campground** is identified in the NPS Greenstone Campground Table as a designated campground. The NPS POI reference compared with the USGS waterbody polygon is about 6.77 m from its boundary. This supports the existence/designation of an overnight stop and gives a useful map reference; it does **not** establish a landing coordinate, a canoe approach, present campsite availability, or current access conditions. Keep the campground designation distinct from the unresolved P8/P9 shoreline joins.

## Authoritative sources checked

| Source | URL | Establishes | Does not establish |
|---|---|---|---|
| NPS portage: Livermore–LeSage | https://www.nps.gov/thingstodo/portage-from-lake-livermore-to-lake-lesage.htm | Official carry identity, description and published distance | Exact shoreline landing, trail endpoint accuracy, current access |
| NPS portage: LeSage–Richie | https://www.nps.gov/thingstodo/portage-from-lake-lesage-to-lake-richie.htm | Official carry identity, description and published distance | Exact shoreline landing, trail endpoint accuracy, current access |
| NPS Public Trails, National Dataset, layer 0; queried features 10105, 10343, 8421, 8047 | https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Trails_Geographic/FeatureServer/0/query?objectIds=10105%2C10343%2C8421%2C8047%26outFields=OBJECTID%2CTRLNAME%2CXYACCURACY%2CMAPMETHOD%2CMAPSOURCE%2CSOURCEDATE%2CNOTES%2CUNITCODE%2CEDITDATE%26returnGeometry=true%26outSR=4326%26f=pjson | Published trail feature geometry and corridor-line connectivity | Surveyed alignment, reliable XY accuracy, trail condition, or a verified landing |
| USGS 3D Hydrography Program, FeatureServer layer 60 | https://3dhp.nationalmap.gov/arcgis/rest/services/usgs_3dhp_all/FeatureServer/60 | Named waterbody polygons and their mapped extents | Survey-grade shoreline, canoe access, exact landing or current conditions |
| NPS Public POIs, Geographic, layer 0 | https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_POIs_Geographic/FeatureServer/0 | Published point-of-interest references, including campground reference context | A POI point as a landing, shoreline junction, or access guarantee |
| NPS Greenstone Campground Table | https://www.nps.gov/isro/planyourvisit/greenstone-campground-table.htm | Designated campground names and official campground information | Current availability, reservations, physical landing coordinates |
| NPS Superintendent’s Compendium | https://www.nps.gov/isro/learn/management/superintendents-compendium.htm | Park rules and restrictions relevant to lawful use | Physical approach geometry or present site conditions |
| Existing NOAA 2009 archive-photo comparison | https://github.com/izworskic/isle-royale-outdoors/blob/c526f495ea62cea8fa532ebd194d1c9de2cb4af2/docs/isle-royale-landing-imagery-review-20261207.md | Historical shoreline context recorded in the repository evidence | Current shoreline, current navigability, surveyed landing, or canopy-free proof at each approach |

**Source limits:** NPS public trail geometry is not a field survey; the relevant positional-accuracy/source-date attributes are unknown or unpopulated. USGS 3DHP is a waterbody representation, not a surveyed shore edge. The NOAA imagery is archival (2009), not current access evidence. NPS portage pages establish official carries and distances, not exact landing coordinates. The campground table establishes designation, not availability or approach geometry.

## What would change the decision

A qualified independent geographic reviewer would need to inspect, for all four endpoints, the exact source geometries with the waterbody and trail endpoints overlaid on georeferenced, rights-cleared imagery or another authoritative source that visibly resolves the water-to-trail transition. The reviewer must identify the exact source versions/IDs, positional limitations, and why the observed geometry is a plausible planning-grade join under the repository standard. If canopy or image resolution leaves the transition ambiguous, obtain an authoritative NPS endpoint clarification or suitable georeferenced field observation. Do not infer the join from the small offset alone.

After evidence is sufficient, the independent reviewer—not the implementer—must record the corridor-level decision, accepted/excluded feature IDs, limitations, reviewer identity/role/session and permalink on the exact implementation head. Engineering CI and owner experience review remain separate gates.

## Release controls

- P8: **candidate / unverified / not accepted**.
- P9: **candidate / unverified / not accepted**.
- Production release pin: **null**; fail closed.
- No production activation, no merge, no owner confirmation, and no self-signature.
- Governing contract: [planning-geography release standard](https://github.com/izworskic/isle-royale-outdoors/blob/c526f495ea62cea8fa532ebd194d1c9de2cb4af2/docs/isle-royale-planning-geography-release-standard.md).
