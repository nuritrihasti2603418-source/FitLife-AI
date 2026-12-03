import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  EmailAuthProvider,
  deleteUser,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  buildFirestoreErrorInfo,
  db,
  formatReadableFirestoreError,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  estimateCaloriesKcal,
  estimateDistanceKm,
  getTodayDateKey,
  haversineDistanceMeters,
  isValidEmergencyPhone,
} from '../lib/calculations';
import {
  FIELD_LIMITS,
  type ActivitySource,
  type ActivityType,
  type AppetiteType,
  type CareAlert,
  type CareLog,
  type CareReport,
  type CareRoutine,
  type CaregiverPermission,
  type CaregiverRelationship,
  type CognitiveActivity,
  type CognitiveExerciseType,
  type DailyActivity,
  type EmergencyContact,
  type FontScale,
  type HealthBridgeProvider,
  type LocationRecord,
  type MobilityLevel,
  type MoodType,
  type PatientProfile,
  type RoutineCategory,
  type SafeZone,
  type UserAccount,
  type UserRole,
  type ValidationStatus,
} from '../types/fitlife';

interface FitLifeContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  emailVerified: boolean;
  userAccount: UserAccount | null;
  loadingAccount: boolean;
  refreshAuthUser: () => Promise<boolean>;
  sendResetPasswordEmail: (email: string) => Promise<void>;
  reauthenticateWithGoogle: () => Promise<void>;
  reauthenticateWithPassword: (password: string) => Promise<void>;
  linkGoogleAccount: () => Promise<void>;
  patientProfiles: PatientProfile[];
  activePatient: PatientProfile | null;
  setActivePatientId: (patientId: string) => Promise<void>;
  careMembers: CaregiverRelationship[];
  carePermissions: CaregiverPermission[];
  myPermissionForActivePatient: CaregiverPermission | null;
  activities: DailyActivity[];
  routines: CareRoutine[];
  careLogs: CareLog[];
  emergencyContacts: EmergencyContact[];
  safeZones: SafeZone[];
  locationRecords: LocationRecord[];
  careAlerts: CareAlert[];
  cognitiveSessions: CognitiveActivity[];
  careReports: CareReport[];
  dataError: string | null;
  clearDataError: () => void;
  completeAccountSetup: (input: {
    displayName: string;
    role: UserRole;
    heightCm: number;
    weightKg: number;
    dailyStepTarget: number;
    aiConsentGranted: boolean;
    locationConsentGranted: boolean;
    patientFullName?: string;
    patientBirthYear?: number;
    inviteCodeToJoin?: string;
  }) => Promise<void>;
  updateUserPreferences: (patch: Partial<UserAccount>) => Promise<void>;
  updatePatientProfile: (patch: Partial<PatientProfile>) => Promise<void>;
  createNewPatientProfile: (input: {
    fullName: string;
    birthYear: number;
    conditionNotes: string;
    mobilityLevel: MobilityLevel;
    dailyStepTarget: number;
    doctorScheduleNote: string;
  }) => Promise<string>;
  joinPatientByInviteCode: (inviteCode: string, memberRole: UserRole) => Promise<void>;
  syncPatientAccessToRecords: () => Promise<number>;
  revokeOrRestoreMemberAccess: (
    relationship: CaregiverRelationship,
    nextStatus: 'active' | 'revoked'
  ) => Promise<void>;
  regenerateInviteCode: () => Promise<string>;
  updateMemberPermissions: (
    permId: string,
    patch: Partial<
      Pick<
        CaregiverPermission,
        | 'canViewActivity'
        | 'canEditRoutine'
        | 'canWriteCareLog'
        | 'canViewLocation'
        | 'canManageSafeZone'
        | 'canTriggerSOS'
        | 'canViewReports'
        | 'canUseAI'
      >
    >
  ) => Promise<void>;
  logActivity: (input: {
    dateKey: string;
    steps: number;
    durationMinutes: number;
    activityType: ActivityType;
    source: ActivitySource;
    validationStatus: ValidationStatus;
    notes: string;
  }) => Promise<void>;
  deleteActivity: (activityId: string) => Promise<void>;
  addCareRoutine: (input: {
    title: string;
    category: RoutineCategory;
    scheduledTime: string;
    instruction: string;
  }) => Promise<void>;
  toggleRoutineToday: (routine: CareRoutine) => Promise<void>;
  deleteCareRoutine: (routineId: string) => Promise<void>;
  addCareLog: (input: {
    mood: MoodType;
    appetite: AppetiteType;
    hydrationMl: number;
    summary: string;
    dateKey: string;
  }) => Promise<void>;
  addEmergencyContact: (input: {
    name: string;
    relation: string;
    phone: string;
    isPrimary: boolean;
  }) => Promise<void>;
  deleteEmergencyContact: (contactId: string) => Promise<void>;
  saveSafeZone: (input: {
    label: string;
    latitude: number;
    longitude: number;
    radiusMeters: number;
    active: boolean;
  }) => Promise<void>;
  recordLocationCheckIn: (input: {
    latitude: number;
    longitude: number;
    accuracyMeters: number;
    source: 'browser_geolocation' | 'manual_checkin';
  }) => Promise<{ insideSafeZone: boolean; distanceMeters: number | null }>;
  triggerSOSAlert: (customMessage?: string) => Promise<void>;
  updateAlertStatus: (alert: CareAlert, status: 'acknowledged' | 'resolved') => Promise<void>;
  recordCognitiveSession: (input: {
    exerciseType: CognitiveExerciseType;
    scorePercent: number;
    durationSeconds: number;
    notes: string;
  }) => Promise<void>;
  saveCareReport: (input: {
    periodLabel: string;
    totalSteps: number;
    routineAdherencePercent: number;
    summaryText: string;
    generatedBy: 'user_export' | 'gemini_assistant';
  }) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccountAndAllData: () => Promise<void>;
}

