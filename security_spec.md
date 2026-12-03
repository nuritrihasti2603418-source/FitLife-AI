# FitLife AI & FitLife Care — Security Specification & Threat Invariants

## 1. Data Invariants
1. **Strict PII Isolation**: Documents in `/users/{userId}` contain email and personal metrics and are readable/writable strictly by `request.auth.uid == userId`. No blanket `isSignedIn()` read or `list` query is permitted on `/users`.
2. **Verified Identity**: All write operations (and invite code lookups) require `request.auth != null && request.auth.token.email_verified == true` and valid document IDs (`^[a-zA-Z0-9_-]+$`, `<= 128` chars).
3. **Zero Orphaned Records**: Every patient-scoped collection (`daily_activities`, `care_routines`, `care_logs`, `emergency_contacts`, `safe_zones`, `location_records`, `care_alerts`, `cognitive_activities`, `care_reports`, `caregiver_relationships`, `caregiver_permissions`) must reference an existing `patient_profiles/{patientId}` on creation and validate active membership in `patient.authorizedUids`.
4. **Bounded Authorization & Query Enforcement**: `authorizedUids` is bounded to `size() >= 1 && size() <= 10`, with `list` rules enforcing `request.auth.uid in resource.data.authorizedUids` directly on `resource.data` without `get()` calls. Owners can synchronize `authorizedUids` across child documents strictly matching `patient_profiles/{patientId}.authorizedUids`.
5. **Granular RBAC & Revocation Integrity**: Linked members (`caregiver_relationships/{patientId}_{uid}`) cannot self-reactivate a `revoked` relationship or spoof `ownerId`, and writes to `care_routines`, `care_logs`, `safe_zones`, and `sos` `care_alerts` enforce the corresponding boolean flag in `caregiver_permissions/{patientId}_{uid}`.
6. **Immutable Provenance & Server Timestamps**: `ownerId`, `patientId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.
7. **Terminal State Locking**: `care_alerts` with `status == 'resolved'` cannot be mutated back to active states.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated read on `/users/uid1`**: `auth = null` -> DENIED.
2. **Cross-user PII read on `/users/victimUid`**: `auth.uid = attackerUid` -> DENIED.
3. **Blanket list scraping on `/users` or `/care_invites`**: `list /users` or `list /care_invites` -> DENIED.
4. **Self-escalation / Ghost field injection on `/users/uid1`**: `{ ..., isAdmin: true }` -> DENIED by `hasOnly`.
5. **Unverified email write**: `auth.token.email_verified = false` creating `/daily_activities/act1` -> DENIED.
6. **ID Poisoning**: Creating `/daily_activities/${"a".repeat(200)}` or `/daily_activities/bad$id` -> DENIED by `isValidId()`.
7. **Identity Spoofing**: Creating `/daily_activities/act1` with `ownerId: "victimUid"` while signed in as `attackerUid` -> DENIED.
8. **Orphaned Activity Record**: Creating `/daily_activities/act1` with `patientId: "nonexistent_patient"` -> DENIED by `exists()`.
9. **Unauthorized Patient Access / Revoked Member Self-Reactivation**: Attacker reading `/care_logs/log1` without membership, or a `revoked` member updating `/caregiver_relationships/pt_member` back to `status: "active"` -> DENIED.
10. **Invite Hijack / Granular Permission Bypass**: Attacker updating `/patient_profiles/p1` with fake `lastUsedInviteCode`, or caregiver with `canManageSafeZone: false` creating `/safe_zones/sz1` -> DENIED.
11. **Timestamp Forgery**: Creating `/daily_activities/act1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> DENIED.
12. **Terminal Alert Reopening / Value Poisoning**: Updating a `resolved` `care_alerts` document back to `active`, or injecting a non-number `steps: "10000"` -> DENIED.
