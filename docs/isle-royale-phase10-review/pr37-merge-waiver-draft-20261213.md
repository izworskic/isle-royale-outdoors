# PR #37 — merge waiver record

**DRAFT — AWAITING CHRIS'S EXPLICIT AUTHORIZATION**

Repository: izworskic/isle-royale-outdoors  
PR: https://github.com/izworskic/isle-royale-outdoors/pull/37  
Branch: release/planner-acceptance-20261211  
Implementation commit assessed: 93d653f506592f2584537dfaf18fd1640957d3aa  
Fresh EVS scorecard: docs/isle-royale-phase10-review/experience-os-2.1-evs-93d653f-20261213.md

**This is a decision document, not a waiver already granted. Do not merge, mark ready, activate production, or populate owner-confirmation fields from this draft. Chris retains final authorization.**

## 1. Proposed waiver scope — only these named geographic items

The desk-evidence review has not established planning-grade landing/approach acceptance for these items. The following are the only geographic waivers proposed for Chris's decision:

1. **P8 — LeSage / Richie geographic pair:** waive the requirement to mark this pair accepted on the basis of the current desk evidence. Both ends remain candidate/unverified. Do not draw a connector, infer a landing, or add an omitted approach distance to mileage.
2. **P9 — Livermore / LeSage geographic pair:** waive the requirement to mark this pair accepted on the basis of the current desk evidence. Both ends remain candidate/unverified. Do not draw a connector, infer a landing, or add an omitted approach distance to mileage.
3. **Intermediate Lake Campground water approach:** waive the requirement to establish an accepted canoe landing/approach from the current desk evidence. The NPS campground designation/name is supported; the shoreline approach is not accepted.
4. **Independent geographic corridor receipt for the above named items only:** propose waiving the independent receipt requirement only for P8, P9 and the Intermediate Lake campground water approach. No independent reviewer, authenticated session, signature, geographic acceptance, or receipt is claimed.

These are proposed exceptions to acceptance requirements, not factual findings that the physical approaches exist or are usable. If Chris authorizes them, the planner must continue to label these items candidate/unverified and must not represent them as accepted navigation geography.

**Not waived:** P10/P11, other campground approaches, P6's published-distance conflict, other unresolved physical access anchors, unrelated geography, production activation, owner preview inspection, owner confirmation, merge authorization, or any unverified EVS veto unrelated to the three named geographic items.

## 2. Geographic evidence and exact limits

The committed P8/P9 evidence package is:
https://github.com/izworskic/isle-royale-outdoors/blob/c526f495ea62cea8fa532ebd194d1c9de2cb4af2/docs/isle-royale-phase10-review/p8-p9-geographic-evidence-package-20261213.md

The package compares NPS trail/access-trail features, generalized USGS 3DHP waterbody boundaries, retained NHD-lineage water masks and locked imagery context. It documents source-representation offsets and evidence limitations; none is a surveyed landing coordinate or proof of a traversable shoreline approach. NPS published portage identity/distance does not certify a landing. Imagery supports context but does not independently establish access.

### P8 / P9 proposed disposition

- **P8:** proposed waiver of acceptance only; retain LeSage and Richie endpoints and the pair as candidate/unverified.
- **P9:** proposed waiver of acceptance only; retain Livermore and LeSage endpoints and the pair as candidate/unverified.
- Do not draw a straight connector across any unresolved shoreline gap.
- Do not silently add gap distance to paddle or carry mileage.
- Do not claim current access, navigability, suitability, safety or a verified landing.
- Do not promote either pair into an accepted connected production corridor.

### Intermediate Lake Campground

- **PASS:** NPS designation/name as a designated campground.
- **NOT PASSED:** verified landing coordinate, canoe approach, shoreline access or current availability.
- **WAIVE PROPOSED:** accepted water-approach/landing requirement for this named campground only.
- The POI-to-waterbody comparison is not proof of access. Do not imply campsite availability, permit status or reservation.

### Remaining geography

- **P10/P11:** not accepted; not waived; remain candidate/unverified and excluded from any accepted corridor.
- **Other campground approaches:** not accepted; not waived; remain candidate/unverified.
- **P6:** remains excluded because its published-distance conflict is not waived.
- **Other unresolved physical access anchors:** not accepted and not waived.
- Production pin remains null; no candidate geometry is promoted by this waiver draft.

## 3. Gate-by-gate disposition

