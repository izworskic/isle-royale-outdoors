# Experience OS 2.1 EVS — fresh planner iteration scorecard

**Experience OS 2.1 · Product Engineering OS · change-intake**  
Product: Isle Royale Expedition Planner · repository: izworskic/isle-royale-outdoors · PR #37  
Implementation source commit assessed: 7dfd018924d1274a4e33c048928d09ac01133898  
Assessment: same-agent, evidence-based, rendered-browser review. This is not an independent geographic signature, owner confirmation, release authorization, or merge approval.

## Change-intake classification

This is a contained experience improvement to PR #37 only: an expedition decision brief and day-specific field notes. It does not change the geographic source network, water masks, portage geometry, access evidence, accepted corridor, production pin, or public production route. No sibling repository, paid service, or new external data source was introduced.

The day notes are user-entered content. They remain in the local saved trip, Plan A/B candidate intent, trip-file snapshot/restore, and offline field notebook. They are not sent to a remote service or used as route telemetry.

Repository instructions reviewed: AGENTS.md, the expedition platform architecture, the planning-geography release standard, the phase-10 acceptance record, the P8/P9 evidence package, and the existing EVS scorecard. The repository does not contain separate standalone manuals for all three named operating systems; the project-specific contracts and owner direction were applied.

## Baseline reconciliation

The actual branch scorecard is docs/isle-royale-phase10-review/experience-os-2.1-evs-20261213.md. It assesses older implementation head c526f495ea62cea8fa532ebd194d1c9de2cb4af2 and records 89.45, with scores Utility 86, Decision clarity 89, Visual/emotional 92, Interaction 93, Communication 91, Return/distinctiveness 87.

The alternative docs/acceptance/pr37-experience-os-2-1-evs-c526f49-20261213.md path and dimension breakdown supplied in the task are not present in this branch. This fresh assessment uses the scorecard that is actually committed in the repository, not the absent path or mismatched dimension values.

## Iteration evidence

### Product changes

- **Expedition brief:** shows trip-day count, estimated route/walking effort, overnight disposition, carry-approach disposition, and a next action appropriate to the current trip state. It explicitly labels candidate-only and planning-tier states.
- **Day field notes:** each day has a progressively disclosed notes field. Notes are limited to 5,000 characters, saved on this device, carried through candidate-plan and trip-file serialization/restoration, and rendered with HTML escaping in the offline field notebook.
- **No geographic promotion:** no new water-to-trail connector, landing, portage, campground approach, or production asset was accepted by these changes.

### Exact-head engineering evidence

- Implementation commit: https://github.com/izworskic/isle-royale-outdoors/commit/7dfd018924d1274a4e33c048928d09ac01133898
- PR: https://github.com/izworskic/isle-royale-outdoors/pull/37
- Exact-head GitHub Actions: 7/7 workflows completed successfully. Repository verification ran 158 tests: 158 passed, 0 failed. The three new field-note tests passed.
- Repository verification run: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49111899196
- Expedition browser workflow: https://github.com/izworskic/isle-royale-outdoors/actions/runs/49111899167
- Browser evidence artifact: https://api.github.com/repos/izworskic/isle-royale-outdoors/actions/artifacts/16675551726/zip  
  SHA-256: 0866abe62d803878b8cd469b61d16f8c0eddc9721504e45830a22db5adcf3485
- Vercel preview for the implementation commit: https://isle-royale-outdoors-nu5ty91by-izworski-gmailcoms-projects.vercel.app/isle-royale-map/expedition-preview/planner.html?sketch=1  
  Deployment dpl_22eFqJGKgVQMLf7vfSgoRChyhhNT; READY; serves commit 7dfd018924d1274a4e33c048928d09ac01133898.

### Agent browser review

The exact implementation preview was rendered at 360, 390, 768 and 1440 CSS pixels. At all four widths, body scroll width equaled viewport width, the map reported loaded tiles, and no horizontal overflow was found. No JavaScript page errors occurred. One transient 404 console message on the first 360-pixel matrix pass did not recur on a clean 360-pixel rerun; the subsequent response audit reported no failed requests.

A separate 390-pixel interaction exercise selected the McCargoe dock candidate, started a planning day, entered field notes, confirmed local persistence, reloaded the page, used Restore saved draft, and confirmed that the notes were restored. This is agent browser evidence, not owner preview inspection.

Keyboard focus was exercised through the first interactive controls. Visible controls received the existing 3-pixel focus outline. Core actions measured 44 pixels high; secondary map controls were 38–40 pixels, and the new brief action is a secondary 40-pixel control. This is a focused interaction check, not a complete WCAG/accessibility audit.

