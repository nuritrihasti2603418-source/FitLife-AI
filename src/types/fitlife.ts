export type UserRole = 'patient' | 'family' | 'caregiver';
export type FontScale = 'normal' | 'large' | 'xlarge';
export type MobilityLevel = 'independent' | 'assisted' | 'wheelchair';
export type HealthBridgeProvider = 'none' | 'health_connect' | 'apple_healthkit';

export type ActivityType = 'walk' | 'light_exercise' | 'daily_mobility' | 'imported_sync';
export type ActivitySource =
  | 'manual_input'
  | 'session_timer'
  | 'health_connect_import'
  | 'apple_healthkit_import';
export type ValidationStatus = 'verified_manual' | 'imported_verified' | 'needs_review';

export type RoutineCategory = 'meal' | 'hydration' | 'medication' | 'movement' | 'cognitive';
export type MoodType = 'calm' | 'happy' | 'restless' | 'tired' | 'confused';
export type AppetiteType = 'good' | 'moderate' | 'low';
export type AlertType = 'sos' | 'safe_zone_exit' | 'routine_reminder' | 'system_notice';
export type AlertStatus = 'active' | 'acknowledged' | 'resolved';
export type CognitiveExerciseType =
  | 'memory_match'
  | 'daily_orientation'
  | 'word_recall'
  | 'calm_breathing';

export type AppRoute =
  | 'dashboard'
  | 'activity'
  | 'history'
  | 'analytics'
  | 'assistant'
  | 'report'
  | 'patient-profile'
  | 'caregiver-dashboard'
  | 'daily-routine'
  | 'care-journal'
  | 'cognitive'
  | 'gps-tracking'
  | 'safe-zone'
  | 'emergency'
  | 'notifications'
  | 'settings'
  | 'privacy'
  | 'profile';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  patientModeEnabled: boolean;
  fontScale: FontScale;
  heightCm: number;
  weightKg: number;
  dailyStepTarget: number;
  aiConsentGranted: boolean;
  locationConsentGranted: boolean;
  healthBridgeProvider: HealthBridgeProvider;
  activePatientId?: string;
  onboardingCompleted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PatientProfile {
  id?: string;
  patientId: string;
  ownerId: string;
  authorizedUids: string[];
  fullName: string;
  birthYear: number;
  conditionNotes: string;
  mobilityLevel: MobilityLevel;
  dailyStepTarget: number;
  doctorScheduleNote: string;
  inviteCode: string;
  lastUsedInviteCode?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CaregiverRelationship {
  id: string;
  patientId: string;
  ownerId: string;
  memberUid: string;
  memberName: string;
  memberRole: UserRole;
  status: 'active' | 'revoked';
  authorizedUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CaregiverPermission {
  id: string;
  patientId: string;
  ownerId: string;
  memberUid: string;
  canViewActivity: boolean;
  canEditRoutine: boolean;
  canWriteCareLog: boolean;
  canViewLocation: boolean;
  canManageSafeZone: boolean;
  canTriggerSOS: boolean;
  canViewReports: boolean;
  canUseAI: boolean;
  authorizedUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyActivity {
  id: string;
  patientId: string;
  ownerId: string;
  authorizedUids: string[];
  dateKey: string;
  steps: number;
  distanceKm: number;
  caloriesKcal: number;
  durationMinutes: number;
  activityType: ActivityType;
  source: ActivitySource;
  validationStatus: ValidationStatus;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareRoutine {
  id: string;
  patientId: string;
  ownerId: string;
  authorizedUids: string[];
  title: string;
  category: RoutineCategory;
  scheduledTime: string;
  instruction: string;
  completedToday: boolean;
  lastCompletedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareLog {
  id: string;
  patientId: string;
  ownerId: string;
  authorizedUids: string[];
  authorName: string;
  mood: MoodType;
  appetite: AppetiteType;
  hydrationMl: number;
  summary: string;
  dateKey: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmergencyContact {
  id: string;
  patientId: string;
  ownerId: string;
  authorizedUids: string[];
  name: string;
  relation: string;
  phone: string;
  isPrimary: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SafeZone {
  id: string;
  patientId: string;
  ownerId: string;
  authorizedUids: string[];
  label: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LocationRecord {
  id: string;
  patientId: string;
  ownerId: string;
  authorizedUids: string[];
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  source: 'browser_geolocation' | 'manual_checkin';
  insideSafeZone: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareAlert {
  id: string;
  patientId: string;
  ownerId: string;
  authorizedUids: string[];
  type: AlertType;
  title: string;
  message: string;
  status: AlertStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CognitiveActivity {
  id: string;
  patientId: string;
  ownerId: string;
  authorizedUids: string[];
  exerciseType: CognitiveExerciseType;
  scorePercent: number;
  durationSeconds: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareReport {
  id: string;
  patientId: string;
  ownerId: string;
  authorizedUids: string[];
  periodLabel: string;
  totalSteps: number;
  routineAdherencePercent: number;
  summaryText: string;
  generatedBy: 'user_export' | 'gemini_assistant';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  DISPLAY_NAME_MAX: 100,
  NOTES_MAX: 300,
  CONDITION_NOTES_MAX: 600,
  SUMMARY_MAX: 1000,
  REPORT_TEXT_MAX: 4000,
  STEPS_MAX: 200000,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
} as const;
