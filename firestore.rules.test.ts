// Security Verification Specification for FitLife AI & FitLife Care Firestore Rules
// Verifies all 12 Dirty Dozen payloads against firestore.rules invariants.

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated user read',
    operation: 'get',
    path: '/users/user_1',
    expected: 'PERMISSION_DENIED',
    rationale: 'isSignedIn() blocks all unauthenticated requests via global catch-all and explicit auth gate.',
  },
  {
    id: 2,
    name: 'Cross-user PII read',
    operation: 'get',
    path: '/users/victim_uid',
    expected: 'PERMISSION_DENIED',
    rationale: 'PII isolation restricts /users/{userId} get/write strictly to request.auth.uid == userId.',
  },
  {
    id: 3,
    name: 'Blanket list scraping on users or invites',
    operation: 'list',
    path: '/care_invites',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list: if false prevents enumeration of invite codes and user PII.',
  },
  {
    id: 4,
    name: 'Ghost field shadow injection',
    operation: 'create',
    path: '/users/attacker_uid',
    expected: 'PERMISSION_DENIED',
    rationale: 'keys().hasOnly(...) rejects unexpected fields such as isAdmin or roleOverride.',
  },
  {
    id: 5,
    name: 'Unverified email write',
    operation: 'create',
    path: '/daily_activities/act_1',
    expected: 'PERMISSION_DENIED',
    rationale: 'isVerified() mandates request.auth.token.email_verified == true on all writes.',
  },
  {
    id: 6,
    name: 'Path variable ID poisoning',
    operation: 'create',
    path: '/daily_activities/invalid$id_length_exceeded',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId() restricts IDs to ^[a-zA-Z0-9_\\-]+$ with length <= 128.',
  },
  {
    id: 7,
    name: 'Identity spoofing on ownerId',
    operation: 'create',
    path: '/daily_activities/act_2',
    expected: 'PERMISSION_DENIED',
    rationale: 'Validation enforces incoming().ownerId == request.auth.uid.',
  },
  {
    id: 8,
    name: 'Orphaned child write without patient profile',
    operation: 'create',
    path: '/care_logs/log_1',
    expected: 'PERMISSION_DENIED',
    rationale: 'Master Gate checks exists(/patient_profiles/$(patientId)) and membership in authorizedUids.',
  },
  {
    id: 9,
    name: 'Unauthorized caregiver access or self-reactivation',
    operation: 'update',
    path: '/caregiver_relationships/patient_1_revoked_uid',
    expected: 'PERMISSION_DENIED',
    rationale: 'Only patient owner may change relationship status; revoked members cannot self-reactivate.',
  },
  {
    id: 10,
    name: 'Invite hijack or SafeZone permission bypass',
    operation: 'create',
    path: '/safe_zones/sz_1',
    expected: 'PERMISSION_DENIED',
    rationale: 'Non-owner members require canManageSafeZone == true in caregiver_permissions and active relationship.',
  },
  {
    id: 11,
    name: 'Client timestamp forgery',
    operation: 'create',
    path: '/daily_activities/act_3',
    expected: 'PERMISSION_DENIED',
    rationale: 'Temporal integrity requires createdAt == request.time and updatedAt == request.time.',
  },
  {
    id: 12,
    name: 'Terminal state reopening and value poisoning',
    operation: 'update',
    path: '/care_alerts/alert_resolved_1',
    expected: 'PERMISSION_DENIED',
    rationale: 'Terminal lock rejects updates when existing().status == "resolved".',
  },
];
