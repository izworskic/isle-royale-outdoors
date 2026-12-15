# Isle Royale Paddling Planner — user-value function and sequencing

Owner: `izworskic/isle-royale-outdoors`  
Product: the **public paddling planner** at `/isle-royale-map/`.  
Baseline: **December 14, 2026**, merge on `main` `a1895a9fd89ab535c322a02092aa355e81f0613a`.

## Purpose

**Keep the planner. Fix the two things visitors must be able to do before expanding scope.** The original value-function PR defined prioritization without changing the interface. Focused implementation was subsequently accepted in [PR #45](https://github.com/izworskic/isle-royale-outdoors/pull/45); route model and geographic sources remain unchanged.

### Ordered work

1. **P0-A — campground marker collisions and campsite choice.** Every campground must remain discoverable. A person must be able to activate an exposed map marker, or select the intended campground from an anchored grouped-choice control when markers overlap. A click must not select another campsite or silently alter the route. Include touch, mouse and keyboard, and preserve the 36-site directory fallback and true NPS reference coordinates. No porcupine layout, fictional landing or displaced leader-line marker.
2. **P0-B — mobile trip-planning order.** At 360 and 390 px, a new visitor should encounter Trip details, boat/arrival/pickup orientation and the first meaningful action **before** the tall map. A clear **Expand full map** button should take the visitor to the existing full map, with a clear return to Trip details. Preserve all route and trip data, status, navigation, focus and header readability at 360, 390, 768 and 1440 px. This is the user-requested correction; changing only `body[data-layout]` does not satisfy it.
3. **P1 — persistence of transportation assumptions.** Determine whether arrival, boat, dock, reservation status and departure input are retained or explicitly reset with a warning. This is not a booking engine. Operator confirmations must never be inferred.
4. **P2 — script supply-chain integrity.** Assess bundling or SRI for Leaflet and other external runtime dependencies without breaking the map.
5. **P2 — native imagery-source diagnostic reliability.** Keep historical opacity and missing raster evidence honest; an HTTP 403 cannot be interpreted as complete imagery.

**Do not substitute P1 or P2 work for either P0 fix.** Do not redesign the map or broaden routing and geography in the first remediation.

## Value function (100 points)

Let `C,M,T,S,I` be measured dimension scores, each 0–100.

`V = 0.45 C + 0.35 M + 0.08 T + 0.06 S + 0.06 I`

| Track | Points | Sequence |
|---|---:|---|
| C — Campground selection and collisions | **45** | P0-A, first |
| M — Mobile planning order and map entry/return | **35** | P0-B, second |
| T — Trip and transport persistence | 8 | P1 |
| S — Dependency integrity | 6 | P2 |
| I — Imagery evidence | 6 | P2 |

Each dimension is itself a weighted set of black-box acceptance scenarios recorded in `benchmarks/isle-royale-planner-value.json`. **PASS** awards its scenario weight only with a source/evidence reference. **FAIL** receives zero. **UNKNOWN** cannot receive points; it creates a possible upper bound, explicitly not verified value.

The scorer reports `scoreFloor` and `scoreCeiling`: both measure *evidence-backed scenario coverage*, not user satisfaction or a creative EVS rating. Do not advertise them as UX scores. A separate Experience OS evaluation may still be required for a feature release.

### Two different acceptance decisions

**P0 milestone ready** is true only when:
- Every scenario in both P0 tracks is PASS, with linked evidence from the **same implementation head**.
- Each P0 track reaches at least 95/100.
- Each blocking truth/regression veto is explicitly CLEAR, with evidence.
- Four-width browser interactions, full-site build, unit tests and route/geographic regression checks are terminal green at that head.

P0 readiness is **independent of unfinished P1/P2 tasks**, so deferred work cannot delay a successful focused UX fix. The CLI `--check` currently checks the P0 scenario/veto portion of this contract; a reviewer must also inspect the exact-head CI receipt before asserting full acceptance.

**Full product ready** adds a verified weighted score of at least 90/100, no UNKNOWN checks, and all release vetoes clear. It is explicitly a later milestone.

### Campground acceptance — what “fixed” looks like

Test `360, 390, 768, 1440` px, desktop pointer, mobile/touch and keyboard; test **both** Trip details and expanded map. Walk through all **36 NPS campground IDs** using the directory, then repeated overlapping reference cases, including **Wood Lake**. For each selection assert the exact campground ID/name, intended starting/ending stop, accessible selection method and no unintended changes if a click is blocked or cancelled.

At whole-island scale, grouped symbols may zoom to a real point. At close scale, overlapping targets must offer a direct choice list or reliably separable markers. **Zero intercepted pointer clicks, zero timed-out interactions, zero wrong-site route additions.** Do not relocate published/modelled coordinates or treat a campground reference as a surveyed landing. Preserve place-source and unverified-approach notices.

### Mobile acceptance — what “fixed” looks like

At **360 and 390 px**, the initial viewport must lead with the trip decision: a clear heading, arrival/boat/pickup orientation, the first planning action and **Expand full map**. The visitor must **not have to scroll past the full-height map to begin**. The heading must not clip. Avoid horizontal overflow, obscured keyboard focus and fixed overlays intercepting content.

Test a blank trip, started itinerary, selected campground and long itinerary. Toggle to full map and back, keeping the correct plan, day, stop, source-location pins, scroll/focus target and input state. A new visit/reload should lead to the details workspace again. The map design and route geometry stay unchanged.

### Non-negotiable vetoes

- Never fabricate or claim surveyed landings, pass off uncertain shore approaches as safe, or infer ferry/campground availability.
- Never move geographical markers to arbitrary visual positions, undo map symbol consolidation or reintroduce the porcupine UI.
- Never weaken existing routing, save/import and source-truth tests to make the score green.
- Keep public canonical `/isle-royale-map/` and the production packaging contract. Do not claim `main` implies a verified production deployment.

## Historical red baseline (before PR #45)

The following issues were the **pre-remediation baseline** used to prioritize work. They are not the current P0 verdict.

- **Campground:** [PR #43 expedition browser run](https://github.com/izworskic/isle-royale-outdoors/actions/runs/49286848737) logged Wood Lake campground clicks blocked by other marker SVGs and foreground sections at 768 and 1440 px. Direct marker selection remains unproven for all 36. [Live-map cartography](https://github.com/izworskic/isle-royale-outdoors/actions/runs/49286848611) passed source-pinned marker assertions.
- **Mobile:** The same browser run failed title fitting at 360/390 px. The default Trip details layout is enabled on production, but the mobile DOM/CSS order leaves the tall map above the details sidebar. New toggle regression scenarios passed; a new meaningful first-viewport test has not.
- **Later:** A custom long-route save/export scenario passed, but combined transportation persistence is unverified. Leaflet is CDN-loaded without SRI in source. [Phase 7 native imagery diagnostics](https://github.com/izworskic/isle-royale-outdoors/actions/runs/49286848616) failed after upstream TIFF HTTP 403s; do not treat unknown pixels as opaque.


## P0 milestone: accepted on implementation head

**Status: campground selection and mobile planning order ACCEPTED** at exact implementation head `a3dd6871a621309cea537498da2990af338667af`, merged to `main` as `8fe17d4fe19d61cce7cb02321c800b6cba012a0e` on December 14, 2026 (Detroit local time).

- **Campground selection:** all 36 campground IDs were selected through map pins or geographically anchored grouped-choice controls at 360, 390, 768, and 1440 px; selected site identity, no accidental route start, and a non-first group selection by keyboard were asserted. Candidate approach and physical NPS reference markers no longer compete at the same point.
- **Mobile-first:** planning controls and boat orientation precede the map at phone widths. The heading is readable; expanding/returning the map, trip state, route editing, and portage interaction were exercised.
- **Truth and regression vetoes:** no invented landings, screen-space marker relocation, route engine mutation, or canonical rewrite. All 179 unit/repository tests, production build, expedition browser, live cartography, retained pilot, and phase 6/7 diagnostics passed at the implementation head.

[Expedition browser evidence](https://github.com/izworskic/isle-royale-outdoors/actions/runs/49435992457) · [Live-map/retained-pilot acceptance](https://github.com/izworskic/isle-royale-outdoors/actions/runs/49435992456) · [Repository tests and build](https://github.com/izworskic/isle-royale-outdoors/actions/runs/49435992499).

**Measured scenario coverage:** C = 100/100, M = 100/100; P0 milestone ready. Portfolio evidence floor = **88.8/100** and unknown-inclusive ceiling = **92.8/100**, with P1 transport persistence and P2 dependency/imagery weaknesses still deferred. These are evidence coverage scores, **not** a claim of 95+ subjective Experience OS quality. The test matrix uses mobile-width browser pointer actions and keyboard access; actual device-hardware touch testing and post-merge production deployment remain separate from this CI receipt.

## Usage and evidence updates

Run:

```sh
npm run benchmark:planner-value
npm run benchmark:planner-value:check  # passes with the accepted P0 evidence after PR #45
npm test
```

P0 scenario states now reference completed browser and CI evidence at the implementation head; P1/P2 UNKNOWN and FAIL remain untouched. Keep UNKNOWN when not measured. The CLI `--check` checks the evidence-backed P0/veto portion, while the GitHub CI receipts are still the independent release check.

Do not rewrite the older informational-map benchmark `benchmarks/isle-royale-map.json` or its historical 2026 retirement language; this new benchmark governs the currently released **paddling planner** specifically. Reconcile any larger product-level rubric independently instead of pretending the two documents cover the same product state.