const FitLifeContext = createContext<FitLifeContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function makeInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'FL-';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export const FitLifeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [loadingAccount, setLoadingAccount] = useState(true);

  const [patientProfiles, setPatientProfiles] = useState<PatientProfile[]>([]);
  const [careMembers, setCareMembers] = useState<CaregiverRelationship[]>([]);
  const [carePermissions, setCarePermissions] = useState<CaregiverPermission[]>([]);
  const [activities, setActivities] = useState<DailyActivity[]>([]);
  const [routines, setRoutines] = useState<CareRoutine[]>([]);
  const [careLogs, setCareLogs] = useState<CareLog[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [safeZones, setSafeZones] = useState<SafeZone[]>([]);
  const [locationRecords, setLocationRecords] = useState<LocationRecord[]>([]);
  const [careAlerts, setCareAlerts] = useState<CareAlert[]>([]);
  const [cognitiveSessions, setCognitiveSessions] = useState<CognitiveActivity[]>([]);
  const [careReports, setCareReports] = useState<CareReport[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);
  const [snapshotFatalError, setSnapshotFatalError] = useState<Error | null>(null);

  const handleSnapshotError = (
    err: unknown,
    operationType: OperationType,
    path: string
  ) => {
    // Abaikan error teardown bila pengguna sudah keluar / akun sedang dihapus
    if (!auth.currentUser) return;

    const errInfo = buildFirestoreErrorInfo(err, operationType, path);
    console.error('Firestore Error: ', JSON.stringify(errInfo));

    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '').toLowerCase()
        : '';
    const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();

    if (
      code === 'unavailable' ||
      code === 'deadline-exceeded' ||
      code === 'cancelled' ||
      msg.includes('client is offline') ||
      msg.includes('network')
    ) {
      setDataError(formatReadableFirestoreError(err));
      return;
    }

    if (
      code === 'permission-denied' ||
      msg.includes('missing or insufficient permissions')
    ) {
      // Teruskan secara sinkron ke ErrorBoundary tanpa menimbulkan Unhandled Promise Rejection
      setSnapshotFatalError(new Error(JSON.stringify(errInfo)));
      return;
    }

    setDataError(formatReadableFirestoreError(err));
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setEmailVerified(Boolean(user?.emailVerified));
      setAuthReady(true);
      if (!user) {
        setUserAccount(null);
        setLoadingAccount(false);
        setSnapshotFatalError(null);
        setDataError(null);
        setPatientProfiles([]);
        setCareMembers([]);
        setCarePermissions([]);
        setActivities([]);
        setRoutines([]);
        setCareLogs([]);
        setEmergencyContacts([]);
        setSafeZones([]);
        setLocationRecords([]);
        setCareAlerts([]);
        setCognitiveSessions([]);
        setCareReports([]);
      } else {
        setLoadingAccount(true);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const userDocRef = doc(db, 'users', firebaseUser.uid);
    const unsubUser = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          setUserAccount(snap.data() as UserAccount);
        } else {
          setUserAccount(null);
        }
        setLoadingAccount(false);
      },
      (err) => {
        setLoadingAccount(false);
        handleSnapshotError(err, OperationType.GET, `users/${firebaseUser.uid}`);
      }
    );
    return () => unsubUser();
  }, [authReady, firebaseUser]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !emailVerified || !userAccount) {
      return;
    }

    const uid = firebaseUser.uid;
    let disposed = false;
    const unsubscribers: Array<() => void> = [];

    const subscribeCol = <T,>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      sortField?: string
    ) => {
      let activeUnsub: (() => void) | null = null;
      const q = sortField
        ? query(
            collection(db, colName),
            where('authorizedUids', 'array-contains', uid),
            orderBy(sortField, 'desc')
          )
        : query(collection(db, colName), where('authorizedUids', 'array-contains', uid));

      activeUnsub = onSnapshot(
        q,
        (snapshot) => {
          const items = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Record<string, unknown>),
          })) as T[];
          setter(items);
        },
        (err) => {
          if (disposed) return;
          const errCode =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code || '').toLowerCase()
              : '';
          const errMsg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();

          // Fallback aman tanpa orderBy jika composite index belum tersedia
          if (sortField && (errMsg.includes('index') || errCode === 'failed-precondition')) {
            activeUnsub?.();
            const fallbackQ = query(
              collection(db, colName),
              where('authorizedUids', 'array-contains', uid)
            );
            activeUnsub = onSnapshot(
              fallbackQ,
              (snap2) => {
                const items2 = snap2.docs.map((d) => ({
                  id: d.id,
                  ...(d.data() as Record<string, unknown>),
                })) as T[];
                setter(items2);
              },
              (err2) => handleSnapshotError(err2, OperationType.LIST, colName)
            );
            return;
          }
          handleSnapshotError(err, OperationType.LIST, colName);
        }
      );

      unsubscribers.push(() => {
        activeUnsub?.();
      });
    };

    subscribeCol<PatientProfile>('patient_profiles', setPatientProfiles);
    subscribeCol<CaregiverRelationship>('caregiver_relationships', setCareMembers);
    subscribeCol<CaregiverPermission>('caregiver_permissions', setCarePermissions);
    subscribeCol<DailyActivity>('daily_activities', setActivities, 'dateKey');
    subscribeCol<CareRoutine>('care_routines', setRoutines);
    subscribeCol<CareLog>('care_logs', setCareLogs, 'createdAt');
    subscribeCol<EmergencyContact>('emergency_contacts', setEmergencyContacts);
    subscribeCol<SafeZone>('safe_zones', setSafeZones);
    subscribeCol<LocationRecord>('location_records', setLocationRecords, 'createdAt');
    subscribeCol<CareAlert>('care_alerts', setCareAlerts, 'createdAt');
    subscribeCol<CognitiveActivity>('cognitive_activities', setCognitiveSessions, 'createdAt');
    subscribeCol<CareReport>('care_reports', setCareReports, 'createdAt');

    return () => {
      disposed = true;
      unsubscribers.forEach((fn) => fn());
    };
  }, [authReady, firebaseUser, emailVerified, userAccount?.uid]);

  const activePatient = useMemo(() => {
    if (patientProfiles.length === 0) return null;
    if (userAccount?.activePatientId) {
      const found = patientProfiles.find((p) => p.patientId === userAccount.activePatientId);
      if (found) return found;
    }
    return patientProfiles[0];
  }, [patientProfiles, userAccount?.activePatientId]);

  const myPermissionForActivePatient = useMemo(() => {
    if (!activePatient || !firebaseUser) return null;
    return (
      carePermissions.find(
        (p) => p.patientId === activePatient.patientId && p.memberUid === firebaseUser.uid
      ) || null
    );
  }, [activePatient, carePermissions, firebaseUser]);

  const activeAuthorizedUids = useMemo(() => {
    if (activePatient && activePatient.authorizedUids.length > 0) {
      return activePatient.authorizedUids.slice(0, 10);
    }
    return firebaseUser ? [firebaseUser.uid] : [];
  }, [activePatient, firebaseUser]);

  const completeAccountSetup: FitLifeContextValue['completeAccountSetup'] = async (input) => {
    if (!firebaseUser) throw new Error('Pengguna belum masuk.');
    const uid = firebaseUser.uid;
    const cleanName = input.displayName.trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX) || 'Pengguna FitLife';
    const safeHeight = Math.max(100, Math.min(230, Math.round(input.heightCm || 165)));
    const safeWeight = Math.max(30, Math.min(250, Math.round(input.weightKg || 65)));
    const safeTarget = Math.max(500, Math.min(50000, Math.round(input.dailyStepTarget || 5000)));
    const patientMode = input.role === 'patient';
    const fontScale: FontScale = input.role === 'patient' ? 'large' : 'normal';

    let chosenPatientId = `pt_${uid}`;
    let currentOp: OperationType = OperationType.WRITE;
    let currentPath = `users/${uid}`;

    try {
      const userRef = doc(db, 'users', uid);
      currentOp = OperationType.GET;
      currentPath = `users/${uid}`;
      const userSnap = await getDoc(userRef);

      const upsertUserAccount = async (targetPatientId: string) => {
        const mutableFields = {
          displayName: cleanName,
          role: input.role,
          patientModeEnabled: patientMode,
          fontScale,
          heightCm: safeHeight,
          weightKg: safeWeight,
          dailyStepTarget: safeTarget,
          aiConsentGranted: input.aiConsentGranted,
          locationConsentGranted: input.locationConsentGranted,
          healthBridgeProvider: 'none' as HealthBridgeProvider,
          activePatientId: targetPatientId,
          onboardingCompleted: true,
          updatedAt: serverTimestamp(),
        };
        if (userSnap.exists()) {
          currentOp = OperationType.UPDATE;
          currentPath = `users/${uid}`;
          await updateDoc(userRef, mutableFields);
        } else {
          currentOp = OperationType.CREATE;
          currentPath = `users/${uid}`;
          await setDoc(userRef, {
            uid,
            email: firebaseUser.email || `${uid}@fitlife.app`,
            ...mutableFields,
            createdAt: serverTimestamp(),
          });
        }
      };

      if (input.inviteCodeToJoin && input.inviteCodeToJoin.trim()) {
        const cleanCode = input.inviteCodeToJoin.trim().toUpperCase();
        currentOp = OperationType.GET;
        currentPath = `care_invites/${cleanCode}`;
        const inviteRef = doc(db, 'care_invites', cleanCode);
        const inviteSnap = await getDoc(inviteRef);
        if (!inviteSnap.exists() || !inviteSnap.data().active) {
          throw new Error('Kode undangan tidak ditemukan atau sudah nonaktif.');
        }
        const inviteData = inviteSnap.data() as { patientId: string; ownerId: string };
        chosenPatientId = inviteData.patientId;

        await upsertUserAccount(chosenPatientId);

        const relId = `${chosenPatientId}_${uid}`;
        currentOp = OperationType.GET;
        currentPath = `caregiver_relationships/${relId}`;
        const existingRelSnap = await getDoc(doc(db, 'caregiver_relationships', relId));
        if (existingRelSnap.exists() && existingRelSnap.data().status === 'revoked') {
          throw new Error(
            'Akses Anda untuk profil pasien ini sebelumnya dinonaktifkan oleh pemilik profil. Hubungi pemilik profil untuk memulihkan akses.'
          );
        }

        // Join patient profile atomically using arrayUnion without pre-reading restricted doc
        const ptRef = doc(db, 'patient_profiles', chosenPatientId);
        const alreadyMember = patientProfiles.some((p) => p.patientId === chosenPatientId);
        if (!alreadyMember) {
          currentOp = OperationType.UPDATE;
          currentPath = `patient_profiles/${chosenPatientId}`;
          await updateDoc(ptRef, {
            authorizedUids: arrayUnion(uid),
            lastUsedInviteCode: cleanCode,
            updatedAt: serverTimestamp(),
          });
        }

        const memberAuthorizedUids = Array.from(new Set([inviteData.ownerId, uid]));
        currentOp = OperationType.WRITE;
        currentPath = `caregiver_relationships/${relId}`;
        const batch = writeBatch(db);
        batch.set(doc(db, 'caregiver_relationships', relId), {
          patientId: chosenPatientId,
          ownerId: inviteData.ownerId,
          memberUid: uid,
          memberName: cleanName,
          memberRole: input.role,
          status: 'active',
          authorizedUids: memberAuthorizedUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'caregiver_permissions', relId), {
          patientId: chosenPatientId,
          ownerId: inviteData.ownerId,
          memberUid: uid,
          canViewActivity: true,
          canEditRoutine: true,
          canWriteCareLog: true,
          canViewLocation: true,
          canManageSafeZone: input.role === 'family',
          canTriggerSOS: true,
          canViewReports: true,
          canUseAI: true,
          authorizedUids: memberAuthorizedUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        return;
      }

      // Otherwise ensure default patient profile owned by this user exists first
      const ptRef = doc(db, 'patient_profiles', chosenPatientId);
      currentOp = OperationType.GET;
      currentPath = `patient_profiles/${chosenPatientId}`;
      const ptSnap = await getDoc(ptRef);
      const inviteCode = makeInviteCode();

      await upsertUserAccount(chosenPatientId);

      if (!ptSnap.exists()) {
        const patientName = (input.patientFullName || cleanName).trim().slice(0, 100);
        const birthYear = Math.max(1910, Math.min(2025, input.patientBirthYear || 1958));
        currentOp = OperationType.CREATE;
        currentPath = `patient_profiles/${chosenPatientId}`;
        await setDoc(ptRef, {
          patientId: chosenPatientId,
          ownerId: uid,
          authorizedUids: [uid],
          fullName: patientName,
          birthYear,
          conditionNotes:
            input.role === 'patient'
              ? 'Pemantauan kesehatan harian mandiri & rutinitas tenang.'
              : 'Profil pendampingan FitLife Care siap dilengkapi catatan dokter.',
          mobilityLevel: 'independent',
          dailyStepTarget: safeTarget,
          doctorScheduleNote: 'Ikuti jadwal obat dan kontrol sesuai anjuran dokter.',
          inviteCode,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        currentOp = OperationType.CREATE;
        currentPath = `care_invites/${inviteCode}`;
        await setDoc(doc(db, 'care_invites', inviteCode), {
          inviteCode,
          patientId: chosenPatientId,
          ownerId: uid,
          patientLabel: patientName,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      if (
        err instanceof Error &&
        !err.message.toLowerCase().includes('permission') &&
        !err.message.toLowerCase().includes('missing or insufficient')
      ) {
        throw err;
      }
      handleFirestoreError(err, currentOp, currentPath);
    }
  };

  const updateUserPreferences: FitLifeContextValue['updateUserPreferences'] = async (patch) => {
    if (!firebaseUser) return;
    const allowedPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
      allowedPatch.displayName = patch.displayName.trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX);
    }
    if (patch.role) allowedPatch.role = patch.role;
    if (typeof patch.patientModeEnabled === 'boolean') {
      allowedPatch.patientModeEnabled = patch.patientModeEnabled;
    }
    if (patch.fontScale) allowedPatch.fontScale = patch.fontScale;
    if (typeof patch.heightCm === 'number') {
      allowedPatch.heightCm = Math.max(50, Math.min(250, Math.round(patch.heightCm)));
    }
    if (typeof patch.weightKg === 'number') {
      allowedPatch.weightKg = Math.max(20, Math.min(300, Math.round(patch.weightKg)));
    }
    if (typeof patch.dailyStepTarget === 'number') {
      allowedPatch.dailyStepTarget = Math.max(500, Math.min(50000, Math.round(patch.dailyStepTarget)));
    }
    if (typeof patch.aiConsentGranted === 'boolean') {
      allowedPatch.aiConsentGranted = patch.aiConsentGranted;
    }
    if (typeof patch.locationConsentGranted === 'boolean') {
      allowedPatch.locationConsentGranted = patch.locationConsentGranted;
    }
    if (patch.healthBridgeProvider) {
      allowedPatch.healthBridgeProvider = patch.healthBridgeProvider;
    }
    if (typeof patch.activePatientId === 'string') {
      allowedPatch.activePatientId = patch.activePatientId;
    }

    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), allowedPatch);
      if (typeof allowedPatch.displayName === 'string' && auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: allowedPatch.displayName }).catch(() => {
          // Abaikan jika sinkronisasi profil Auth gagal sementara
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const setActivePatientId = async (patientId: string) => {
    await updateUserPreferences({ activePatientId: patientId });
  };

  const updatePatientProfile: FitLifeContextValue['updatePatientProfile'] = async (patch) => {
    if (!activePatient) throw new Error('Profil pasien tidak ditemukan.');
    const allowed: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof patch.fullName === 'string' && patch.fullName.trim()) {
      allowed.fullName = patch.fullName.trim().slice(0, 100);
    }
    if (typeof patch.birthYear === 'number') {
      allowed.birthYear = Math.max(1900, Math.min(2026, Math.round(patch.birthYear)));
    }
    if (typeof patch.conditionNotes === 'string') {
      allowed.conditionNotes = patch.conditionNotes.slice(0, FIELD_LIMITS.CONDITION_NOTES_MAX);
    }
    if (patch.mobilityLevel) allowed.mobilityLevel = patch.mobilityLevel;
    if (typeof patch.dailyStepTarget === 'number') {
      allowed.dailyStepTarget = Math.max(500, Math.min(50000, Math.round(patch.dailyStepTarget)));
    }
    if (typeof patch.doctorScheduleNote === 'string') {
      allowed.doctorScheduleNote = patch.doctorScheduleNote.slice(0, FIELD_LIMITS.CONDITION_NOTES_MAX);
    }
    try {
      await updateDoc(doc(db, 'patient_profiles', activePatient.patientId), allowed);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `patient_profiles/${activePatient.patientId}`);
    }
  };

  const createNewPatientProfile: FitLifeContextValue['createNewPatientProfile'] = async (input) => {
    if (!firebaseUser) throw new Error('Harus masuk terlebih dahulu.');
    const uid = firebaseUser.uid;
    const patientId = makeId('pt');
    const inviteCode = makeInviteCode();

    try {
      await setDoc(doc(db, 'patient_profiles', patientId), {
        patientId,
        ownerId: uid,
        authorizedUids: [uid],
        fullName: input.fullName.trim().slice(0, 100),
        birthYear: Math.max(1900, Math.min(2026, Math.round(input.birthYear))),
        conditionNotes: input.conditionNotes.trim().slice(0, FIELD_LIMITS.CONDITION_NOTES_MAX),
        mobilityLevel: input.mobilityLevel,
        dailyStepTarget: Math.max(500, Math.min(50000, Math.round(input.dailyStepTarget))),
        doctorScheduleNote: input.doctorScheduleNote.trim().slice(0, FIELD_LIMITS.CONDITION_NOTES_MAX),
        inviteCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'care_invites', inviteCode), {
        inviteCode,
        patientId,
        ownerId: uid,
        patientLabel: input.fullName.trim().slice(0, 100),
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateUserPreferences({ activePatientId: patientId });
      return patientId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `patient_profiles/${patientId}`);
    }
  };

  const joinPatientByInviteCode: FitLifeContextValue['joinPatientByInviteCode'] = async (
    rawCode,
    memberRole
  ) => {
    if (!firebaseUser || !userAccount) throw new Error('Harus masuk terlebih dahulu.');
    const code = rawCode.trim().toUpperCase();
    if (!FIELD_LIMITS.ID_REGEX.test(code) || code.length < 6) {
      throw new Error('Format kode undangan tidak valid.');
    }

    try {
      const inviteSnap = await getDoc(doc(db, 'care_invites', code));
      if (!inviteSnap.exists() || !inviteSnap.data().active) {
        throw new Error('Kode undangan tidak ditemukan atau tidak aktif.');
      }
      const { patientId, ownerId } = inviteSnap.data() as { patientId: string; ownerId: string };
      const relId = `${patientId}_${firebaseUser.uid}`;
      const existingRelSnap = await getDoc(doc(db, 'caregiver_relationships', relId));
      if (existingRelSnap.exists() && existingRelSnap.data().status === 'revoked') {
        throw new Error(
          'Akses Anda untuk profil pasien ini sebelumnya dinonaktifkan oleh pemilik profil. Hubungi pemilik profil untuk memulihkan akses.'
        );
      }
      const ptRef = doc(db, 'patient_profiles', patientId);
      const alreadyMember = patientProfiles.some((p) => p.patientId === patientId);
      if (!alreadyMember) {
        await updateDoc(ptRef, {
          authorizedUids: arrayUnion(firebaseUser.uid),
          lastUsedInviteCode: code,
          updatedAt: serverTimestamp(),
        });
      }
      const memberAuthorizedUids = Array.from(new Set([ownerId, firebaseUser.uid]));
      const batch = writeBatch(db);
      batch.set(doc(db, 'caregiver_relationships', relId), {
        patientId,
        ownerId,
        memberUid: firebaseUser.uid,
        memberName: userAccount.displayName,
        memberRole,
        status: 'active',
        authorizedUids: memberAuthorizedUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'caregiver_permissions', relId), {
        patientId,
        ownerId,
        memberUid: firebaseUser.uid,
        canViewActivity: true,
        canEditRoutine: true,
        canWriteCareLog: true,
        canViewLocation: true,
        canManageSafeZone: memberRole === 'family',
        canTriggerSOS: true,
        canViewReports: true,
        canUseAI: true,
        authorizedUids: memberAuthorizedUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await updateUserPreferences({ activePatientId: patientId });
    } catch (err) {
      if (err instanceof Error && !err.message.includes('permission')) {
        throw err;
      }
      handleFirestoreError(err, OperationType.WRITE, `care_invites/${code}`);
    }
  };

  const syncAuthorizedUidsForPatient = async (
    patientId: string,
    targetUids: string[]
  ): Promise<number> => {
    if (!firebaseUser) return 0;
    const collectionsToSync = [
      'daily_activities',
      'care_routines',
      'care_logs',
      'emergency_contacts',
      'safe_zones',
      'location_records',
      'care_alerts',
      'cognitive_activities',
      'care_reports',
    ];
    let updatedCount = 0;
    const cappedUids = targetUids.slice(0, 10);

    for (const colName of collectionsToSync) {
      const q = query(
        collection(db, colName),
        where('authorizedUids', 'array-contains', firebaseUser.uid)
      );
      const snap = await getDocs(q);
      const matchingDocs = snap.docs.filter((d) => d.data().patientId === patientId);
      if (matchingDocs.length > 0) {
        const batch = writeBatch(db);
        let batchOps = 0;
        for (const docSnap of matchingDocs) {
          const current = (docSnap.data().authorizedUids as string[]) || [];
          const same =
            current.length === cappedUids.length &&
            cappedUids.every((u, idx) => current[idx] === u);
          if (!same) {
            batch.update(docSnap.ref, {
              authorizedUids: cappedUids,
              updatedAt: serverTimestamp(),
            });
            batchOps++;
            updatedCount++;
          }
        }
        if (batchOps > 0) {
          await batch.commit();
        }
      }
    }
    return updatedCount;
  };

  const syncPatientAccessToRecords = async (): Promise<number> => {
    if (!firebaseUser || !activePatient) throw new Error('Profil pasien tidak ditemukan.');
    if (activePatient.ownerId !== firebaseUser.uid) {
      throw new Error('Hanya pemilik profil pasien yang dapat menyinkronkan akses anggota.');
    }
    try {
      return await syncAuthorizedUidsForPatient(
        activePatient.patientId,
        activePatient.authorizedUids
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `patient_profiles/${activePatient.patientId}`);
    }
  };

  const revokeOrRestoreMemberAccess: FitLifeContextValue['revokeOrRestoreMemberAccess'] = async (
    relationship,
    nextStatus
  ) => {
    if (!firebaseUser || !activePatient) throw new Error('Profil pasien tidak ditemukan.');
    if (activePatient.ownerId !== firebaseUser.uid) {
      throw new Error('Hanya pemilik profil pasien yang dapat mengubah akses anggota.');
    }
    try {
      const ptRef = doc(db, 'patient_profiles', activePatient.patientId);
      const nextUids =
        nextStatus === 'revoked'
          ? activePatient.authorizedUids.filter(
              (u) => u !== relationship.memberUid || u === activePatient.ownerId
            )
          : Array.from(new Set([...activePatient.authorizedUids, relationship.memberUid])).slice(
              0,
              10
            );

      await updateDoc(ptRef, {
        authorizedUids: nextUids,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'caregiver_relationships', relationship.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await syncAuthorizedUidsForPatient(activePatient.patientId, nextUids);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `caregiver_relationships/${relationship.id}`);
    }
  };

  const regenerateInviteCode = async (): Promise<string> => {
    if (!firebaseUser || !activePatient) throw new Error('Profil pasien tidak ditemukan.');
    if (activePatient.ownerId !== firebaseUser.uid) {
      throw new Error('Hanya pemilik profil pasien yang dapat membuat kode undangan baru.');
    }
    const newCode = makeInviteCode();
    try {
      if (activePatient.inviteCode) {
        await updateDoc(doc(db, 'care_invites', activePatient.inviteCode), {
          active: false,
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // Abaikan bila dokumen undangan lama belum ada
        });
      }
      await setDoc(doc(db, 'care_invites', newCode), {
        inviteCode: newCode,
        patientId: activePatient.patientId,
        ownerId: firebaseUser.uid,
        patientLabel: activePatient.fullName,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'patient_profiles', activePatient.patientId), {
        inviteCode: newCode,
        updatedAt: serverTimestamp(),
      });
      return newCode;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `care_invites/${newCode}`);
    }
  };

  const updateMemberPermissions: FitLifeContextValue['updateMemberPermissions'] = async (
    permId,
    patch
  ) => {
    try {
      await updateDoc(doc(db, 'caregiver_permissions', permId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `caregiver_permissions/${permId}`);
    }
  };

  const logActivity: FitLifeContextValue['logActivity'] = async (input) => {
    if (!firebaseUser || !activePatient || !userAccount) {
      throw new Error('Profil belum siap.');
    }
    const id = makeId('act');
    const safeSteps = Math.max(0, Math.min(FIELD_LIMITS.STEPS_MAX, Math.round(input.steps)));
    const safeDuration = Math.max(0, Math.min(1440, Math.round(input.durationMinutes)));
    const distanceKm = Math.max(0, Math.min(200, estimateDistanceKm(safeSteps, userAccount.heightCm)));
    const caloriesKcal = Math.max(0, Math.min(15000, estimateCaloriesKcal(safeSteps, userAccount.weightKg)));

    try {
      await setDoc(doc(db, 'daily_activities', id), {
        patientId: activePatient.patientId,
        ownerId: firebaseUser.uid,
        authorizedUids: activeAuthorizedUids,
        dateKey: input.dateKey,
        steps: safeSteps,
        distanceKm,
        caloriesKcal,
        durationMinutes: safeDuration,
        activityType: input.activityType,
        source: input.source,
        validationStatus: input.validationStatus,
        notes: input.notes.trim().slice(0, FIELD_LIMITS.NOTES_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `daily_activities/${id}`);
    }
  };

  const deleteActivity = async (activityId: string) => {
    try {
      await deleteDoc(doc(db, 'daily_activities', activityId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `daily_activities/${activityId}`);
    }
  };

  const addCareRoutine: FitLifeContextValue['addCareRoutine'] = async (input) => {
    if (!firebaseUser || !activePatient) throw new Error('Profil pasien tidak ditemukan.');
    const cleanTitle = input.title.trim().slice(0, 120);
    if (!cleanTitle) throw new Error('Judul jadwal wajib diisi.');
    const rawTime = input.scheduledTime.trim();
    const timeMatch = rawTime.match(/^(\d{1,2}):(\d{2})$/);
    const cleanTime = timeMatch
      ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`
      : '08:00';
    const id = makeId('rt');
    try {
      await setDoc(doc(db, 'care_routines', id), {
        patientId: activePatient.patientId,
        ownerId: firebaseUser.uid,
        authorizedUids: activeAuthorizedUids,
        title: cleanTitle,
        category: input.category,
        scheduledTime: cleanTime,
        instruction: input.instruction.trim().slice(0, FIELD_LIMITS.NOTES_MAX),
        completedToday: false,
        lastCompletedDate: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `care_routines/${id}`);
    }
  };

  const toggleRoutineToday: FitLifeContextValue['toggleRoutineToday'] = async (routine) => {
    const today = getTodayDateKey();
    const isCurrentlyDoneToday = routine.completedToday && routine.lastCompletedDate === today;
    try {
      await updateDoc(doc(db, 'care_routines', routine.id), {
        completedToday: !isCurrentlyDoneToday,
        lastCompletedDate: !isCurrentlyDoneToday ? today : '',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `care_routines/${routine.id}`);
    }
  };

  const deleteCareRoutine = async (routineId: string) => {
    try {
      await deleteDoc(doc(db, 'care_routines', routineId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `care_routines/${routineId}`);
    }
  };

  const addCareLog: FitLifeContextValue['addCareLog'] = async (input) => {
    if (!firebaseUser || !activePatient || !userAccount) throw new Error('Profil tidak ditemukan.');
    const cleanSummary = input.summary.trim().slice(0, FIELD_LIMITS.SUMMARY_MAX);
    if (!cleanSummary) throw new Error('Ringkasan catatan tidak boleh kosong.');
    const id = makeId('log');
    try {
      await setDoc(doc(db, 'care_logs', id), {
        patientId: activePatient.patientId,
        ownerId: firebaseUser.uid,
        authorizedUids: activeAuthorizedUids,
        authorName: (userAccount.displayName || 'Pengguna FitLife').trim().slice(0, 100),
        mood: input.mood,
        appetite: input.appetite,
        hydrationMl: Math.max(0, Math.min(10000, Math.round(input.hydrationMl))),
        summary: cleanSummary,
        dateKey: input.dateKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `care_logs/${id}`);
    }
  };

  const addEmergencyContact: FitLifeContextValue['addEmergencyContact'] = async (input) => {
    if (!firebaseUser || !activePatient) throw new Error('Profil tidak ditemukan.');
    if (!isValidEmergencyPhone(input.phone)) {
      throw new Error('Format nomor telepon darurat tidak valid (minimal 5 digit angka).');
    }
    const id = makeId('ec');
    try {
      await setDoc(doc(db, 'emergency_contacts', id), {
        patientId: activePatient.patientId,
        ownerId: firebaseUser.uid,
        authorizedUids: activeAuthorizedUids,
        name: input.name.trim().slice(0, 100),
        relation: input.relation.trim().slice(0, 60),
        phone: input.phone.trim().slice(0, 30),
        isPrimary: input.isPrimary,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `emergency_contacts/${id}`);
    }
  };

  const deleteEmergencyContact = async (contactId: string) => {
    try {
      await deleteDoc(doc(db, 'emergency_contacts', contactId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `emergency_contacts/${contactId}`);
    }
  };

  const saveSafeZone: FitLifeContextValue['saveSafeZone'] = async (input) => {
    if (!firebaseUser || !activePatient) throw new Error('Profil tidak ditemukan.');
    const cleanLabel = input.label.trim().slice(0, 80) || 'Rumah Utama';
    const cleanLat = Number(input.latitude.toFixed(6));
    const cleanLon = Number(input.longitude.toFixed(6));
    const cleanRadius = Math.max(20, Math.min(10000, Math.round(input.radiusMeters)));
    const existingZone = safeZones.find((z) => z.patientId === activePatient.patientId);

    if (existingZone && existingZone.authorizedUids.includes(firebaseUser.uid)) {
      try {
        await updateDoc(doc(db, 'safe_zones', existingZone.id), {
          label: cleanLabel,
          latitude: cleanLat,
          longitude: cleanLon,
          radiusMeters: cleanRadius,
          active: input.active,
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `safe_zones/${existingZone.id}`);
      }
    }

    const id = makeId('sz');
    try {
      await setDoc(doc(db, 'safe_zones', id), {
        patientId: activePatient.patientId,
        ownerId: firebaseUser.uid,
        authorizedUids: activeAuthorizedUids,
        label: cleanLabel,
        latitude: cleanLat,
        longitude: cleanLon,
        radiusMeters: cleanRadius,
        active: input.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `safe_zones/${id}`);
    }
  };

  const recordLocationCheckIn: FitLifeContextValue['recordLocationCheckIn'] = async (input) => {
    if (!firebaseUser || !activePatient) throw new Error('Profil tidak ditemukan.');
    const activeZones = safeZones.filter(
      (z) => z.patientId === activePatient.patientId && z.active
    );
    let insideSafeZone = true;
    let nearestDistance: number | null = null;

    if (activeZones.length > 0) {
      insideSafeZone = false;
      for (const z of activeZones) {
        const dist = haversineDistanceMeters(input.latitude, input.longitude, z.latitude, z.longitude);
        if (nearestDistance === null || dist < nearestDistance) {
          nearestDistance = dist;
        }
        if (dist <= z.radiusMeters) {
          insideSafeZone = true;
        }
      }
    }

    const locId = makeId('loc');
    try {
      await setDoc(doc(db, 'location_records', locId), {
        patientId: activePatient.patientId,
        ownerId: firebaseUser.uid,
        authorizedUids: activeAuthorizedUids,
        latitude: Number(input.latitude.toFixed(6)),
        longitude: Number(input.longitude.toFixed(6)),
        accuracyMeters: Math.max(0, Math.min(50000, Math.round(input.accuracyMeters))),
        source: input.source,
        insideSafeZone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (!insideSafeZone && activeZones.length > 0) {
        const alertId = makeId('al');
        await setDoc(doc(db, 'care_alerts', alertId), {
          patientId: activePatient.patientId,
          ownerId: firebaseUser.uid,
          authorizedUids: activeAuthorizedUids,
          type: 'safe_zone_exit',
          title: 'Lokasi Di Luar Safe Zone',
          message: `Check-in lokasi tercatat ${nearestDistance ?? 0} m dari pusat zona aman aktif. Segera lakukan verifikasi langsung dengan pasien/pendamping.`,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return { insideSafeZone, distanceMeters: nearestDistance };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `location_records/${locId}`);
    }
  };

  const triggerSOSAlert: FitLifeContextValue['triggerSOSAlert'] = async (customMessage) => {
    if (!firebaseUser || !activePatient) throw new Error('Profil tidak ditemukan.');
    const alertId = makeId('sos');
    try {
      await setDoc(doc(db, 'care_alerts', alertId), {
        patientId: activePatient.patientId,
        ownerId: firebaseUser.uid,
        authorizedUids: activeAuthorizedUids,
        type: 'sos',
        title: `Panggilan Darurat SOS — ${activePatient.fullName}`.slice(0, 120),
        message: (
          customMessage ||
          'Tombol SOS ditekan. Keluarga dan caregiver dimohon segera menghubungi pasien atau kontak darurat.'
        )
          .trim()
          .slice(0, 400),
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `care_alerts/${alertId}`);
    }
  };

  const updateAlertStatus: FitLifeContextValue['updateAlertStatus'] = async (alert, status) => {
    if (alert.status === 'resolved') return;
    try {
      await updateDoc(doc(db, 'care_alerts', alert.id), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `care_alerts/${alert.id}`);
    }
  };

  const recordCognitiveSession: FitLifeContextValue['recordCognitiveSession'] = async (input) => {
    if (!firebaseUser || !activePatient) throw new Error('Profil tidak ditemukan.');
    const id = makeId('cog');
    try {
      await setDoc(doc(db, 'cognitive_activities', id), {
        patientId: activePatient.patientId,
        ownerId: firebaseUser.uid,
        authorizedUids: activeAuthorizedUids,
        exerciseType: input.exerciseType,
        scorePercent: Math.max(0, Math.min(100, Math.round(input.scorePercent))),
        durationSeconds: Math.max(1, Math.min(7200, Math.round(input.durationSeconds))),
        notes: input.notes.trim().slice(0, FIELD_LIMITS.NOTES_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `cognitive_activities/${id}`);
    }
  };

  const saveCareReport: FitLifeContextValue['saveCareReport'] = async (input) => {
    if (!firebaseUser || !activePatient) throw new Error('Profil tidak ditemukan.');
    const cleanSummary = input.summaryText.trim().slice(0, FIELD_LIMITS.REPORT_TEXT_MAX);
    const cleanPeriod = input.periodLabel.trim().slice(0, 60) || '7 Hari Terakhir';
    if (!cleanSummary) throw new Error('Isi ringkasan laporan tidak boleh kosong.');
    const id = makeId('rep');
    try {
      await setDoc(doc(db, 'care_reports', id), {
        patientId: activePatient.patientId,
        ownerId: firebaseUser.uid,
        authorizedUids: activeAuthorizedUids,
        periodLabel: cleanPeriod,
        totalSteps: Math.max(0, Math.min(10000000, Math.round(input.totalSteps))),
        routineAdherencePercent: Math.max(0, Math.min(100, Math.round(input.routineAdherencePercent))),
        summaryText: cleanSummary,
        generatedBy: input.generatedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `care_reports/${id}`);
    }
  };

  const refreshAuthUser = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const verified = Boolean(auth.currentUser.emailVerified);
    setFirebaseUser(auth.currentUser);
    setEmailVerified(verified);
    return verified;
  };

  const sendResetPasswordEmail = async (email: string): Promise<void> => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const reauthenticateWithGoogle = async (): Promise<void> => {
    if (!auth.currentUser) throw new Error('Pengguna belum masuk.');
    await reauthenticateWithPopup(auth.currentUser, googleProvider);
  };

  const reauthenticateWithPassword = async (password: string): Promise<void> => {
    if (!auth.currentUser || !auth.currentUser.email) {
      throw new Error('Akun email tidak tersedia untuk verifikasi kata sandi.');
    }
    const credential = EmailAuthProvider.credential(auth.currentUser.email, password);
    await reauthenticateWithCredential(auth.currentUser, credential);
  };

  const linkGoogleAccount = async (): Promise<void> => {
    if (!auth.currentUser) throw new Error('Pengguna belum masuk.');
    await linkWithPopup(auth.currentUser, googleProvider);
    setFirebaseUser(auth.currentUser);
    setEmailVerified(Boolean(auth.currentUser.emailVerified));
  };

  const logout = async () => {
    await signOut(auth);
  };

  const deleteAccountAndAllData = async () => {
    if (!firebaseUser) return;
    const lastSignInMs = firebaseUser.metadata?.lastSignInTime
      ? Date.parse(firebaseUser.metadata.lastSignInTime)
      : 0;
    if (!lastSignInMs || Date.now() - lastSignInMs > 4 * 60 * 1000) {
      throw new Error(
        'REQUIRES_RECENT_LOGIN: Demi keamanan, verifikasi ulang identitas Anda sebelum menghapus akun secara permanen.'
      );
    }

    const uid = firebaseUser.uid;
    const collectionsToScrub = [
      'daily_activities',
      'care_routines',
      'care_logs',
      'emergency_contacts',
      'safe_zones',
      'location_records',
      'care_alerts',
      'cognitive_activities',
      'care_reports',
      'caregiver_relationships',
      'caregiver_permissions',
    ];

    try {
      for (const colName of collectionsToScrub) {
        const q = query(
          collection(db, colName),
          where('authorizedUids', 'array-contains', uid)
        );
        const snap = await getDocs(q);
        const ownedDocs = snap.docs.filter((d) => d.data().ownerId === uid);
        if (ownedDocs.length > 0) {
          for (let i = 0; i < ownedDocs.length; i += 400) {
            const batch = writeBatch(db);
            ownedDocs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
            await batch.commit();
          }
        }
      }

      // Hapus care_invites via inviteCode dari patient_profiles milik pengguna (tanpa list care_invites)
      const ptQuery = query(
        collection(db, 'patient_profiles'),
        where('authorizedUids', 'array-contains', uid)
      );
      const ptSnap = await getDocs(ptQuery);
      const ownedPatients = ptSnap.docs.filter((d) => d.data().ownerId === uid);
      for (const ptDoc of ownedPatients) {
        const inviteCode = ptDoc.data().inviteCode as string | undefined;
        if (inviteCode) {
          await deleteDoc(doc(db, 'care_invites', inviteCode)).catch(() => {
            // Abaikan jika kode undangan sudah dihapus sebelumnya
          });
        }
      }
      if (ownedPatients.length > 0) {
        for (let i = 0; i < ownedPatients.length; i += 400) {
          const batch = writeBatch(db);
          ownedPatients.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }

      await deleteDoc(doc(db, 'users', uid));
      await deleteUser(firebaseUser);
    } catch (err) {
      if (err instanceof Error && err.message.includes('requires-recent-login')) {
        throw new Error(
          'REQUIRES_RECENT_LOGIN: Demi keamanan, verifikasi ulang identitas Anda sebelum menghapus akun secara permanen.'
        );
      }
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  };

  const value: FitLifeContextValue = {
    authReady,
    firebaseUser,
    emailVerified,
    userAccount,
    loadingAccount,
    refreshAuthUser,
    sendResetPasswordEmail,
    reauthenticateWithGoogle,
    reauthenticateWithPassword,
    linkGoogleAccount,
    patientProfiles,
    activePatient,
    setActivePatientId,
    careMembers,
    carePermissions,
    myPermissionForActivePatient,
    activities,
    routines,
    careLogs,
    emergencyContacts,
    safeZones,
    locationRecords,
    careAlerts,
    cognitiveSessions,
    careReports,
    dataError,
    clearDataError: () => setDataError(null),
    completeAccountSetup,
    updateUserPreferences,
    updatePatientProfile,
    createNewPatientProfile,
    joinPatientByInviteCode,
    syncPatientAccessToRecords,
    revokeOrRestoreMemberAccess,
    regenerateInviteCode,
    updateMemberPermissions,
    logActivity,
    deleteActivity,
    addCareRoutine,
    toggleRoutineToday,
    deleteCareRoutine,
    addCareLog,
    addEmergencyContact,
    deleteEmergencyContact,
    saveSafeZone,
    recordLocationCheckIn,
    triggerSOSAlert,
    updateAlertStatus,
    recordCognitiveSession,
    saveCareReport,
    logout,
    deleteAccountAndAllData,
  };

  if (snapshotFatalError) {
    throw snapshotFatalError;
  }

  return <FitLifeContext.Provider value={value}>{children}</FitLifeContext.Provider>;
};

export function useFitLife(): FitLifeContextValue {
  const ctx = useContext(FitLifeContext);
  if (!ctx) {
    throw new Error('useFitLife must be used inside FitLifeProvider');
  }
  return ctx;
}
