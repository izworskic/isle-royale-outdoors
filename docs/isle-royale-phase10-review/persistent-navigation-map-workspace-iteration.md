# PR #37 — persistent planner navigation and desktop map workspace

**Operating standards:** Experience OS 2.1.0, Product Engineering OS 2.0, and change-intake.  
**Scope:** second experience iteration on `release/planner-acceptance-20261211`; presentation, interaction orientation, and browser regression only.

## Design decisions

- Desktop Atlas keeps the map workspace sticky beside the trip rail. The map panel fills the available viewport height and the map stage takes the remaining vertical space after controls, legend, and evidence disclosures. The trip rail remains in normal document flow.
- Mobile moves the compact logistics/current-day strip outside the planner grid so it can remain sticky against the document while the visitor scrolls. It retains Boat, arrival and pickup first, then the active day, route endpoints, and separate effort totals.
- A fixed four-destination navigation rail provides Boat, Route, Camps, and Prepare jumps. Each action focuses its destination; Boat retains the compact summary and nested editor boundary, Camps opens its chooser, and the selected destination is exposed with `aria-current`.
- Section scroll offsets keep focused destinations clear of the sticky summary. The bottom navigation reserves page space and keeps all four actions at least 44 px high.

## Acceptance added

- At 360/390/768 px: sticky summary position, fixed navigation position, four visible 44 px actions, all four working section jumps, disclosure state, focus destination, and active-day summary retention while scrolling.
- At 1440 px: sticky map workspace, viewport-height panel, map filling its flexible stage, and map remaining pinned while the trip rail scrolls.
- Existing four-width first-screen, marker/label collision, masthead containment, booking/reservation, candidate/unverified geography, imagery disclosure, campground, route, persistence, Plan A/B, and planning-only export assertions remain unchanged and in force.

## Explicitly unchanged

No geographic source, imagery acquisition or coverage denominator, 73.03073% historical disclosure, landing/campground classification, candidate label, carry-gap, route geometry, booking protection, reservation reset, export warning, production pin, or activation state changed. Geographic completeness remains closed under the existing honest-fallback disposition; this iteration does not reinterpret or reopen it.