| Gate | Status | Evidence / exact disposition |
|---|---|---|
| Change-intake scope | PASS | Work remains within PR #37 and the existing planner. No sibling repository, production activation or new external data source. |
| Repository ownership boundary | PASS | Owning repository is izworskic/isle-royale-outdoors. Project instructions and architecture/release contracts were reviewed. |
| Branch synchronization at implementation head | PASS | At 93d653f: 56 commits ahead of main, 0 behind. Recheck after this documentation-only package commit. |
| Exact-head CI at implementation head 93d653f | PASS | 7/7 workflows and 9/9 individual checks completed successfully; Vercel combined status success. This result is for 93d653f, not for the follow-on documentation commit. |
| Unit/test suite at implementation head | PASS | 160 tests passed, 0 failed. The two new overnight-status regression tests passed. No tests were weakened or removed. |
| Browser workflow at implementation head | PASS | Exact-head expedition browser workflow completed successfully, including live sketch editing at 360, 390, 768 and 1440 px. |
| Agent responsive matrix | PASS | 360/390/768/1440; map loaded; no horizontal overflow; no JavaScript page errors. Agent inspection only. |
| Agent field-note persistence | PASS | Candidate day → enter notes → local save → reload → Restore saved draft → notes restored. Agent inspection only. |
| Vercel implementation preview | PASS | Deployment dpl_3qQ2NqVfCx3jMEYPt51uXr57uj7Y was READY and served exactly 93d653f. The follow-on documentation commit requires its own exact-head preview lookup. |
| Agent desktop preview inspection | PASS AS AGENT EVIDENCE ONLY | At approximately 08:24 America/Detroit on 2026-12-13, the exact 93d653f preview was inspected: 28 images decoded; map loading cleared; Topo/Aerial/Standard and Route/Explore; Reference only and Unverified approach legend; P8/P9 candidate markers; 73.03% historical partial-imagery disclosure; boat/arrival/pickup-first rail; candidate-only brief; 36 campground references and 16 official portages; no visual breakage. This is not owner confirmation. |
| Owner preview inspection | PENDING — NOT WAIVED | Chris must inspect the exact final-head preview. Agent browser inspection is not owner inspection. |
| Owner confirmation / merge authorization | PENDING — NOT WAIVED | Chris alone supplies final authorization. No owner confirmation is claimed. |
| Candidate-only and unverified labels | PASS | Candidate-only planning and unverified approach markers remain explicit. |
| Partial-imagery disclosure | PASS | “Aerial imagery partial · 73.03% historical audit” remains. It is historical and is not custom-route coverage or current imagery completeness. |
| Boat / arrival / pickup-first flow | PASS | Boat, arrival and pickup remain ahead of route construction; not-selected/not-confirmed and reservation caveats remain. |
| Portages-only deterministic connector rule | PASS | No shoreline connector was added. Only explicitly selected, documented portages are deterministic. |
| Planning-tier navigation export restrictions | PASS | GPX/GeoJSON navigation export remains disabled for unaccepted geography. |
| Source provenance | PASS AS EVIDENCE PROVENANCE ONLY | Existing NPS/USGS/NOAA source archives and hashes remain; provenance does not establish landing acceptance. |
| P8 geographic pair acceptance | **WAIVE PROPOSED** | P8 remains candidate/unverified; no connector, accepted landing or navigation claim. |
| P9 geographic pair acceptance | **WAIVE PROPOSED** | P9 remains candidate/unverified; no connector, accepted landing or navigation claim. |
| Intermediate Lake campground designation | PASS | NPS designation/name is supported. |
| Intermediate Lake campground water approach | **WAIVE PROPOSED** | No verified landing or canoe approach is established. |
| Independent geographic receipt for P8/P9 and Intermediate Lake approach | **WAIVE PROPOSED** | Limited to these three named items only. No independent signature or geographic acceptance is claimed. |
| P10/P11 acceptance | NOT PASSED — NOT WAIVED | Remain candidate/unverified and excluded from any accepted corridor. |
| Other campground approaches | NOT PASSED — NOT WAIVED | Remain candidate/unverified; no waiver proposed. |
| P6 | PASS AS EXCLUDED | Remains excluded; its distance conflict is not waived. |
| EVS weighted numeric threshold | PASS — 90.60 | Fresh exact-implementation-head scorecard at docs/isle-royale-phase10-review/experience-os-2.1-evs-93d653f-20261213.md. No numeric EVS waiver is required or proposed. |
| EVS false-geography veto | OPEN — NO BLANKET WAIVER | The draft proposes only the named geographic acceptance waivers above. It does not waive false-geography concerns for P10/P11, other campground approaches or other unresolved anchors. The broader veto remains open unless the remaining geography is independently resolved or excluded from any accepted route under an authorized release disposition. |
| EVS generic-identity veto | NOT VERIFIED — NOT WAIVED | No exact-head side-by-side rendered comparison with the two closest internal tools. |
| EVS accessibility/safety/privacy/source veto | NOT VERIFIED — NOT WAIVED | Focus behavior was sampled; no complete accessibility, source-rights or privacy audit is claimed. |
| Trip-creation subscore target ≥92 | NOT MEASURED — NOT WAIVED | Separate architecture target; no exact-head measurement is claimed. |
| p95 route-performance target <500 ms | NOT MEASURED — NOT WAIVED | No exact-head performance measurement is claimed. |
| Production activation pin | PASS AS FAIL-CLOSED CONTROL | Keep the pin null. This is not permission to activate production. |
| No new paid infrastructure | PASS | No paid service or new external data dependency was introduced. |
| No weakened tests | PASS | Existing tests remain; two regression tests were added. |
| Independent geographic review | NOT PERFORMED EXCEPT PROPOSED NAMED WAIVERS | No independent corridor signer or authenticated receipt is claimed. The waiver proposal does not manufacture one. |
| Independent engineering review | NOT PERFORMED — NOT WAIVED | CI and agent browser evidence establish verification, not an independent engineering sign-off. Any separately required independent review remains open. |

