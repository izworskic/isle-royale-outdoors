# PR #37 — merge waiver record

**DRAFT — AWAITING CHRIS'S EXPLICIT AUTHORIZATION**

Repository: izworskic/isle-royale-outdoors  
PR: https://github.com/izworskic/isle-royale-outdoors/pull/37  
Branch: release/planner-acceptance-20261211  
Implementation commit: 7dfd018924d1274a4e33c048928d09ac01133898

**This is a decision document, not a waiver already granted. Do not merge, mark ready, activate production, or populate owner-confirmation fields from this draft.** Chris retains final authorization.

## 1. Proposed waiver scope

The desk evidence hunt is exhausted for the named items. The following are the only geographic waivers proposed here:

1. **P8 — LeSage / Richie geographic pair acceptance:** waive the requirement to mark this pair accepted on the basis of the current desk evidence. No acceptance is claimed; the pair remains candidate/unverified.
2. **P9 — Livermore / LeSage geographic pair acceptance:** waive the requirement to mark this pair accepted on the basis of the current desk evidence. No acceptance is claimed; the pair remains candidate/unverified.
3. **Intermediate Lake Campground water approach:** waive the requirement to establish an accepted canoe landing/approach for this designated campground from the current desk evidence. The NPS campground designation itself is supported; the shoreline approach is not accepted.
4. **Independent geographic corridor receipt for the above named items:** propose waiving the independent receipt only for P8, P9 and the Intermediate Lake campground approach. No independent reviewer, signature, authenticated session, or geographic acceptance is claimed.

These proposals do **not** waive or accept P10/P11, other campground approaches, other unresolved physical access anchors, or any separate production activation requirement. Those remain candidate-only or excluded.

## 2. Geographic evidence and exact limits

### P8 / P9

The committed evidence package is:

https://github.com/izworskic/isle-royale-outdoors/blob/c526f495ea62cea8fa532ebd194d1c9de2cb4af2/docs/isle-royale-phase10-review/p8-p9-geographic-evidence-package-20261213.md

It records the following NPS Public Trails access-trail comparisons to generalized USGS 3DHP waterbody boundaries:

| Pair / end | NPS feature | Offset |
|---|---:|---:|
| P8 — LeSage south | 10105 | 12.1 m |
| P8 — Richie north | 10343 | 6.2 m |
| P9 — Livermore southwest | 8421 | 4.5 m |
| P9 — LeSage northwest | 8047 | 9.5 m |

Each access-trail feature meets the published Indian Portage Trail corridor linework within approximately 0–0.2 m. This supports corridor continuity, not the final water-to-trail transition. NPS feature positional accuracy is not established. The offsets are not surveyed landing gaps and are not accepted coordinates. The official NPS carry descriptions establish carry identity and published distance, not exact landing positions.

**Proposed disposition:** WAIVE the acceptance requirement for P8 and P9 for this PR decision only; retain both pairs as candidate/unverified. Do not draw a connector across the gap, add gap distance to mapped mileage, or claim a verified landing.

### Intermediate Lake Campground

The NPS Greenstone Campground Table establishes Intermediate Lake Campground as a designated campground. The NPS POI reference is approximately 6.77 m from the generalized USGS waterbody boundary.

- **Pass:** campground designation/name as an NPS-designated campground.
- **Not passed:** a verified landing coordinate, canoe approach, or current access.
- **Not established:** present campsite availability or reservation status.

**Proposed disposition:** WAIVE only the accepted water-approach/landing requirement for this designated campground. Do not waive or alter the NPS designation fact, and do not claim that the 6.77 m comparison proves access.

### Remaining geography

- **P10/P11:** remain candidate/unverified; no waiver proposed; keep excluded from any accepted corridor.
- **Other campground approaches:** remain candidate/unverified; no waiver proposed.
- **P6:** remains excluded. Its published-distance conflict is not waived.
- **Other unresolved physical access anchors:** not accepted and not waived by this draft.
- The planning-geography standard's connected-corridor and accepted-overnight requirements are not satisfied by the evidence alone. Any accepted runtime corridor must remain disabled unless the relevant gates are separately satisfied or explicitly waived by Chris.

## 3. Gate-by-gate disposition

