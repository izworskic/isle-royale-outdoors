# Mobile active-trip iteration — exact-head acceptance

Experience OS 2.1.0 / Product Engineering OS 2.0 / change-intake. Scope: PR #37 only. The accepted information architecture remains Atlas: map-first; no route-engine, geographic-source, or production activation change.

## Decision contract

On 360/390 px mobile, the first screen must answer: which day is active, where does it run, how much paddling/carry/walking is estimated, and can the paddler still see and act on the map? Preserve boat/arrival/pickup access, reservation vs. proposal, partial imagery provenance, unverified landing status, omitted carry gaps, and planning-only export warnings.

## Implementation

- Replaced the duplicated estimate / example / large Trip Days quick panel with a two-column logistics + short planning-status strip and a compact active-day decision card.
- Card reports day state, start → current endpoint, separate paddle / carry / walking estimates, and trip-to-date estimate. Day details remains one tap away and returns focus to the ledger.
- Kept Route / Explore / Edit route as the immediate map tools. Moved End day / Next day / Undo / Return to start into a collapsed Day actions disclosure; all original controls and IDs remain.
- Moved route instruction into the map as a non-interactive overlay; reduced vertical chrome without shrinking the map itself.
- Collapsed per-day stop editing and verbose carry evidence on mobile, with explicit summaries that preserve the fact that landing approaches remain unresolved. Campground facts remain one tap away.
- Did not change ferry, boat, pickup, reservation, schedule, imagery disclosure, candidate-only routing, carry mileage, or export contracts.

## Verification contract

Fresh browser acceptance must exercise the actual 360 / 390 / 768 / 1440 px views; assert the active-day card and map are both in the first mobile viewport; ensure the primary route controls remain visible and secondary actions are discoverable; open Day actions and use End day / Next day / Undo / Return to start; expand and verify carry-gap, campground and stop-edit disclosures; retain the existing booking, all-36-campground, route, Plan A/B, save/restore, export and print regressions. Capture first-screen and full-page screenshots; inspect them, not only DOM assertions.

## Acceptance gates not waived

- Imagery: honest-fallback alternative is eligible for closure only if the exact-head release documentation precisely describes the measured 73.03% historical denominator, missing legs/regions, tile-vs-opaque distinction, non-equivalent custom route, graceful Topo fallback, and original-scene acquisition blocker. This does not close a native-coverage acquisition objective unless owner/release contract accepts fallback.
- Landings: independent acceptance is per endpoint pair, not inferred from a published carry ID or trail overlay. P8/P9 signer must record source IDs/URLs and versions, exact coordinates for both water approaches and trail approaches, independently inspect imagery/chart/shoreline context, account for 17–25 m modeled offsets, state whether those offsets are acceptable under planning-grade tolerance, demonstrate no gap is connected or silently counted, and explicitly accept/reject each end and pair. Any unresolved physical transition means reject that pair. Do not require a current-day navigability or safety guarantee; do require traceable source-representation reconciliation and no contradictory approach.
- Independent authenticated geographic receipt, exact-head CI, independent creative and engineering review, and owner authorization remain separate.


## Final mobile composition refinements

- The three primary map actions and a compact **More** disclosure share one 44 px-tall toolbar row. More exposes End day, Next day, Undo and Return to start; the summary's accessible label reports how many actions are available. The disclosure is hidden only when no secondary action is available.
- The current-day card uses three compact lines: active day and trip-to-date estimate; start → current endpoint; separate paddle / carry / walking estimates. Day details remains a 44 px control.
- The mobile logistics strip is short; the full boat/arrival/pickup form remains one tap away. The aerial disclosure summary is one line and retains the exact 73.03% historical label.
- At 360/390, the browser acceptance asserts that the complete current-day card is in the first viewport and the map starts no lower than 520 px. It also checks no horizontal overflow, 44 px controls, and that More opens the original day actions.
- The first-screen screenshots at 360/390 show the map beginning at approximately 496 px, with roughly 348 px of the 388 px map viewport visible in the 844 px screen. This is a measured layout result, not an EVS score.


## Desktop secondary map action regression

The independent custom Rock Harbor loop exercises Return to start through the same collapsed Day actions disclosure used on mobile. The browser test must open the disclosure with the shared `openControl` helper before activating `#map-loop`; directly clicking the hidden action is invalid. This keeps the route-control contract consistent at desktop and mobile widths.


## Collapsed day-edit browser regression

On mobile, per-day stop reorder and day-order/remove actions live inside the collapsed `day-edit-disclosure`. Browser acceptance opens the relevant day's disclosure before interacting with these controls; it must not click hidden stop/day actions. This preserves the compact mobile first screen while exercising the full editing capability.


The Plan B isolation regression also opens the active Plan B day-edit disclosure before removing a stop; the control remains discoverable but intentionally collapsed until requested on mobile.
