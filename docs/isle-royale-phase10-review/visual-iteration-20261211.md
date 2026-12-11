# PR #37 visual iteration — 2026-12-11

**Operating standards:** Experience OS 2.1.0, Product Engineering OS 2.0, change-intake. **Scope:** PR #37, release/planner-acceptance-20261211; presentation and browser acceptance only.

## Visitor decision

A paddler needs to establish boat and pickup logistics without losing the map, then start and shape a planning estimate while understanding which landing approaches remain candidates. The page must not imply a reservation, surveyed landing, safe route, or custom-route imagery coverage.

## Baseline and defects

Baseline implementation: 32ba7f6bd9430ffe0047d1aa5710ce819a8765f9. The exact-head preview and browser evidence showed an oversized dark masthead; an open transport panel that became a long undifferentiated form; unexplained disabled trip controls; repeated start instructions; interior marker/tooltip collisions; a disclosure that moved the map when opened; and a low-contrast imagery summary with the legend below the first map viewport.

## Composition alternatives

1. **Atlas / map-first (selected):** keep the map as the primary workspace; expose a compact logistics summary and reservation warning; place the full editor behind a second, deliberate disclosure; float the imagery disclosure inside the map viewport and place the compact legend immediately above the map. This preserves the chosen Atlas information architecture and makes map, booking state, and route-start guidance simultaneously legible.
2. **Gateway / booking-first (rejected):** move the logistics form above the map. It gives transport more room but recreates the first-screen form wall and delays the map action.
3. **Daybook / itinerary-first (rejected):** place the day ledger ahead of the map. It helps review a completed plan but weakens the defining map-first start and repeats route detail beside the map.

## Implemented iteration

- Shortened the masthead to a measured sub-70 px first-screen header while retaining the park identity and page title.
- Replaced the always-expanding logistics wall with a live summary of boat, service, dock, reservation state, arrival/pickup times, final-day start and check-in buffer. The compact summary is visible on first render; the full form is intentionally nested under Edit boat, arrival and pickup details. The pickup warning remains visible in the compact state. Changing service, dock or pickup date still resets reservation state to Not confirmed; a user-marked reservation is never represented as operator-verified.
- Removed disabled actions from the first-screen hierarchy until their preconditions are met and added one concise explanation of when trip/history actions appear. The blank-trip reset appears only after a route exists.
- Reduced the start instruction to one map hint; the status reports network readiness, the map heading and trip heading identify the workspace, and the redundant action-guidance panel is removed. The compact mobile “Choose starting place” control remains a distinct, reachable action rather than a second instruction.
- Moved the existing 73.03073% historical imagery disclosure into a non-flow map overlay and placed the compact legend directly above the map, in the first viewport. Opening the disclosure no longer changes the map position. Long access/evidence notes remain available in a separate disclosure below the map.
- Reserved actual campground/reference tooltips and candidate portage marker areas before placing map labels; added alternative label positions. Colliding labels are omitted rather than drawn over critical markers.

## Preserved invariants

No route engine, coordinates, water masks, portage geometry, access classification, imagery acquisition/fallback, receipt, production pin, or navigation export behavior changed. The 73.03073% figure remains the historical suggested-circuit 50 m corridor audit, associated gaps remain legs 1–7, and it is not custom-route coverage. Candidate/unverified landing labels, omitted approach gaps, source links, and booking mistake protections remain intact. The independent geographic receipt remains unsigned, 0/4 accepted, with signer and owner confirmation null.

## Verification contract

The exact-head Playwright suite must run at 360, 390, 768 and 1440 px and preserve its existing route, carry, campground, booking, Plan A/B, save/restore and export regressions. New assertions cover compact logistics state and nested editing, booking summary updates and reservation reset, disabled-action discoverability, first-screen overflow, imagery summary contrast, no map layout shift when expanded, in-map legend placement, and marker/tooltip label collision avoidance. The workflow emits an exact-head unsigned manifest with SHA-256 hashes for changed source files and rendered evidence. This artifact is not a geographic acceptance receipt and cannot sign or accept a landing pair.
