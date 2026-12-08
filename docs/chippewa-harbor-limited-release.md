# Chippewa Harbor limited expedition-planning release
Status: PREVIEW ONLY. Production activation remains disabled. This is not a navigation tool, an exact landing certification, a current conditions report, a reservation, or clearance of the cross-island route.

## Scope under review
One overnight plan at the named Chippewa Harbor dock/campground area plus an optional in-harbor out-and-back (about 2.87 mapped miles). The inland P5-b transition, P6 and every other unsupported connection are excluded. No trail from the dock to a campsite is drawn or measured. Do not infer a next-day ferry: visitors must confirm separate transportation and park permits; ferry dock priority and seasonal restrictions apply. This won't serve as the multi-stop expedition mode.

Independent desk review compared the complete candidate trace against the original USGS NHD Lake Superior polygon and NOAA shoreline context. The open-water turnaround omits the unresolved P5-b land transition. The registered imagery and NPS trail evidence support a fixed camp-area reference associated with the known dock, not a second landing or a new route. Exact compact tuple SHA256: e6487494c706b6a46e93c8c559f7d237ce21008209282b49d3eeeea43092660a. Full network version from which the checks drew: rehearsal-2ed40ff057936d79458d, SHA256 7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a. This is review evidence, not authorization to load rehearsal data.

Primary references:
- [NPS campground dock access](https://www.nps.gov/isro/planyourvisit/blind-low-vision.htm)
- [Chippewa Harbor Campground, Recreation.gov](https://www.recreation.gov/camping/poi/258896)
- [NPS Voyageur II arrangements](https://www.nps.gov/isro/planyourvisit/voyageur-ii.htm)
- [Park permits and reservations](https://www.nps.gov/isro/planyourvisit/permitsandreservations.htm)
- [NPS Superintendent's Compendium](https://www.nps.gov/isro/learn/management/upload/ISRO_Compendium_2026_Web-Accessible.pdf)

## Gate before promotion
The separate experimental accepted-planning verifier rejects unpinned bytes, extra locations/legs, changed scope, a carry, walking geometry, guessed availability and navigation exports. Passing tests validates the verifier only; trustworthy pins require an externally authenticated review and the exact release data. There is no release pin, enabled public runtime, or new cron/service in this change. Preview remains stripped from the production build.

Before enabling: review packaged geography and exact hashes, exercise the actual scoped trip and unavailable-data behavior, independent Experience OS and engineering clearance on exact activation head (not this preview head), complete CI, merge only after the gates, then verify the actual public release and that excluded connections stay unavailable.
