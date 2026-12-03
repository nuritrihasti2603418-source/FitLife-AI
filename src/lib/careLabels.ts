import type {
  AlertStatus,
  AlertType,
  AppetiteType,
  CaregiverPermission,
  CognitiveExerciseType,
  MobilityLevel,
  MoodType,
  PatientProfile,
  RoutineCategory,
  UserRole,
} from '../types/fitlife';

export function roleLabel(role: UserRole): string {
  switch (role) {
    case 'patient':
      return 'Pasien';
    case 'family':
      return 'Keluarga';
    case 'caregiver':
      return 'Caregiver';
  }
}

export function mobilityLabel(level: MobilityLevel): string {
  switch (level) {
    case 'independent':
      return 'Mandiri';
    case 'assisted':
      return 'Membutuhkan Pendampingan';
    case 'wheelchair':
      return 'Pengguna Kursi Roda';
  }
}

export function moodLabel(mood: MoodType): string {
  switch (mood) {
    case 'calm':
      return 'Tenang';
    case 'happy':
      return 'Ceria';
    case 'tired':
      return 'Lelah';
    case 'restless':
      return 'Gelisah';
    case 'confused':
      return 'Bingung';
  }
}

export function appetiteLabel(appetite: AppetiteType): string {
  switch (appetite) {
    case 'good':
      return 'Baik';
    case 'moderate':
      return 'Sedang';
    case 'low':
      return 'Menurun';
  }
}

export function routineCategoryLabel(category: RoutineCategory): string {
  switch (category) {
    case 'meal':
      return 'Pengingat Makan';
    case 'hydration':
      return 'Pengingat Minum';
    case 'medication':
      return 'Obat (Instruksi Dokter)';
    case 'movement':
      return 'Aktivitas / Jalan Ringan';
    case 'cognitive':
      return 'Stimulasi Kognitif';
  }
}

export function exerciseTypeLabel(type: CognitiveExerciseType): string {
  switch (type) {
    case 'memory_match':
      return 'Kartu Memori';
    case 'daily_orientation':
      return 'Orientasi Hari & Bulan';
    case 'word_recall':
      return 'Ingat Benda Harian';
    case 'calm_breathing':
      return 'Pernapasan Tenang';
  }
}

export function alertStatusLabel(status: AlertStatus): string {
  switch (status) {
    case 'active':
      return 'Aktif';
    case 'acknowledged':
      return 'Diterima';
    case 'resolved':
      return 'Selesai';
  }
}

export function alertTypeLabel(type: AlertType): string {
  switch (type) {
    case 'sos':
      return 'SOS Darurat';
    case 'safe_zone_exit':
      return 'Keluar Safe Zone';
    case 'routine_reminder':
      return 'Pengingat Jadwal';
    case 'system_notice':
      return 'Info Sistem';
  }
}

export function locationSourceLabel(source: 'browser_geolocation' | 'manual_checkin'): string {
  return source === 'browser_geolocation' ? 'GPS Browser' : 'Check-In Manual';
}

export interface CareAccessFlags {
  isOwner: boolean;
  canViewActivity: boolean;
  canEditRoutine: boolean;
  canWriteCareLog: boolean;
  canViewLocation: boolean;
  canManageSafeZone: boolean;
  canTriggerSOS: boolean;
  canViewReports: boolean;
  canUseAI: boolean;
}

export function computeCareAccess(
  activePatient: PatientProfile | null,
  uid: string | undefined,
  permission: CaregiverPermission | null
): CareAccessFlags {
  if (!activePatient || !uid || activePatient.ownerId === uid) {
    return {
      isOwner: Boolean(activePatient && uid && activePatient.ownerId === uid),
      canViewActivity: true,
      canEditRoutine: true,
      canWriteCareLog: true,
      canViewLocation: true,
      canManageSafeZone: true,
      canTriggerSOS: true,
      canViewReports: true,
      canUseAI: true,
    };
  }

  return {
    isOwner: false,
    canViewActivity: permission?.canViewActivity ?? true,
    canEditRoutine: permission?.canEditRoutine ?? true,
    canWriteCareLog: permission?.canWriteCareLog ?? true,
    canViewLocation: permission?.canViewLocation ?? true,
    canManageSafeZone: permission?.canManageSafeZone ?? true,
    canTriggerSOS: permission?.canTriggerSOS ?? true,
    canViewReports: permission?.canViewReports ?? true,
    canUseAI: permission?.canUseAI ?? true,
  };
}