| Gate | Status | Evidence / proposed action |
|---|---|---|
| Change-intake scope | PASS | Work is confined to PR #37 and the existing planner. No sibling repository, source-network change or production activation. |
| Repository ownership boundary | PASS | Repository AGENTS.md reviewed; no cross-repository implementation copied. |
| Branch synchronization | PASS at implementation commit | Branch was 53 commits ahead and 0 behind main. Recheck final documentation head before merge. |
| Exact-head engineering CI | PASS at implementation commit | 7/7 workflows terminal success; exact-head run links below. Final documentation-only head must also reach terminal green. |
| Unit/test suite | PASS at implementation commit | 158 tests passed, 0 failed; three new field-note tests passed. Existing tests were not weakened or removed. |
| Browser acceptance | PASS at implementation commit | Expedition browser workflow passed, including the four-width live-sketch build/edit step. |
| Vercel implementation preview | PASS at implementation commit | READY deployment dpl_22eFqJGKgVQMLf7vfSgoRChyhhNT serves 7dfd018924d1274a4e33c048928d09ac01133898. Obtain the final documentation-head preview separately. |
| Agent rendered matrix | PASS | 360, 390, 768 and 1440 px; map loaded, no horizontal overflow, no JavaScript page errors. Agent inspection only. |
| Agent notes save/restore exercise | PASS | McCargoe dock candidate → start day → enter notes → local save → reload → Restore saved draft → notes restored. |
| Owner preview inspection | PENDING — NOT WAIVED | Chris must inspect the exact final-head preview. Agent browser inspection is not owner confirmation. |
| Owner confirmation / merge authorization | PENDING — NOT WAIVED | Chris alone grants final authorization. No owner confirmation is claimed. |
| Candidate-only and unverified labels | PASS | New brief reports candidate-only/planning-tier state; existing candidate disclosures preserved. |
| Partial-imagery disclosure | PASS | Historical 73.03% imagery audit remains labelled historical/partial, not current or custom-route coverage. |
| Boat / arrival / pickup-first flow | PASS | Existing transport-first flow and reservation cautions are unchanged. |
| Portages-only deterministic connector rule | PASS | No new deterministic connector was added. Published portage selection remains explicit; endpoint/gap tests remain enabled. |
| Planning-tier navigation export restrictions | PASS | Existing disabled GPX/GeoJSON behavior and tests unchanged. |
| Source provenance | PASS as evidence provenance only | Existing source hashes and NPS/USGS evidence package retained. Provenance does not establish landing acceptance. |
| P8 geographic pair acceptance | **WAIVE PROPOSED** | Both endpoints remain candidate/unverified; see exact evidence table above. |
| P9 geographic pair acceptance | **WAIVE PROPOSED** | Both endpoints remain candidate/unverified; see exact evidence table above. |
| Intermediate Lake campground designation | PASS | NPS Greenstone Campground Table identifies the designated campground. |
| Intermediate Lake campground water approach | **WAIVE PROPOSED** | The 6.77 m POI/boundary comparison does not establish a landing or canoe approach. |
| Independent geographic receipt for P8/P9 and Intermediate approach | **WAIVE PROPOSED** | Waiver applies only to the named items. No signature or independent acceptance is claimed. |
| P10/P11 acceptance | NOT PASSED — NOT WAIVED | Keep candidate/unverified and excluded from any accepted corridor. |
| Other campground approaches | NOT PASSED — NOT WAIVED | Keep candidate/unverified; no waiver proposed. |
| P6 | PASS AS EXCLUDED | Remains excluded; no automatic connector. |
| EVS weighted numeric threshold | PASS — 90.60 | Fresh scorecard: docs/isle-royale-phase10-review/experience-os-2.1-evs-7dfd018-20261213.md. No numeric EVS waiver required. |
| EVS false-geography veto | **WAIVE PROPOSED ONLY FOR NAMED GEOGRAPHIC ITEMS** | Remains open until Chris explicitly accepts the P8/P9 and Intermediate approach waivers. |
| EVS generic-identity veto | NOT VERIFIED — NOT WAIVED | No exact-head side-by-side comparison with the two closest internal tools. |
| EVS accessibility/safety/privacy/source veto | NOT VERIFIED — NOT WAIVED | Focus behavior was sampled; no complete accessibility, source-rights or privacy audit is claimed. |
| Trip-creation subscore target ≥92 | NOT MEASURED — NOT WAIVED | Architecture target; no separate trip-creation scorecard was run. |
| p95 route performance target <500 ms | NOT MEASURED — NOT WAIVED | Architecture target; no exact-head performance measurement was run. |
| Production activation pin | PASS AS FAIL-CLOSED CONTROL | Keep production pin null. This is not permission to activate. |
| No new paid infrastructure | PASS | No paid service or new external data dependency introduced. |
| Independent creative review | NOT REQUIRED BY GEOGRAPHY STANDARD FOR THIS ROUTINE WORKFLOW; NOT CLAIMED | No separate creative-review receipt is required by the geography standard. No independent creative reviewer is claimed. |
| Independent engineering review | NOT PERFORMED — NOT WAIVED | Exact-head CI and agent browser review provide engineering verification, not independent signoff. If a separate Product Engineering OS policy requires an independent engineering reviewer, that gate remains open; no independent review is fabricated. |

## 4. Exact engineering evidence links

- Implementation commit: https://github.com/izworskic/isle-royale-outdoors/commit/7dfd018924d1274a4e33c048928d09ac01133898
- Repository verification, 158/158 tests: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49111899196
- Expedition browser workflow: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49111899167
- Live cartography acceptance: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49111899148
- Phase 5 diagnostics: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49111899182
- Phase 6 diagnostics: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49111899142
- Phase 7 diagnostics: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49111899183
- Coastal source archive: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49111899178
- Browser evidence artifact: https://api.github.com/repos/izworskic/isle-royale-outdoors/actions/artifacts/16675551726/zip
- Browser artifact SHA-256: 0866abe62d803878b8cd469b61d16f8c0eddc9721504e45830a22db5adcf3485
- Implementation preview: https://isle-royale-outdoors-nu5ty91by-izworski-gmailcoms-projects.vercel.app/isle-royale-map/expedition-preview/planner.html?sketch=1

The implementation preview and agent browser results do not constitute owner preview inspection.

## 5. Conditions and owner decision

If Chris authorizes the proposed geographic waivers, the implementation must still:

1. Keep P8/P9 and the Intermediate Lake campground approach explicitly candidate/unverified. No landing, access, or navigation claim may be added.
2. Keep P10/P11 and all other unwaived approaches excluded from any accepted runtime corridor.
3. Keep the production activation pin null and preserve fail-closed behavior.
4. Inspect the exact final-head Vercel preview and provide owner findings in the PR/chat. Do not relabel agent inspection as owner inspection.
5. Reconfirm final-head CI is terminal green and the branch is synchronized.
6. Explicitly authorize the PR merge. This draft itself is not authorization.

**Current verdict: PACKAGE PREPARED FOR OWNER DECISION — NOT MERGE-AUTHORIZED.**  
The proposed waivers are limited to P8, P9, and the Intermediate Lake campground water approach. EVS numeric threshold passes; the EVS false-geography veto is proposed for waiver only insofar as it corresponds to those named items. Other not-verified gates remain open and are not silently waived.
