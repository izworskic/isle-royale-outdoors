# Experience OS 2.1 EVS — exact-head scorecard

**Experience OS 2.1 · Product Engineering OS · change-intake**  
Tool: Isle Royale Expedition Planner · owning repository: \`izworskic/isle-royale-outdoors\`  
PR #37 · implementation head assessed: \`c526f495ea62cea8fa532ebd194d1c9de2cb4af2\`  
Assessment type: same-agent, evidence-based, non-blind desk score. This is a creative scorecard, not a geographic signature, engineering release approval, owner confirmation, or merge authorization.

## Six-dimension score

Experience OS 2.1 weights: Utility 25%, Decision clarity 20%, Visual/emotional 20%, Interaction 15%, Communication 10%, Return/distinctiveness 10%. Each dimension must be at least 85 and weighted EVS at least 90; all applicable vetoes must be cleared.

| Dimension | Weight | Score | Exact-head evidence and deductions |
|---|---:|---:|---|
| Utility | 25% | **86** | Supports a real trip-sketch decision: choose a start, add water stops, connect named portages, close a day at a custom endpoint or designated campground, and retain the itinerary. **−8 geography deduction:** P8/P9 remain unaccepted and the production pin is null, so the planner cannot claim a fully accepted connected corridor. |
| Decision clarity | 20% | **89** | First-screen map/workspace, trip summary and clear distinction between planning sketch, carry, custom endpoint and designated campground. **−5 geography deduction:** the four shoreline transitions remain candidate/unverified; the user cannot infer that a nearby trail line is a verified landing. |
| Visual/emotional | 20% | **92** | The exact-head preview was reported visually inspected: map-led desktop workspace, compact masthead/legend and sticky map column; mobile uses sticky trip summary and Boat/Route/Camps/Prepare navigation. This reflects a purposeful expedition-planning identity rather than a generic directory. No claim of an independent creative review. |
| Interaction | 15% | **93** | Exact-head browser acceptance passed at 360/390/768/1440; sticky-summary selector regression was fixed and guarded; itinerary selection, route/portage interaction and mobile navigation are covered by the PR’s browser/CI evidence. This is interaction evidence, not a claim that geographic data is accepted. |
| Communication | 10% | **91** | The product and release docs distinguish candidate rehearsal from planning, preserve portage-gap disclosures, distinguish custom day endpoints from designated campsites, and avoid navigation/safety claims. **−4 geography deduction:** unresolved approach evidence still constrains what the planner can truthfully promise. |
| Return / distinctiveness | 10% | **87** | The multi-day canoe itinerary, explicit carry selection, field-notebook/persistence and campground distinction are differentiated visitor value. **−3 evidence deduction:** this pass has no measured repeat-use outcome and no complete side-by-side rendered comparison against the two closest internal tools. |

**Weighted EVS: 89.45 / 100 — FAIL (minimum 90).**  
All six dimension scores exceed the 85 floor, but the weighted threshold is missed. Do not round up. The geography deductions are explicit and are already included in the scores.

## First-screen and comparative evidence

- **First-screen / rendered evidence:** exact-head Vercel preview was inspected by the owner in the prior review; the recorded observations are the map-led desktop workspace, compact masthead/legend, sticky desktop map, and sticky mobile trip summary with section navigation. This is owner-observed evidence relayed into this review, not a fresh blind five-second study by an independent visitor.
- **Responsive evidence:** exact-head Isle Royale expedition browser workflow run: https://github.com/izworskic/isle-royale-outdoors/actions/runs/48867023411 (completed success); exact-head live-cartography acceptance run: https://github.com/izworskic/isle-royale-outdoors/actions/runs/48867023309 (completed success). Browser suite covers 360, 390, 768 and 1440 px.
- **Design exploration record:** [Isle Royale experience concept review](https://github.com/izworskic/isle-royale-outdoors/blob/c526f495ea62cea8fa532ebd194d1c9de2cb4af2/docs/isle-royale-experience-concept-review-20261207.md).
- **External task/source comparisons:** official NPS portage descriptions and the NPS Greenstone Campground Table establish the source information the interface must communicate. They are not equivalent interactive-product benchmarks.
- **Internal comparison:** no exact-head side-by-side rendered inspection of the two closest internal trip/planning tools is recorded in this pass. Distinctiveness is therefore scored conservatively; the comparison requirement is not claimed complete.
- **Real visitor outcomes:** NOT MEASURED.

## EVS veto dispositions

| Veto | Disposition | Basis |
|---|---|---|
| purpose | CLEAR | A defined multi-day Isle Royale trip-sketch task |
| primary-task-buried | CLEAR | Start/route planning and map are central |
| missing-data-dominance | CLEAR | The product remains useful as a trip sketch; uncertainty is not the whole first screen |
| technical-first | CLEAR | Visitor task and itinerary lead; technical details are secondary |
| generic-identity | NOT VERIFIED | No complete side-by-side comparison with the two closest internal tools |
| map-afterthought | NOT APPLICABLE | Map is a primary workspace |
| action-discoverability | NOT VERIFIED | Browser behavior passed, but a complete keyboard/focus/44px primary-target audit is not evidenced in this scorecard |
| inferior-mobile | CLEAR | Four-width browser acceptance and mobile sticky summary/navigation evidence |
| decorative-visuals | NOT APPLICABLE | No decorative visual system is relied upon for the decision |
| false-geography | **OPEN — RELEASE BLOCKER** | P8/P9 shore transitions are candidate/unverified; no production pin |
| misleading-certainty | CLEAR FOR CANDIDATE STATE | Candidate labels, approximate planning disclosures and null production pin avoid asserting accepted navigation geography |
| accessibility-safety-privacy-source | NOT VERIFIED | No complete current audit of keyboard/accessibility, source-rights and privacy gates is included here |
| code-only-review | CLEAR | Rendered preview observation and browser acceptance evidence exist; this is not merely a source-code review |
| unsupported-evaluation | CLEAR WITH LIMITATIONS | Scores are tied to identified evidence; unobserved comparisons and outcomes are explicitly marked not measured |

## Separate engineering and release disposition

Product Engineering OS and change-intake remain separate from EVS. At implementation head \`c526f495ea62cea8fa532ebd194d1c9de2cb4af2\`, the recorded PR checks were terminal green: repository verification, browser preview, live cartography, phase 5, phase 6, phase 7 and coastal source archive; Vercel status was success. That establishes engineering checks at that head, not geographic acceptance.

The governing planning-geography standard requires one independent corridor-level review, exact-head engineering verification and owner experience confirmation. The new P8/P9 source reconciliation package concludes that desk evidence cannot close either pair. Geographic acceptance remains open; owner confirmation is not present. The production pin must remain \`null\` and fail closed.

**Final EVS verdict: FAIL / NOT RELEASE-ACCEPTED.** Weighted score is below 90 and material vetoes remain open or not verified. No merge, no activation and no owner authorization are implied.