## 4. Exact-head evidence and preview

Implementation commit:
https://github.com/izworskic/isle-royale-outdoors/commit/93d653f506592f2584537dfaf18fd1640957d3aa

Exact implementation preview:
https://isle-royale-outdoors-9e5jwh7kd-izworski-gmailcoms-projects.vercel.app/isle-royale-map/expedition-preview/planner.html?sketch=1

Deployment dpl_3qQ2NqVfCx3jMEYPt51uXr57uj7Y was READY and served 93d653f. This is the implementation preview; after this waiver/scorecard documentation commit, retrieve and report the preview for the final PR head separately. Do not describe the 93d653f preview as serving a later documentation commit.

At implementation head 93d653f, GitHub Actions runs were:
- Repository verification: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49114496018
- Live cartography acceptance: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49114496008
- Coastal source archive: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49114496017
- Phase 5 diagnostics: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49114496030
- Phase 6 diagnostics: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49114496033
- Phase 7 diagnostics: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49114496060
- Expedition browser preview: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49114496157

The 93d653f check results do not substitute for the required exact-head recheck after this documentation-only package commit.

## 5. Documentation-path reconciliation

The previously claimed docs/acceptance/... paths are not present in the current repository tree; the docs/acceptance directory is absent.

The actual existing scorecard path is:
docs/isle-royale-phase10-review/experience-os-2.1-evs-20261213.md

That file is the earlier c526f495 assessment and records 89.45. It is historical and is not the current implementation-head assessment.

The prior iteration scorecard is:
docs/isle-royale-phase10-review/experience-os-2.1-evs-7dfd018-20261213.md

It assesses 7dfd018 and records 90.60. It is retained as the prior iteration record.

The fresh current implementation-head scorecard is:
docs/isle-royale-phase10-review/experience-os-2.1-evs-93d653f-20261213.md

This waiver is stored at:
docs/isle-royale-phase10-review/pr37-merge-waiver-draft-20261213.md

Do not cite a missing docs/acceptance/... path as an existing artifact.

## 6. Conditions and owner decision

If Chris authorizes the proposed geographic waivers, the implementation must still:

1. Keep P8/P9 and the Intermediate Lake campground water approach explicitly candidate/unverified. No landing, access, navigability or safety claim may be added.
2. Keep P10/P11, other campground approaches and all other unwaived approaches candidate/unverified or excluded; do not add them to an accepted corridor.
3. Keep the production activation pin null and preserve fail-closed behavior.
4. Chris must inspect the exact final-head Vercel preview and provide owner findings. The recorded agent inspection is not owner inspection.
5. Reconfirm final-head CI is terminal green and branch synchronization is current after this documentation commit.
6. Explicitly authorize the PR merge. This draft itself is not authorization.

**Current verdict: DRAFT PACKAGE FOR CHRIS'S DECISION — NOT MERGE-AUTHORIZED.**  
The only geographic waivers proposed are P8, P9 and the Intermediate Lake campground water approach, including the independent geographic receipt for those items. Numeric EVS passes at 90.60; no numeric EVS waiver is proposed. The broader false-geography veto and all unrelated not-verified gates remain open. Owner preview inspection, owner confirmation and merge authorization are not waived.
