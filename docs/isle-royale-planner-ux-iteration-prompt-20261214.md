# Isle Royale planner: iterative user-journey optimization prompt
Date: 2026-12-14. Scope: `izworskic/isle-royale-outdoors`, preview planner interface only. Owner direction: preserve the routing engine and map; make controls, tasks, and visual flow substantially easier.

## Execution prompt
Act as a senior expedition-product designer, mobile interaction engineer, accessibility reviewer, and adversarial visitor. Do not redesign routing or the map. Begin with the real user question: “Can I choose where to launch, build a multi-day paddling itinerary, select NPS campground stops, understand the day’s estimated effort, and keep a usable plan without learning a specialized GIS interface?”

Optimize the journey by iteratively removing the highest-friction task ambiguity, as in gradient descent: observe a workflow, identify its largest unnecessary cognitive or interaction cost, change only the UI layer responsible, and rerun the same task. Keep the change only if it preserves functionality, exposes next action, and does not introduce a new blocker. Do not claim mathematical convergence or a perfect UX from an automated heuristic.

### Core flow
1. **Begin:** pick an NPS campground/dock or modeled water start. No mandatory boat form.
2. **Build:** choose the next stop or tap map water; when changing waterbodies, select both published portage ends. Never invent a route connection.
3. **Overnight:** compare available estimated camp travel times, select the intended campground, then consciously end the day. “Day end” is not the same thing as a confirmed campsite or reservation.
4. **Continue and keep:** next day begins at the previous endpoint; review day-by-day effort, pickup, field notes, save/print. Make advanced pace, wind, detailed layers, backups and export formats secondary, not missing.

### Design system
Editorial wilderness field-notebook identity; deep evergreen, warm paper, legible blue water references, honest amber uncertainty. Make one high-contrast primary action for the current task, with a secondary non-destructive path. Keep 44px or greater targets, visible focus rings, readable contrast, no fake controls, no needless repeated confirmations. On 360–390px mobile, preserve map access and bottom navigation but move essential route/camp decisions into reachable labeled controls. Desktop keeps map beside a concise journey rail.

### Hard invariants
Never modify geographic evidence tiers, network graph, routing worker, portage mathematics, serialization or production activation. Do not imply accepted landings, campsite vacancies, safe crossings, verified approaches, booked pickups or navigation-quality exports. Do not hide uncertainty; position its concise disclosure beside the relevant task. Preserve original control IDs, URL behavior and engine calls, including established browser tests. Both map-first experts and guided novices must be able to complete the same trip.

### Optimization rounds and measurable acceptance
- **Baseline friction:** existing travel form opens before campsite choice; starting selector is buried under itinerary controls; map, brief and controls compete for prominence.
- **Round 1 — action hierarchy:** launch chooser before optional logistics, state-driven primary/secondary actions with explicit progress. Test blank, routing, camp, day-ended, finished, busy and carry-selection states.
- **Round 2 — selection efficiency:** searchable campground/dock selector; no silent selection of the first place; mobile jump lands at the actual chooser; end/next/save delegate to existing editor controls. Test keyboard selection and empty search results.
- **Round 3 — legibility and robustness:** accessible step status, 44px targets, no route map/worker changes; retain all original public uncertainty copy and fallback. Test 360/390/768/1440px rendering, trip creation, campsite selection, day boundary, draft restore and no horizontal overflow in a real browser when available.

Acceptance is evidence-based: node syntax and regression tests, browser flow if executable, exact-head Actions, and human inspection on phone. If browser/phone evaluation was not performed, report it as **unverified**, never as “perfect.” Complete only the narrow UI slice; do not merge without the owner's direction or satisfy unrelated geography acceptance gates by assertion.

### Research principle
Nielsen Norman Group's progressive disclosure and complex-app patterns support presenting the next useful action while keeping specialist functionality available, not imposing a long blocking wizard: https://www.nngroup.com/articles/progressive-disclosure/ and https://www.nngroup.com/articles/complex-application-design/.
