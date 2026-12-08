# Interior expedition activation
Status: geographic acceptance requested; production pin intentionally absent. This is not a signed decision.

The owner authorized completing the activation after PR #35. The proposed scope is the connected interior network tested in the seven-day browser rehearsal at exact reviewed head 7932acb50d8449d2336c524670d6d43dbcb0f2fd. Original source SHA-256 7b8beb6d6d7dfaadf3d192c018c67035d0632e0524b85c8b8e3883d5593d503a; artifact 16130263643; original source remains in the production-excluded preview directory. Independent geometry checks and passing browser tests do not establish actual landing access. Scope excludes Chippewa Harbor, its pickup and portage 5, plus all other unsupported connectors. No new paid service.

## Proposed decision packet
See docs/isle-royale-planning-geography-release-standard.md for the 22-anchor ledger, source and imagery artifacts, and independent acceptance rubric. The following subset is proposed, not accepted:

- Water masks: chickenbone-lake, intermediate-lake, lake-lesage, lake-livermore, lake-richie, lake-whittlesey, mccargoe-cove (clipped, no offshore inference), siskiwit-lake (Wood alias requires explicit review).
- Carry 2: siskiwit-lake-intermediate-lake, p2-a, p2-b.
- Carry 3: intermediate-lake-lake-richie, p3-a, p3-b.
- Carry 4: wood-lake-lake-whittlesey, p4-a, p4-b.
- Carry 8: lake-richie-lake-lesage, p8-a, p8-b.
- Carry 9: lake-lesage-lake-livermore, p9-a, p9-b.
- Carry 10: lake-livermore-chickenbone-lake, p10-a, p10-b.
- Carry 11: chickenbone-lake-mccargoe-cove, p11-a, p11-b. NPS explicitly describes portage from McCargoe Dock; review the difference between mapped trail endpoint, dock structure and modeled water approach.
- Named stops: arrival (McCargoe dock-area only; no exact dock or pickup claim), west-chickenbone, richie-canoe, intermediate, wood.
- Exclude p5-a and p5-b from this release, even if other geography later supports them.

Authoritative corroboration of published connectivity and overnight rules (not exact landing geometry):
- https://www.nps.gov/thingstodo/portage-from-mccargoe-cove-to-chickenbone-lake.htm
- https://www.nps.gov/thingstodo/portage-from-lake-livermore-to-lake-lesage.htm
- https://www.nps.gov/thingstodo/portage-from-lake-lesage-to-lake-richie.htm
- https://www.nps.gov/thingstodo/portage-from-lake-richie-to-chippewa-harbor.htm
- https://www.nps.gov/isro/planyourvisit/greenstone-campground-table.htm
- https://www.nps.gov/isro/learn/management/superintendents-compendium.htm

Independent geographic reviewer: inspect exact original snapshot and the source/imagery evidence; return explicit acceptedIds and exclusions, reason per anchor (including whether a noncoincident gap is an acceptable mapping offset or contradiction), reviewer identity, review permalink, source hash and scope. Do not supply a blanket approval from code review. Omit any unsupported connection, preserving useful connected coverage where possible. Receipt must be authenticated and pinned before generating public data.

Release contract: separate accepted-planning tier, no geographic promotion from candidate flags or arbitrary uploaded JSON, distinct approach and trail endpoints with gaps omitted, no GPX/GeoJSON export. Public bundle and receipt must match exact SHA-256 pins. Production build strips raw rehearsal and publishes only allowlisted runtime files if configured; without a pin the existing notebook remains. Owner experience acceptance and exact-head engineering review remain required for the activation commit.
