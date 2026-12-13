# Experience OS 2.1 EVS — exact-head planner scorecard

**Experience OS 2.1 · Product Engineering OS · change-intake**  
Product: Isle Royale Expedition Planner · repository: izworskic/isle-royale-outdoors · PR #37  
Implementation head assessed: 93d653f506592f2584537dfaf18fd1640957d3aa  
Assessment: same-agent, evidence-based rendered review. This scorecard is not an independent geographic receipt, owner confirmation, release authorization, or merge approval.

## 1. Change-intake and exact scope

This is the current exact-head assessment of the planner iteration containing the expedition brief, day-specific field notes, and the follow-up correction to overnight status semantics.

The 93d653f correction:
- Prevents custom day endpoints from being counted as overnight stops.
- Separates NPS-designated campground status from candidate/unverified overnight approaches.
- Adds explicit wording that NPS campground designation does not confirm landing access or current availability.
- Adds regression coverage for custom endpoints and the distinction between NPS-designated and candidate overnight stops.

The correction does not add or accept any water-to-trail connector, landing, portage, campground approach, route corridor, or production asset. It does not change the geographic source network, water masks, portage geometry, production pin, or production route.

Existing product constraints remain intact:
- Candidate-only planning and unverified approach labels remain visible.
- Historical aerial imagery coverage remains explicitly partial; the 73.03% figure is a historical audit, not custom-route coverage.
- Boat, arrival and pickup remain ahead of route construction.
- Only explicitly selected, documented portages are deterministic; no shoreline connector is inferred.
- The production activation pin remains null. GPX/GeoJSON navigation export remains disabled for unaccepted geography.

## 2. Evidence reviewed

### Exact-head engineering evidence

Implementation commit: https://github.com/izworskic/isle-royale-outdoors/commit/93d653f506592f2584537dfaf18fd1640957d3aa  
PR: https://github.com/izworskic/isle-royale-outdoors/pull/37

At implementation head 93d653f:
- 7/7 GitHub Actions workflows completed successfully.
- 9/9 exact-head check runs completed successfully.
- Repository verification: 160 tests passed, 0 failed.
- The two overnight-status regression tests passed:
  - Custom day endpoints are never counted as overnight stops.
  - Overnight summary distinguishes NPS designation from unverified candidate stops.
- Vercel deployment dpl_3qQ2NqVfCx3jMEYPt51uXr57uj7Y was READY and served exactly 93d653f.

Exact implementation preview:
https://isle-royale-outdoors-9e5jwh7kd-izworski-gmailcoms-projects.vercel.app/isle-royale-map/expedition-preview/planner.html?sketch=1

The exact-head browser workflow completed successfully. The agent-rendered matrix covered 360, 390, 768 and 1440 CSS-pixel widths; the map loaded, body width did not exceed viewport width, no horizontal overflow was found, and no JavaScript page errors were reported. The 390-pixel interaction exercise created a candidate day, entered field notes, confirmed local persistence, reloaded, used Restore saved draft and confirmed that the notes returned.

### Agent preview inspection supplied in this review

An agent inspection record supplied in this chat states that the exact 93d653f implementation preview was opened at desktop width at approximately 08:24 America/Detroit on 2026-12-13. The recorded observations were:

- 28 map images decoded and the loading state cleared.
- “Plan your paddling expedition”; Topo/Aerial/Standard and Route/Explore controls.
- Legend distinguishes Reference only and Unverified approach; P8/P9 candidate markers remain.
- “Aerial imagery partial · 73.03% historical audit” remains visible.
- The right rail remains boat/arrival/pickup-first and says boat and pickup are not selected/not confirmed; schedule-is-not-a-reservation wording remains.
- Expedition brief reports Candidate-only, Trip days 0, Overnight status Not selected, Carry approaches None selected, and says NPS designation does not confirm landing access.
- Candidate-only planning and no-independently-verified-landing wording remains.
- 36 campground references and 16 official portages remain.
- No desktop visual breakage was observed.

This is recorded as agent inspection evidence only. It is not owner preview inspection, owner confirmation, an independent geographic review, or a signed receipt.

## 3. Six-dimension EVS

Experience OS 2.1 weights are fixed: Utility 25%, Decision clarity 20%, Visual/emotional 20%, Interaction 15%, Communication 10%, Return/distinctiveness 10%. Each dimension must be at least 85 and weighted EVS at least 90. Do not round up. Scores are based on rendered evidence; engineering effort and test counts do not earn creative points.