**Owner preview inspection: PENDING. No owner confirmation is recorded.**

## Six-dimension score

Experience OS 2.1 weights: Utility 25%, Decision clarity 20%, Visual/emotional 20%, Interaction 15%, Communication 10%, Return/distinctiveness 10%. Every dimension must be at least 85 and weighted EVS at least 90. Applicable vetoes must also be cleared or explicitly dispositioned.

| Dimension | Weight | Prior | Fresh score | Reason for change |
|---|---:|---:|---:|---|
| Utility | 25% | 86 | **89** | +3: the brief surfaces effort, overnight and carry status plus the next useful action; day notes persist with the itinerary and offline notebook. Geographic acceptance remains a material limitation. |
| Decision clarity | 20% | 89 | **90** | +1: the next-step prompt responds to the actual trip state and keeps boat/arrival/pickup details ahead of route-building. |
| Visual/emotional | 20% | 92 | **92** | Held: the new card fits the existing map-led expedition identity and does not crowd the mobile first screen. No broad visual redesign or unsupported visual-score uplift is claimed. |
| Interaction | 15% | 93 | **93** | Held: the new controls are native, keyboard reachable and covered by serialization tests plus a rendered save/restore exercise. No claim of a complete accessibility audit. |
| Communication | 10% | 91 | **91** | Held: candidate-only labels, partial-imagery disclosure, omitted carry-gap treatment and no-navigation claims are preserved. |
| Return / distinctiveness | 10% | 87 | **89** | +2: day-specific field notes now travel with saved plans and the offline field notebook, making the planner more useful on a return visit. Actual repeat-use behavior and internal side-by-side product comparison remain unmeasured. |

**Weighted EVS: 90.60 / 100 — NUMERIC PASS.**  
Calculation: 89×0.25 + 90×0.20 + 92×0.20 + 93×0.15 + 91×0.10 + 89×0.10 = 90.60. No rounding is used. All six dimensions exceed the 85 floor.

## EVS veto dispositions

| Veto | Disposition | Evidence / limitation |
|---|---|---|
| purpose | CLEAR | Defined multi-day Isle Royale canoe trip-planning task. |
| primary-task-buried | CLEAR | Map and trip-building remain central; boat/arrival/pickup remains first. |
| missing-data-dominance | CLEAR | The brief communicates uncertainty without making the whole first screen an error state. |
| technical-first | CLEAR | Visitor task and itinerary lead; technical evidence remains secondary. |
| generic-identity | NOT VERIFIED | No exact-head side-by-side rendered comparison with the two closest internal tools. |
| map-afterthought | NOT APPLICABLE | Map is the primary workspace. |
| action-discoverability | CLEAR WITH LIMITATION | Context-sensitive next action, visible keyboard focus and 44-pixel core actions checked. Secondary map controls remain 38–40 pixels. |
| inferior-mobile | CLEAR | Four-width rendered matrix; no horizontal overflow; sticky mobile summary/navigation retained. |
| decorative-visuals | NOT APPLICABLE | No decorative imagery is relied on for the decision. |
| false-geography | **OPEN — RELEASE BLOCKER** | P8/P9 shoreline transitions and the Intermediate Lake campground water approach remain candidate/unverified. |
| misleading-certainty | CLEAR FOR CANDIDATE STATE | The planner preserves candidate labels, partial imagery disclosure and omitted carry-gap treatment. |
| accessibility-safety-privacy-source | NOT VERIFIED | The focused keyboard check is not a full accessibility audit; source-rights and privacy review are not complete in this scorecard. |
| code-only-review | CLEAR | Exact-head Vercel preview, four-width rendered review and interactive browser exercise were performed. |
| unsupported-evaluation | CLEAR WITH LIMITATIONS | Scores are evidence-linked; repeat-use outcomes and internal comparisons are explicitly unmeasured. |

## Separate release disposition

The numeric EVS threshold is met. Overall Experience OS release acceptance is still **HOLD** because false-geography remains open and generic identity plus accessibility/safety/privacy/source review are not verified. The geography waiver draft is a proposal only; it does not convert a candidate endpoint into accepted geography.

The architecture's separate trip-creation subscore target of 92 and p95 route-performance target of 500 ms were not measured in this pass. They are not claimed passed or waived.

No independent geographic signature, owner preview confirmation, production activation, merge, or owner authorization is implied.
