# Expedition workspace concept review
Date: December 7, 2026. PR #32, intermediate head 063459f0f0c321d49f8dfdbea87b18715cd052d1.
Prior browser artifact 16101159405 was inspected: development controls and pace fields dominated the visible sidebar; route totals and day ledger were below the fold. New head browser run 47916027241 succeeded and artifact 16101283933 contains 24 screenshots (three functional layout concepts × four widths × start/planned states), plus the two end-to-end screenshots. Actual desktop and mobile concept comparisons at 1440 and 390 were inspected, not just code. Synthetic geometry and stubbed basemap tiles; not a production visual or usability acceptance.
## Concept decisions
- Atlas: map left / itinerary right on desktop, map then active day on mobile. Map prompt, travel totals, day controls and route actions are prominent. Supports the primary map-click journey. Provisional selected default.
- Daybook: day ledger first, map right on desktop; on mobile map falls below the ledger and preparation tools. Better for reviewing an existing itinerary than creating one.
- Gateway: arrival/pickup controls and trip ledger precede the map; poor fit for click-to-route task, particularly on mobile. Keep transportation as progressive disclosure instead.
All retain actual functional controls, with settings, weather, timing and export progressively disclosed. Destination selection also now supports a named-place control (newer commit, browser verification pending).
## Remaining design gates
Review actual-source candidate overlay at 360/390/768/1440; source evidence is not accepted routing. Check first-screen task comprehension, authentic map/tile delivery, independent creative evaluation and exact-head engineering review. No EVS or task score asserted. Final geographic dataset and campsite transitions remain unresolved, so no release.