| Dimension | Weight | Score | Evidence and limits |
|---|---:|---:|---|
| Utility | 25% | **89** | A real multi-day canoe-trip sketch supports start selection, water stops, named portages, day endpoints, saved field notes, effort summary and trip-state next action. Geography remains candidate-only; no accepted connected corridor or verified landing is claimed. |
| Decision clarity | 20% | **90** | The map and trip brief lead. Boat/arrival/pickup remains first. The 93d653f correction prevents a custom day endpoint from being misrepresented as an overnight stop and separates NPS designation from an unverified water approach. The underlying geographic uncertainty remains material. |
| Visual/emotional | 20% | **92** | Desktop inspection confirms a map-led expedition workspace, useful map modes, route/explore distinction, compact legend and candidate markers. Four responsive widths were rendered. This is an expert/agent assessment, not a blind visitor study or a human preference result. |
| Interaction | 15% | **93** | Four-width browser evidence, no horizontal overflow, no JavaScript errors, candidate-day editing and field-note save/reload/restore. The 160-test suite includes the overnight-summary regressions. This is not a complete WCAG audit. |
| Communication | 10% | **91** | Candidate-only, unverified approach, partial historical imagery, no-reservation and no-landing-certainty language remain. The new overnight summary distinguishes NPS designation from candidate approaches. The planner still cannot certify access or availability. |
| Return / distinctiveness | 10% | **89** | Multi-day trip planning, explicit carries, saved day notes and an offline field notebook offer useful trip continuity. Actual repeat-use outcomes and exact-head side-by-side comparisons with the two closest internal tools remain unmeasured. |

**Weighted EVS: 90.60 / 100 — NUMERIC PASS.**

Calculation: 89×0.25 + 90×0.20 + 92×0.20 + 93×0.15 + 91×0.10 + 89×0.10 = 90.60. All six dimensions exceed the 85 floor. The scores are held at the prior 7dfd018 assessment rather than awarding extra points for a correctness fix; the 93d653f change removes a misleading status but does not resolve the planner’s geographic limitations or establish visitor outcomes.

## 4. EVS veto dispositions

| Veto | Disposition | Evidence / limitation |
|---|---|---|
| purpose | CLEAR | A defined multi-day Isle Royale canoe trip-planning task. |
| primary-task-buried | CLEAR | Map and trip building are central; boat/arrival/pickup remains first. |
| missing-data-dominance | CLEAR | The candidate planner remains useful without implying that missing evidence is a negative observation. |
| technical-first | CLEAR | Visitor task and itinerary lead; source and technical details remain secondary. |
| generic-identity | NOT VERIFIED | No exact-head side-by-side rendered comparison with the two closest internal products is recorded. |
| map-afterthought | NOT APPLICABLE | Spatial planning is the primary task; the map is the workspace. |
| action-discoverability | CLEAR WITH LIMITATION | Context-sensitive next action, visible keyboard focus and core-action sizing were sampled. Secondary map controls are smaller; no complete focus/target audit is claimed. |
| inferior-mobile | CLEAR | Four-width rendered evidence; no horizontal overflow; mobile trip summary/navigation retained. |
| decorative-visuals | NOT APPLICABLE | No decorative imagery is relied on to make the decision. |
| false-geography | **OPEN — RELEASE BLOCKER** | P8/P9 and the Intermediate Lake campground water approach remain candidate/unverified; no production landing pin or accepted connected corridor exists. |
| misleading-certainty | CLEAR FOR CANDIDATE STATE | Candidate labels, partial-imagery disclosure, explicit carry selection and no-navigation claims remain intact. |
| accessibility-safety-privacy-source | NOT VERIFIED | Focus behavior was sampled, but no complete accessibility, source-rights or privacy audit is claimed. |
| code-only-review | CLEAR | Exact-head Vercel preview, four-width rendered evidence and a live interaction exercise exist. |
| unsupported-evaluation | CLEAR WITH LIMITATIONS | Scores are tied to observed evidence; repeat use, human preference and internal comparisons are explicitly unmeasured. |

## 5. Separate EVS and release verdict

**EVS numeric threshold: PASS at 90.60. No numeric EVS waiver is required or proposed.**

**Overall Experience OS disposition: HOLD.** The open false-geography veto remains a release blocker. Generic identity and accessibility/safety/privacy/source review are not verified. A proposed waiver for selected geographic items does not turn candidate endpoints into verified geography and does not clear unrelated open vetoes.

The architecture’s separate trip-creation subscore target of 92 and p95 route-performance target of 500 ms were not measured in this assessment; neither is claimed passed or waived.

No independent geographic receipt, owner preview confirmation, production activation, merge, or owner authorization is implied.
