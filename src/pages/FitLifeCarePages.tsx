import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Brain,
  CalendarClock,
  CheckCircle2,
  Copy,
  Crosshair,
  Droplets,
  FileText,
  MapPin,
  Navigation,
  PhoneCall,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  Wind,
} from 'lucide-react';
import { useFitLife } from '../context/FitLifeContext';
import { SafeZoneRadar } from '../components/SafeZoneRadar';
import { auth } from '../lib/firebase';
import {
  bearingDegrees,
  compassDirectionIndo,
  formatTimestamp,
  getTodayDateKey,
  haversineDistanceMeters,
  isValidEmergencyPhone,
  sanitizeTelHref,
} from '../lib/calculations';
import {
  alertStatusLabel,
  alertTypeLabel,
  appetiteLabel,
  computeCareAccess,
  exerciseTypeLabel,
  locationSourceLabel,
  mobilityLabel,
  moodLabel,
  roleLabel,
  routineCategoryLabel,
} from '../lib/careLabels';
import type {
  AppRoute,
  AppetiteType,
  MobilityLevel,
  MoodType,
  RoutineCategory,
  UserRole,
} from '../types/fitlife';

export const PatientProfilePage: React.FC = () => {
  const {
    firebaseUser,
    patientProfiles,
    activePatient,
    setActivePatientId,
    updatePatientProfile,
    createNewPatientProfile,
    joinPatientByInviteCode,
    syncPatientAccessToRecords,
    revokeOrRestoreMemberAccess,
    regenerateInviteCode,
    careMembers,
    carePermissions,
    updateMemberPermissions,
  } = useFitLife();

  const [fullName, setFullName] = useState(activePatient?.fullName || '');
  const [birthYear, setBirthYear] = useState(activePatient?.birthYear || 1955);
  const [mobilityLevel, setMobilityLevel] = useState<MobilityLevel>(
    activePatient?.mobilityLevel || 'independent'
  );
  const [dailyStepTarget, setDailyStepTarget] = useState(activePatient?.dailyStepTarget || 4000);
  const [conditionNotes, setConditionNotes] = useState(activePatient?.conditionNotes || '');
  const [doctorScheduleNote, setDoctorScheduleNote] = useState(
    activePatient?.doctorScheduleNote || ''
  );

  const [inviteInput, setInviteInput] = useState('');
  const [joinRole, setJoinRole] = useState<UserRole>('family');
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newBirthYear, setNewBirthYear] = useState(1952);
  const [newNotes, setNewNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFeedback(null);
    setError(null);
    if (activePatient) {
      setFullName(activePatient.fullName);
      setBirthYear(activePatient.birthYear);
      setMobilityLevel(activePatient.mobilityLevel);
      setDailyStepTarget(activePatient.dailyStepTarget);
      setConditionNotes(activePatient.conditionNotes);
      setDoctorScheduleNote(activePatient.doctorScheduleNote);
    }
  }, [activePatient]);

  const isOwner = Boolean(activePatient && firebaseUser && activePatient.ownerId === firebaseUser.uid);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      await updatePatientProfile({
        fullName,
        birthYear,
        mobilityLevel,
        dailyStepTarget,
        conditionNotes,
        doctorScheduleNote,
      });
      setFeedback('Profil pasien berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui profil pasien.');
    } finally {
      setSaving(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await joinPatientByInviteCode(inviteInput, joinRole);
      setInviteInput('');
      setFeedback('Berhasil terhubung ke profil pasien.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kode undangan tidak valid.');
    }
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!newName.trim()) return;
    try {
      await createNewPatientProfile({
        fullName: newName,
        birthYear: newBirthYear,
        conditionNotes: newNotes || 'Pendampingan harian FitLife Care.',
        mobilityLevel: 'assisted',
        dailyStepTarget: 3500,
        doctorScheduleNote: 'Ikuti instruksi obat & kontrol dokter.',
      });
      setNewName('');
      setNewNotes('');
      setShowNewForm(false);
      setFeedback('Profil pasien baru berhasil dibuat.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat profil pasien.');
    }
  };

  const ptMembers = useMemo(
    () => careMembers.filter((m) => !activePatient || m.patientId === activePatient.patientId),
    [careMembers, activePatient]
  );
  const ptPerms = useMemo(
    () => carePermissions.filter((p) => !activePatient || p.patientId === activePatient.patientId),
    [carePermissions, activePatient]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Profil Pasien & Hak Akses</h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola profil pasien demensia/lansia serta izin keluarga dan caregiver.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewForm((s) => !s)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          Tambah Profil Pasien
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/30 p-4 text-sm text-[#064E3B]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {patientProfiles.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Pilih Pasien:</span>
          {patientProfiles.map((pt) => (
            <button
              key={pt.patientId}
              type="button"
              onClick={() => void setActivePatientId(pt.patientId)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold min-h-[44px] ${
                pt.patientId === activePatient?.patientId
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-white border border-slate-200 text-[#334155]'
              }`}
            >
              {pt.fullName}
            </button>
          ))}
        </div>
      )}

      {showNewForm && (
        <form
          onSubmit={(e) => void handleCreatePatient(e)}
          className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-[#064E3B]">Buat Profil Pasien Baru</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama Lengkap Pasien"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[44px]"
            />
            <input
              type="number"
              min={1910}
              max={2025}
              value={newBirthYear}
              onChange={(e) => setNewBirthYear(Number(e.target.value))}
              placeholder="Tahun Lahir"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[44px]"
            />
          </div>
          <input
            type="text"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            placeholder="Catatan kondisi atau alergi (opsional)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[44px]"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white min-h-[44px]"
          >
            Simpan Pasien Baru
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={(e) => void handleSave(e)}
          className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-[#064E3B]">Data Profil Pasien</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Nama Pasien</label>
              <input
                type="text"
                disabled={!isOwner}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Tahun Lahir</label>
              <input
                type="number"
                disabled={!isOwner}
                value={birthYear}
                onChange={(e) => setBirthYear(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num disabled:bg-slate-50 min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Tingkat Mobilitas</label>
              <select
                disabled={!isOwner}
                value={mobilityLevel}
                onChange={(e) => setMobilityLevel(e.target.value as MobilityLevel)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50 min-h-[44px]"
              >
                <option value="independent">Mandiri</option>
                <option value="assisted">Membutuhkan Pendampingan</option>
                <option value="wheelchair">Pengguna Kursi Roda</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Target Langkah Harian</label>
              <input
                type="number"
                disabled={!isOwner}
                value={dailyStepTarget}
                onChange={(e) => setDailyStepTarget(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num disabled:bg-slate-50 min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Catatan Kondisi & Preferensi
            </label>
            <textarea
              rows={2}
              disabled={!isOwner}
              value={conditionNotes}
              onChange={(e) => setConditionNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-3 text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Instruksi Jadwal Obat dari Dokter (Referensi Pengingat)
            </label>
            <textarea
              rows={2}
              disabled={!isOwner}
              value={doctorScheduleNote}
              onChange={(e) => setDoctorScheduleNote(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-3 text-sm disabled:bg-slate-50"
            />
          </div>

          {isOwner ? (
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#053f30] min-h-[44px] disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
            </button>
          ) : (
            <p className="text-xs text-slate-500">
              Anda masuk sebagai anggota terhubung. Hanya pemilik utama profil yang dapat mengubah informasi inti pasien.
            </p>
          )}
        </form>

        <div className="space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
            <h2 className="text-base font-bold text-[#064E3B]">Kode Undangan Keluarga & Caregiver</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Bagikan kode ini kepada anggota keluarga atau caregiver resmi agar mereka dapat mengakses profil pasien ini.
            </p>
            <div className="flex items-center justify-between rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3">
              <span className="text-lg font-bold tracking-wider font-mono text-[#064E3B]">
                {activePatient?.inviteCode || '-'}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (activePatient?.inviteCode) {
                    void navigator.clipboard.writeText(activePatient.inviteCode);
                    setFeedback('Kode undangan disalin ke papan klip.');
                  }
                }}
                className="p-2.5 text-slate-600 hover:text-[#064E3B] min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Salin kode undangan"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            {isOwner && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setFeedback(null);
                    void regenerateInviteCode()
                      .then((code) =>
                        setFeedback(`Kode undangan baru dibuat: ${code}. Kode lama dinonaktifkan.`)
                      )
                      .catch((err) =>
                        setError(err instanceof Error ? err.message : 'Gagal memperbarui kode undangan.')
                      );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[44px]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Buat Kode Baru
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setFeedback(null);
                    void syncPatientAccessToRecords()
                      .then((count) =>
                        setFeedback(
                          count > 0
                            ? `Berhasil menyinkronkan akses anggota pada ${count} dokumen Firestore.`
                            : 'Seluruh data pasien sudah sinkron dengan daftar anggota aktif.'
                        )
                      )
                      .catch((err) =>
                        setError(err instanceof Error ? err.message : 'Gagal menyinkronkan data.')
                      );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50 min-h-[44px]"
                >
                  Sinkronkan Data Anggota
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => void handleJoin(e)}
            className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3"
          >
            <div className="flex items-center gap-2 text-[#064E3B]">
              <UserPlus className="w-4 h-4" />
              <h2 className="text-base font-bold">Gabung ke Pasien Lain</h2>
            </div>
            <input
              type="text"
              required
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
              placeholder="Masukkan Kode (mis. FL-XXXXXX)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase min-h-[44px]"
            />
            <select
              value={joinRole}
              onChange={(e) => setJoinRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white min-h-[44px]"
            >
              <option value="family">Sebagai Keluarga</option>
              <option value="caregiver">Sebagai Caregiver</option>
            </select>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#10B981] py-2.5 text-sm font-bold text-[#064E3B] hover:bg-[#D1FAE5] min-h-[44px]"
            >
              Hubungkan Profil
            </button>
          </form>
        </div>
      </div>

      {/* Caregiver Permissions */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#064E3B]">
          <Users className="w-5 h-5" />
          <h2 className="text-lg font-bold">Anggota Terhubung & Kontrol Izin</h2>
        </div>
        {ptMembers.length === 0 ? (
          <p className="text-sm text-slate-500">
            Belum ada anggota keluarga atau caregiver lain yang terhubung ke pasien ini.
          </p>
        ) : (
          <div className="space-y-4">
            {ptMembers.map((m) => {
              const perm = ptPerms.find((p) => p.memberUid === m.memberUid);
              return (
                <div key={m.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#064E3B]">{m.memberName}</p>
                      <p className="text-xs text-slate-500">
                        Peran: {roleLabel(m.memberRole)} · Status:{' '}
                        <span
                          className={`font-semibold ${
                            m.status === 'active' ? 'text-[#064E3B]' : 'text-red-700'
                          }`}
                        >
                          {m.status === 'active' ? 'Aktif' : 'Dicabut'}
                        </span>
                      </p>
                    </div>
                    {isOwner && m.memberUid !== activePatient?.ownerId && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = m.status === 'active' ? 'revoked' : 'active';
                          setError(null);
                          setFeedback(null);
                          void revokeOrRestoreMemberAccess(m, next)
                            .then(() =>
                              setFeedback(
                                next === 'revoked'
                                  ? `Akses ${m.memberName} telah dicabut di Firestore.`
                                  : `Akses ${m.memberName} telah diaktifkan kembali.`
                              )
                            )
                            .catch((err) =>
                              setError(
                                err instanceof Error ? err.message : 'Gagal memperbarui status anggota.'
                              )
                            );
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold min-h-[44px] ${
                          m.status === 'active'
                            ? 'border border-red-200 text-red-700 hover:bg-red-50'
                            : 'bg-[#D1FAE5] text-[#064E3B] hover:bg-[#10B981]/30'
                        }`}
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        {m.status === 'active' ? 'Cabut Akses' : 'Aktifkan Kembali'}
                      </button>
                    )}
                  </div>
                  {perm && isOwner && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      {(
                        [
                          ['canViewActivity', 'Lihat Aktivitas'],
                          ['canEditRoutine', 'Kelola Jadwal'],
                          ['canWriteCareLog', 'Tulis Care Journal'],
                          ['canViewLocation', 'Lihat Lokasi GPS'],
                          ['canManageSafeZone', 'Kelola Safe Zone'],
                          ['canTriggerSOS', 'Akses SOS'],
                          ['canViewReports', 'Lihat Laporan'],
                          ['canUseAI', 'Gunakan AI'],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="flex items-center gap-2 cursor-pointer py-1">
                          <input
                            type="checkbox"
                            checked={perm[key]}
                            onChange={(e) => {
                              setError(null);
                              void updateMemberPermissions(perm.id, { [key]: e.target.checked }).catch(
                                (err) =>
                                  setError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Gagal memperbarui izin anggota.'
                                  )
                              );
                            }}
                            className="h-4 w-4 rounded accent-[#064E3B]"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const CaregiverDashboardPage: React.FC<{ onNavigate: (r: AppRoute) => void }> = ({
  onNavigate,
}) => {
  const {
    userAccount,
    activePatient,
    myPermissionForActivePatient,
    routines,
    careLogs,
    careAlerts,
    locationRecords,
    cognitiveSessions,
    safeZones,
    toggleRoutineToday,
  } = useFitLife();
  const todayKey = getTodayDateKey();
  const [toggleError, setToggleError] = useState<string | null>(null);

  const access = computeCareAccess(activePatient, userAccount?.uid, myPermissionForActivePatient);

  const ptRoutines = useMemo(
    () =>
      routines
        .filter((r) => !activePatient || r.patientId === activePatient.patientId)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    [routines, activePatient]
  );

  const ptLogs = useMemo(
    () => careLogs.filter((l) => !activePatient || l.patientId === activePatient.patientId),
    [careLogs, activePatient]
  );

  const ptAlerts = useMemo(
    () =>
      careAlerts.filter(
        (a) => (!activePatient || a.patientId === activePatient.patientId) && a.status === 'active'
      ),
    [careAlerts, activePatient]
  );

  const ptLocations = useMemo(
    () => locationRecords.filter((l) => !activePatient || l.patientId === activePatient.patientId),
    [locationRecords, activePatient]
  );

  const ptCognitive = useMemo(
    () =>
      cognitiveSessions.filter((s) => !activePatient || s.patientId === activePatient.patientId),
    [cognitiveSessions, activePatient]
  );

  const ptSafeZone = useMemo(
    () =>
      safeZones.find((z) => (!activePatient || z.patientId === activePatient.patientId) && z.active) ||
      null,
    [safeZones, activePatient]
  );

  const doneRoutines = ptRoutines.filter(
    (r) => r.completedToday && r.lastCompletedDate === todayKey
  ).length;
  const adherencePct = ptRoutines.length > 0 ? Math.round((doneRoutines / ptRoutines.length) * 100) : 0;
  const todayHydrationMl = ptLogs
    .filter((l) => l.dateKey === todayKey)
    .reduce((acc, l) => acc + l.hydrationMl, 0);
  const latestLocation = ptLocations[0] || null;
  const patientAge = activePatient?.birthYear
    ? new Date().getFullYear() - activePatient.birthYear
    : null;

  const roleHeaderSubtitle =
    userAccount?.role === 'family'
      ? 'Family Dashboard · Pemantauan Keluarga'
      : userAccount?.role === 'caregiver'
        ? 'Caregiver Dashboard · Operasional Pendampingan'
        : 'FitLife Care · Ringkasan Pendampingan';

  const handleToggleRoutine = async (routine: (typeof ptRoutines)[number]) => {
    setToggleError(null);
    try {
      await toggleRoutineToday(routine);
    } catch (err) {
      setToggleError(err instanceof Error ? err.message : 'Gagal memperbarui status jadwal.');
    }
  };

  return (
    <div className="space-y-6">
      {ptAlerts.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-red-900">
                {ptAlerts.length} Peringatan Darurat / Safe Zone Aktif
              </p>
              <p className="text-xs text-red-700 mt-0.5">{ptAlerts[0].title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('emergency')}
            className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 min-h-[44px]"
          >
            Buka Pusat Darurat
          </button>
        </div>
      )}

      {toggleError && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-800">
          {toggleError}
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
        <div className="lg:col-span-2 space-y-2.5">
          <p className="text-xs font-semibold text-[#064E3B]">{roleHeaderSubtitle}</p>
          <h1 className="text-2xl font-bold text-[#064E3B]">
            Pendampingan {activePatient?.fullName || 'Pasien'}
          </h1>
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
            {patientAge !== null && (
              <>
                <span className="font-mono-num">Usia ±{patientAge} tahun</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>
              Mobilitas:{' '}
              <strong className="text-[#334155]">
                {activePatient ? mobilityLabel(activePatient.mobilityLevel) : '-'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Safe Zone:{' '}
              <strong className="text-[#064E3B]">
                {ptSafeZone ? `${ptSafeZone.label} (${ptSafeZone.radiusMeters} m)` : 'Belum diatur'}
              </strong>
            </span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            {activePatient?.conditionNotes ||
              'Pantau rutinitas harian, catatan jurnal perawatan, aktivitas kognitif, dan kesiapan darurat.'}
          </p>
          {activePatient?.doctorScheduleNote && (
            <p className="rounded-lg bg-[#F8FAFC] border border-slate-200 px-3 py-2 text-xs text-[#334155]">
              <strong className="text-[#064E3B]">Instruksi Dokter:</strong>{' '}
              {activePatient.doctorScheduleNote}
            </p>
          )}
          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('daily-routine')}
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white min-h-[44px]"
            >
              Jadwal Harian
            </button>
            <button
              type="button"
              onClick={() => onNavigate('care-journal')}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#064E3B] min-h-[44px]"
            >
              Tulis Care Journal
            </button>
            <button
              type="button"
              onClick={() => onNavigate('emergency')}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white min-h-[44px]"
            >
              Pusat Darurat & SOS
            </button>
          </div>
        </div>
        <div className="rounded-xl overflow-hidden border border-slate-200 h-44 bg-slate-100">
          <img
            src="/src/assets/images/care_companion_portrait_1796232089876.jpg"
            alt="Pendampingan keluarga dan caregiver"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Kepatuhan Jadwal</p>
          <p className="mt-1 text-2xl font-bold text-[#064E3B] font-mono-num">
            {doneRoutines}/{ptRoutines.length}{' '}
            <span className="text-xs font-normal text-slate-500">({adherencePct}%)</span>
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Asupan Minum Hari Ini</p>
          <p className="mt-1 text-2xl font-bold text-[#064E3B] font-mono-num">
            {todayHydrationMl.toLocaleString('id-ID')}{' '}
            <span className="text-xs font-normal text-slate-500">ml</span>
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Check-In Lokasi Terakhir</p>
          <p className="mt-1 text-sm font-bold text-[#064E3B]">
            {!access.canViewLocation
              ? 'Izin Lokasi Terbatas'
              : latestLocation
                ? latestLocation.insideSafeZone
                  ? 'Di Dalam Safe Zone'
                  : 'Di Luar Safe Zone'
                : 'Belum ada check-in'}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Sesi Kognitif Selesai</p>
          <p className="mt-1 text-2xl font-bold text-[#064E3B] font-mono-num">
            {ptCognitive.length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Routine Checklist */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#064E3B]">
              Checklist Makan, Minum & Obat Hari Ini
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('daily-routine')}
              className="text-xs font-semibold text-[#064E3B] hover:underline min-h-[36px]"
            >
              Kelola Jadwal
            </button>
          </div>
          {ptRoutines.length === 0 ? (
            <p className="text-sm text-slate-500">
              Belum ada jadwal perawatan harian untuk pasien ini.
            </p>
          ) : (
            <div className="space-y-2.5">
              {ptRoutines.slice(0, 5).map((r) => {
                const done = r.completedToday && r.lastCompletedDate === todayKey;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => void handleToggleRoutine(r)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left min-h-[52px] ${
                      done ? 'border-[#10B981]/50 bg-[#D1FAE5]/25' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <CheckCircle2
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          done ? 'text-[#10B981]' : 'text-slate-300'
                        }`}
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            done ? 'line-through text-slate-400' : 'text-[#064E3B]'
                          }`}
                        >
                          <span className="font-mono-num mr-2">{r.scheduledTime}</span>
                          {r.title}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {routineCategoryLabel(r.category)}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#064E3B] shrink-0">
                      {done ? 'Selesai' : 'Tandai'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Care Logs */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#064E3B]">Catatan Care Journal Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('care-journal')}
              className="text-xs font-semibold text-[#064E3B] hover:underline min-h-[36px]"
            >
              Semua Catatan
            </button>
          </div>
          {ptLogs.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada catatan perawatan untuk pasien ini.</p>
          ) : (
            <div className="space-y-3">
              {ptLogs.slice(0, 3).map((log) => (
                <div key={log.id} className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#064E3B]">{log.authorName}</span>
                    <span className="font-mono-num">
                      {log.dateKey} · Suasana: {moodLabel(log.mood)} · {log.hydrationMl} ml
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-[#334155] leading-relaxed">{log.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
        <h2 className="text-base font-bold text-[#064E3B]">Akses Cepat Modul FitLife Care</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { label: 'Latihan Kognitif', route: 'cognitive' as AppRoute, icon: Brain },
            { label: 'Pelacakan GPS', route: 'gps-tracking' as AppRoute, icon: MapPin },
            { label: 'Pengaturan Safe Zone', route: 'safe-zone' as AppRoute, icon: ShieldCheck },
            { label: 'Profil & Izin Pasien', route: 'patient-profile' as AppRoute, icon: Users },
            { label: 'Laporan Perawatan', route: 'report' as AppRoute, icon: FileText },
            { label: 'Tanya AI Assistant', route: 'assistant' as AppRoute, icon: Bot },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-4 text-left text-sm font-semibold text-[#064E3B] hover:bg-[#D1FAE5]/30 min-h-[56px]"
              >
                <Icon className="w-4 h-4 shrink-0 text-[#10B981]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const DailyRoutinePage: React.FC = () => {
  const {
    userAccount,
    activePatient,
    myPermissionForActivePatient,
    routines,
    addCareRoutine,
    toggleRoutineToday,
    deleteCareRoutine,
  } = useFitLife();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RoutineCategory>('meal');
  const [scheduledTime, setScheduledTime] = useState('08:00');
  const [instruction, setInstruction] = useState('');
  const [filterCat, setFilterCat] = useState<RoutineCategory | 'all'>('all');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const access = computeCareAccess(activePatient, userAccount?.uid, myPermissionForActivePatient);
  const todayKey = getTodayDateKey();

  const patientList = useMemo(
    () =>
      routines
        .filter((r) => !activePatient || r.patientId === activePatient.patientId)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    [routines, activePatient]
  );

  const filteredList = useMemo(
    () =>
      filterCat === 'all' ? patientList : patientList.filter((r) => r.category === filterCat),
    [patientList, filterCat]
  );

  const doneCount = patientList.filter(
    (r) => r.completedToday && r.lastCompletedDate === todayKey
  ).length;
  const adherencePct =
    patientList.length > 0 ? Math.round((doneCount / patientList.length) * 100) : 0;

  const grouped = useMemo(() => {
    const pagi = filteredList.filter((r) => r.scheduledTime < '12:00');
    const siang = filteredList.filter((r) => r.scheduledTime >= '12:00' && r.scheduledTime < '17:00');
    const malam = filteredList.filter((r) => r.scheduledTime >= '17:00');
    return [
      { label: 'Pagi (Sebelum 12:00)', items: pagi },
      { label: 'Siang & Sore (12:00 – 16:59)', items: siang },
      { label: 'Malam (17:00 ke atas)', items: malam },
    ];
  }, [filteredList]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !access.canEditRoutine) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      await addCareRoutine({ title, category, scheduledTime, instruction });
      setTitle('');
      setInstruction('');
      setFeedback('Jadwal perawatan baru berhasil ditambahkan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal harian.');
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (preset: {
    title: string;
    category: RoutineCategory;
    time: string;
    instruction: string;
  }) => {
    setTitle(preset.title);
    setCategory(preset.category);
    setScheduledTime(preset.time);
    setInstruction(preset.instruction);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Jadwal Harian & Pengingat Perawatan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Atur pengingat makan, minum, dan obat sesuai instruksi dokter yang telah ditetapkan.
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 px-4 py-2.5 text-right">
          <p className="text-[11px] text-slate-500">Kepatuhan Hari Ini</p>
          <p className="text-base font-bold text-[#064E3B] font-mono-num">
            {doneCount}/{patientList.length} ({adherencePct}%)
          </p>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/30 p-4 text-sm text-[#064E3B]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {!access.canEditRoutine && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
          Akun Anda tidak memiliki izin menambah atau mengubah jadwal untuk pasien ini. Anda tetap dapat menandai jadwal yang sudah selesai hari ini.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-[#064E3B]">
            <CalendarClock className="w-5 h-5" />
            <h2 className="text-base font-bold">Tambah Jadwal Baru</h2>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-500">Templat Cepat:</p>
            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  title: 'Sarapan Pagi',
                  category: 'meal' as RoutineCategory,
                  time: '07:30',
                  instruction: 'Makan porsi hangat dan tenang',
                },
                {
                  title: 'Minum Air 250 ml',
                  category: 'hydration' as RoutineCategory,
                  time: '10:00',
                  instruction: 'Segelas air putih',
                },
                {
                  title: 'Obat Pagi Dokter',
                  category: 'medication' as RoutineCategory,
                  time: '08:00',
                  instruction: 'Sesuai instruksi dokter',
                },
                {
                  title: 'Jalan Santai Sore',
                  category: 'movement' as RoutineCategory,
                  time: '16:30',
                  instruction: '15 menit didampingi keluarga',
                },
                {
                  title: 'Kartu Memori Pagi',
                  category: 'cognitive' as RoutineCategory,
                  time: '09:30',
                  instruction: 'Latihan kognitif 10 menit tanpa tekanan',
                },
              ].map((p) => (
                <button
                  key={p.title}
                  type="button"
                  disabled={!access.canEditRoutine}
                  onClick={() => applyPreset(p)}
                  className="rounded-md bg-slate-100 hover:bg-[#D1FAE5] px-2.5 py-1.5 text-[11px] font-semibold text-[#064E3B] disabled:opacity-50 min-h-[34px]"
                >
                  {p.title}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Kategori</label>
            <select
              disabled={!access.canEditRoutine}
              value={category}
              onChange={(e) => setCategory(e.target.value as RoutineCategory)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white min-h-[44px] disabled:bg-slate-50"
            >
              <option value="meal">Pengingat Makan</option>
              <option value="hydration">Pengingat Minum Air</option>
              <option value="medication">Obat Sesuai Instruksi Dokter</option>
              <option value="movement">Jalan / Aktivitas Ringan</option>
              <option value="cognitive">Latihan Memori / Kognitif</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Jam</label>
              <input
                type="time"
                required
                disabled={!access.canEditRoutine}
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[44px] disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Judul</label>
              <input
                type="text"
                required
                disabled={!access.canEditRoutine}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Mis. Sarapan Pagi"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[44px] disabled:bg-slate-50"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Instruksi Singkat</label>
            <input
              type="text"
              disabled={!access.canEditRoutine}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Contoh: Minum segelas air hangat"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[44px] disabled:bg-slate-50"
            />
          </div>
          {category === 'medication' && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
              Pengingat ini mengikuti resep dokter Anda. Jangan mengubah dosis tanpa persetujuan dokter.
            </p>
          )}
          <button
            type="submit"
            disabled={saving || !access.canEditRoutine}
            className="w-full rounded-xl bg-[#064E3B] py-3 text-sm font-semibold text-white hover:bg-[#053f30] min-h-[44px] disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Tambahkan ke Jadwal'}
          </button>
        </form>

        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#064E3B]">Daftar Jadwal Hari Ini</h2>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'meal', label: 'Makan' },
                  { id: 'hydration', label: 'Minum' },
                  { id: 'medication', label: 'Obat' },
                  { id: 'movement', label: 'Aktivitas' },
                  { id: 'cognitive', label: 'Kognitif' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterCat(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold min-h-[36px] ${
                    filterCat === tab.id
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-slate-100 text-[#334155] hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredList.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              {patientList.length === 0
                ? 'Belum ada jadwal harian. Gunakan templat cepat atau formulir di sebelah kiri.'
                : 'Tidak ada jadwal pada kategori yang dipilih.'}
            </div>
          ) : (
            <div className="space-y-5">
              {grouped
                .filter((g) => g.items.length > 0)
                .map((group) => (
                  <div key={group.label} className="space-y-2.5">
                    <p className="text-xs font-bold text-slate-500">{group.label}</p>
                    {group.items.map((r) => {
                      const done = r.completedToday && r.lastCompletedDate === todayKey;
                      const canDelete = r.ownerId === userAccount?.uid || access.isOwner;
                      return (
                        <div
                          key={r.id}
                          className={`flex items-center justify-between gap-4 rounded-xl border p-4 ${
                            done ? 'border-[#10B981]/50 bg-[#D1FAE5]/25' : 'border-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              void toggleRoutineToday(r).catch((err) =>
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Gagal memperbarui status jadwal.'
                                )
                              );
                            }}
                            className="flex items-start gap-3 text-left flex-1 min-h-[44px]"
                          >
                            <CheckCircle2
                              className={`w-6 h-6 shrink-0 mt-0.5 ${
                                done ? 'text-[#10B981]' : 'text-slate-300'
                              }`}
                            />
                            <div>
                              <p
                                className={`text-sm font-bold ${
                                  done ? 'line-through text-slate-400' : 'text-[#064E3B]'
                                }`}
                              >
                                <span className="font-mono-num mr-2">{r.scheduledTime}</span>
                                {r.title}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {routineCategoryLabel(r.category)}{' '}
                                {r.instruction ? `· ${r.instruction}` : ''}
                              </p>
                            </div>
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setError(null);
                                void deleteCareRoutine(r.id).catch((err) =>
                                  setError(
                                    err instanceof Error ? err.message : 'Gagal menghapus jadwal.'
                                  )
                                );
                              }}
                              aria-label="Hapus jadwal"
                              className="p-2.5 text-slate-400 hover:text-red-600 min-h-[44px] min-w-[44px] flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const CareJournalPage: React.FC = () => {
  const { userAccount, activePatient, myPermissionForActivePatient, careLogs, addCareLog } =
    useFitLife();
  const [mood, setMood] = useState<MoodType>('calm');
  const [appetite, setAppetite] = useState<AppetiteType>('good');
  const [hydrationMl, setHydrationMl] = useState(1200);
  const [summary, setSummary] = useState('');
  const [moodFilter, setMoodFilter] = useState<MoodType | 'all'>('all');
  const [saving, setSaving] = useState(false);
  const [structuring, setStructuring] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const access = computeCareAccess(activePatient, userAccount?.uid, myPermissionForActivePatient);
  const todayKey = getTodayDateKey();

  const ptLogs = useMemo(
    () => careLogs.filter((l) => !activePatient || l.patientId === activePatient.patientId),
    [careLogs, activePatient]
  );

  const filteredLogs = useMemo(
    () => (moodFilter === 'all' ? ptLogs : ptLogs.filter((l) => l.mood === moodFilter)),
    [ptLogs, moodFilter]
  );

  const todayHydrationMl = useMemo(
    () =>
      ptLogs.filter((l) => l.dateKey === todayKey).reduce((acc, l) => acc + l.hydrationMl, 0),
    [ptLogs, todayKey]
  );

  const handleStructureWithAI = async () => {
    if (!summary.trim()) return;
    setError(null);
    setFeedback(null);
    if (!userAccount?.aiConsentGranted) {
      setError(
        'Aktifkan persetujuan AI di halaman Privasi & Persetujuan untuk merapikan catatan dengan AI.'
      );
      return;
    }
    if (!access.canUseAI) {
      setError('Akun Anda belum memiliki izin Penggunaan AI untuk pasien aktif ini.');
      return;
    }
    setStructuring(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error('Sesi autentikasi tidak valid.');
      const resp = await fetch('/api/ai/structure-care-note', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          consentGranted: true,
          rawNote: summary,
          mood,
          appetite,
        }),
      });
      const data = (await resp.json()) as { structuredNote?: string; error?: string };
      if (!resp.ok || !data.structuredNote) throw new Error(data.error || 'Gagal menyusun catatan.');
      setSummary(data.structuredNote);
      setFeedback('Catatan berhasil dirapikan. Periksa kembali sebelum menyimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi AI.');
    } finally {
      setStructuring(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim() || !access.canWriteCareLog) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      await addCareLog({
        mood,
        appetite,
        hydrationMl,
        summary,
        dateKey: getTodayDateKey(),
      });
      setSummary('');
      setFeedback('Catatan Care Journal berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan catatan Care Journal.');
    } finally {
      setSaving(false);
    }
  };

  const moodOptions: Array<{ id: MoodType; label: string }> = [
    { id: 'calm', label: 'Tenang' },
    { id: 'happy', label: 'Ceria' },
    { id: 'tired', label: 'Lelah' },
    { id: 'restless', label: 'Gelisah' },
    { id: 'confused', label: 'Bingung' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Care Journal</h1>
          <p className="mt-1 text-sm text-slate-600">
            Catat kondisi suasana hati, nafsu makan, asupan cairan, dan observasi harian untuk koordinasi keluarga.
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 px-4 py-2.5 flex items-center gap-2.5">
          <Droplets className="w-4 h-4 text-[#10B981]" />
          <div>
            <p className="text-[11px] text-slate-500">Total Minum Hari Ini</p>
            <p className="text-sm font-bold text-[#064E3B] font-mono-num">
              {todayHydrationMl.toLocaleString('id-ID')} ml
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/30 p-4 text-xs text-[#064E3B]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-800">
          {error}
        </div>
      )}
      {!access.canWriteCareLog && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
          Akun Anda hanya memiliki akses baca pada Care Journal pasien ini. Hubungi pemilik profil untuk mengaktifkan izin tulis.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-[#064E3B]">
            <BookOpen className="w-5 h-5" />
            <h2 className="text-base font-bold">Catatan Baru</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1.5">Suasana Hati</label>
            <div className="flex flex-wrap gap-1.5">
              {moodOptions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={!access.canWriteCareLog}
                  onClick={() => setMood(m.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold min-h-[38px] disabled:opacity-50 ${
                    mood === m.id
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-slate-100 text-[#334155] hover:bg-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Nafsu Makan</label>
              <select
                disabled={!access.canWriteCareLog}
                value={appetite}
                onChange={(e) => setAppetite(e.target.value as AppetiteType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white min-h-[44px] disabled:bg-slate-50"
              >
                <option value="good">Baik</option>
                <option value="moderate">Sedang</option>
                <option value="low">Menurun</option>
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[#334155]">Minum (ml)</label>
                <button
                  type="button"
                  disabled={!access.canWriteCareLog}
                  onClick={() => setHydrationMl((h) => Math.min(10000, h + 250))}
                  className="text-[11px] font-bold text-[#064E3B] hover:underline disabled:opacity-50"
                >
                  +250 ml
                </button>
              </div>
              <input
                type="number"
                min={0}
                max={10000}
                disabled={!access.canWriteCareLog}
                value={hydrationMl}
                onChange={(e) => setHydrationMl(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[44px] disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Ringkasan Observasi
            </label>
            <textarea
              rows={4}
              required
              disabled={!access.canWriteCareLog}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Tuliskan observasi harian secara singkat dan tenang..."
              className="w-full rounded-lg border border-slate-300 p-3 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={structuring || !summary.trim() || !access.canWriteCareLog || !access.canUseAI}
              onClick={() => void handleStructureWithAI()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#064E3B]/30 bg-[#D1FAE5]/40 py-2.5 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5] disabled:opacity-50 min-h-[44px]"
            >
              <Sparkles className="w-4 h-4" />
              {structuring ? 'Merapikan Catatan...' : 'Rapikan Catatan dengan AI'}
            </button>
            <button
              type="submit"
              disabled={saving || !access.canWriteCareLog}
              className="rounded-xl bg-[#064E3B] py-3 text-sm font-semibold text-white hover:bg-[#053f30] min-h-[44px] disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan ke Care Journal'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#064E3B]">Riwayat Catatan Perawatan</h2>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMoodFilter('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold min-h-[36px] ${
                  moodFilter === 'all'
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-slate-100 text-[#334155]'
                }`}
              >
                Semua
              </button>
              {moodOptions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMoodFilter(m.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold min-h-[36px] ${
                    moodFilter === m.id
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-slate-100 text-[#334155]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              {ptLogs.length === 0
                ? 'Belum ada catatan pada Care Journal untuk pasien ini.'
                : 'Tidak ada catatan dengan filter suasana hati tersebut.'}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredLogs.map((log) => (
                <div key={log.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      <strong className="text-[#064E3B]">{log.authorName}</strong> ·{' '}
                      <span className="font-mono-num">{log.dateKey}</span>
                    </span>
                    <span className="font-mono-num">
                      Suasana: {moodLabel(log.mood)} · Makan: {appetiteLabel(log.appetite)} · Minum:{' '}
                      {log.hydrationMl} ml
                    </span>
                  </div>
                  <p className="text-sm text-[#334155] leading-relaxed">{log.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const CognitiveActivitiesPage: React.FC = () => {
  const { activePatient, cognitiveSessions, recordCognitiveSession } = useFitLife();
  const [activeGame, setActiveGame] = useState<'memory' | 'orientation' | 'word_recall' | 'breathing'>(
    'memory'
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  const ptCognitive = useMemo(
    () =>
      cognitiveSessions.filter((s) => !activePatient || s.patientId === activePatient.patientId),
    [cognitiveSessions, activePatient]
  );

  // Memory Match Game
  const basePairs = ['Matahari', 'Daun', 'Air', 'Bunga', 'Teh', 'Rumah'];
  const [cards, setCards] = useState<
    Array<{ id: number; word: string; flipped: boolean; matched: boolean }>
  >(() =>
    [...basePairs, ...basePairs]
      .sort(() => Math.random() - 0.5)
      .map((word, idx) => ({ id: idx, word, flipped: false, matched: false }))
  );
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [gameSaved, setGameSaved] = useState(false);

  // Orientation Check
  const now = new Date();
  const todayDay = now.toLocaleDateString('id-ID', { weekday: 'long' });
  const currentMonth = now.toLocaleDateString('id-ID', { month: 'long' });
  const [pickedDay, setPickedDay] = useState('');
  const [pickedMonth, setPickedMonth] = useState('');
  const [orientationSaved, setOrientationSaved] = useState<string | null>(null);

  // Word Recall Exercise
  const recallTargets = ['Payung', 'Kacamata', 'Gelas'];
  const recallPool = ['Payung', 'Sepatu', 'Kacamata', 'Kunci', 'Gelas', 'Topi'];
  const [recallPhase, setRecallPhase] = useState<'memorize' | 'pick' | 'done'>('memorize');
  const [pickedWords, setPickedWords] = useState<string[]>([]);
  const [recallScore, setRecallScore] = useState<number | null>(null);

  // Calm Breathing 60s
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathRemaining, setBreathRemaining] = useState(60);

  useEffect(() => {
    if (!breathRunning) return;
    if (breathRemaining <= 0) {
      setBreathRunning(false);
      setSaveError(null);
      void recordCognitiveSession({
        exerciseType: 'calm_breathing',
        scorePercent: 100,
        durationSeconds: 60,
        notes: 'Sesi pernapasan tenang 60 detik selesai.',
      }).catch((err) =>
        setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan sesi pernapasan.')
      );
      return;
    }
    const id = window.setInterval(() => setBreathRemaining((s) => s - 1), 1000);
    return () => window.clearInterval(id);
  }, [breathRunning, breathRemaining, recordCognitiveSession]);

  const resetMemory = () => {
    setCards(
      [...basePairs, ...basePairs]
        .sort(() => Math.random() - 0.5)
        .map((word, idx) => ({ id: idx, word, flipped: false, matched: false }))
    );
    setSelectedIds([]);
    setMoves(0);
    setStartedAt(Date.now());
    setGameSaved(false);
    setSaveError(null);
  };

  const handleCardClick = (id: number) => {
    if (selectedIds.length === 2) return;
    const card = cards.find((c) => c.id === id);
    if (!card || card.flipped || card.matched) return;

    const updated = cards.map((c) => (c.id === id ? { ...c, flipped: true } : c));
    setCards(updated);
    const nextSelected = [...selectedIds, id];
    setSelectedIds(nextSelected);

    if (nextSelected.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [firstId, secondId] = nextSelected;
      const first = updated.find((c) => c.id === firstId);
      const second = updated.find((c) => c.id === secondId);
      if (first && second && first.word === second.word) {
        const matchedCards = updated.map((c) =>
          c.id === firstId || c.id === secondId ? { ...c, matched: true } : c
        );
        setCards(matchedCards);
        setSelectedIds([]);
        if (matchedCards.every((c) => c.matched) && !gameSaved) {
          setGameSaved(true);
          setSaveError(null);
          const durationSeconds = Math.max(5, Math.round((Date.now() - startedAt) / 1000));
          const scorePercent = Math.max(60, Math.min(100, Math.round((6 / nextMoves) * 100)));
          void recordCognitiveSession({
            exerciseType: 'memory_match',
            scorePercent,
            durationSeconds,
            notes: `Selesai mencocokkan 6 pasang kartu dalam ${nextMoves} langkah.`,
          }).catch((err) =>
            setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil kartu memori.')
          );
        }
      } else {
        window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c) =>
              c.id === firstId || c.id === secondId ? { ...c, flipped: false } : c
            )
          );
          setSelectedIds([]);
        }, 700);
      }
    }
  };

  const submitOrientation = async () => {
    setSaveError(null);
    setOrientationSaved(null);
    const dayMatch = pickedDay.trim().toLowerCase() === todayDay.trim().toLowerCase();
    const monthMatch = pickedMonth.trim().toLowerCase() === currentMonth.trim().toLowerCase();
    const score = (dayMatch ? 50 : 0) + (monthMatch ? 50 : 0);
    try {
      await recordCognitiveSession({
        exerciseType: 'daily_orientation',
        scorePercent: score,
        durationSeconds: 30,
        notes: `Orientasi hari (${pickedDay || '-'}) dan bulan (${pickedMonth || '-'}).`,
      });
      setOrientationSaved(
        `Bagus sekali! Hari ini adalah hari ${todayDay}, bulan ${currentMonth}. Sesi tersimpan.`
      );
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan latihan orientasi.');
    }
  };

  const submitWordRecall = async () => {
    setSaveError(null);
    const correct = pickedWords.filter((w) => recallTargets.includes(w)).length;
    const score = Math.round((correct / recallTargets.length) * 100);
    try {
      await recordCognitiveSession({
        exerciseType: 'word_recall',
        scorePercent: score,
        durationSeconds: 45,
        notes: `Mengingat ${correct} dari ${recallTargets.length} benda harian.`,
      });
      setRecallScore(score);
      setRecallPhase('done');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan latihan ingat benda.');
    }
  };

  const isInhale = breathRemaining % 8 >= 4;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-slate-200 p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
        <div className="lg:col-span-2 space-y-2.5">
          <h1 className="text-2xl font-bold text-[#064E3B]">Aktivitas Kognitif Lembut</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Latihan ringan tanpa tekanan untuk membantu stimulasi daya ingat, orientasi waktu, dan ketenangan pasien demensia.
          </p>
          <div className="pt-2 flex flex-wrap gap-2">
            {[
              { id: 'memory' as const, label: 'Kartu Memori' },
              { id: 'orientation' as const, label: 'Orientasi Hari & Bulan' },
              { id: 'word_recall' as const, label: 'Ingat Benda Harian' },
              { id: 'breathing' as const, label: 'Pernapasan Tenang' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveGame(tab.id)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold min-h-[44px] ${
                  activeGame === tab.id
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-slate-100 text-[#334155]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-xl overflow-hidden border border-slate-200 h-40">
          <img
            src="/src/assets/images/cognitive_garden_calm_1796232089882.jpg"
            alt="Latihan memori tenang"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {saveError && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-800">
          {saveError}
        </div>
      )}

      {activeGame === 'memory' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#064E3B]">Cocokkan Pasangan Kata</h2>
              <p className="text-xs text-slate-500">
                Langkah: <span className="font-mono-num font-bold">{moves}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={resetMemory}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-[#064E3B] min-h-[44px]"
            >
              Mulai Ulang Kartu
            </button>
          </div>

          {gameSaved && (
            <div className="rounded-xl bg-[#D1FAE5] p-4 text-sm font-bold text-[#064E3B]">
              Hebat! Semua 6 pasangan berhasil ditemukan dan skor sesi tersimpan.
            </div>
          )}

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-w-2xl">
            {cards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => handleCardClick(card.id)}
                className={`h-24 rounded-xl border-2 text-base font-bold transition-all ${
                  card.matched
                    ? 'border-[#10B981] bg-[#D1FAE5] text-[#064E3B]'
                    : card.flipped
                      ? 'border-[#064E3B] bg-white text-[#064E3B]'
                      : 'border-slate-200 bg-[#064E3B] text-emerald-100 hover:bg-[#053f30]'
                }`}
              >
                {card.flipped || card.matched ? card.word : 'FitLife'}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeGame === 'orientation' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4 max-w-2xl">
          <h2 className="text-lg font-bold text-[#064E3B]">Pengenalan Hari & Bulan</h2>
          <p className="text-sm text-slate-600">Pilih hari dan bulan saat ini dengan santai:</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Hari Ini</label>
              <select
                value={pickedDay}
                onChange={(e) => setPickedDay(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-3 text-base bg-white min-h-[48px]"
              >
                <option value="">Pilih Hari...</option>
                {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Bulan Ini</label>
              <select
                value={pickedMonth}
                onChange={(e) => setPickedMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-3 text-base bg-white min-h-[48px]"
              >
                <option value="">Pilih Bulan...</option>
                {[
                  'Januari',
                  'Februari',
                  'Maret',
                  'April',
                  'Mei',
                  'Juni',
                  'Juli',
                  'Agustus',
                  'September',
                  'Oktober',
                  'November',
                  'Desember',
                ].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {orientationSaved && (
            <p className="rounded-xl bg-[#D1FAE5] p-4 text-sm font-semibold text-[#064E3B]">
              {orientationSaved}
            </p>
          )}
          <button
            type="button"
            onClick={() => void submitOrientation()}
            className="rounded-xl bg-[#064E3B] px-6 py-3 text-sm font-semibold text-white min-h-[48px]"
          >
            Simpan Latihan Orientasi
          </button>
        </div>
      )}

      {activeGame === 'word_recall' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5 max-w-2xl">
          <h2 className="text-lg font-bold text-[#064E3B]">Latihan Mengingat 3 Benda Harian</h2>
          {recallPhase === 'memorize' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Baca dan ingat ketiga benda berikut dengan santai, lalu tekan tombol Siap:
              </p>
              <div className="grid grid-cols-3 gap-3">
                {recallTargets.map((w) => (
                  <div
                    key={w}
                    className="rounded-xl bg-[#D1FAE5]/60 border border-[#10B981] py-5 text-center text-lg font-extrabold text-[#064E3B]"
                  >
                    {w}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPickedWords([]);
                  setRecallScore(null);
                  setRecallPhase('pick');
                }}
                className="rounded-xl bg-[#064E3B] px-6 py-3 text-sm font-semibold text-white min-h-[48px]"
              >
                Saya Siap Memilih
              </button>
            </div>
          )}

          {recallPhase === 'pick' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Pilih 3 benda yang baru saja Anda lihat tadi:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {recallPool.map((w) => {
                  const selected = pickedWords.includes(w);
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        setPickedWords((prev) =>
                          prev.includes(w)
                            ? prev.filter((x) => x !== w)
                            : prev.length < 3
                              ? [...prev, w]
                              : prev
                        );
                      }}
                      className={`rounded-xl border-2 py-4 text-base font-bold min-h-[56px] ${
                        selected
                          ? 'border-[#064E3B] bg-[#D1FAE5] text-[#064E3B]'
                          : 'border-slate-200 bg-white text-[#334155]'
                      }`}
                    >
                      {w}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={pickedWords.length === 0}
                onClick={() => void submitWordRecall()}
                className="rounded-xl bg-[#064E3B] px-6 py-3 text-sm font-semibold text-white min-h-[48px] disabled:opacity-50"
              >
                Periksa & Simpan
              </button>
            </div>
          )}

          {recallPhase === 'done' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#D1FAE5] p-4 text-sm font-bold text-[#064E3B]">
                Bagus sekali! Skor pengingat Anda: <span className="font-mono-num">{recallScore}%</span>. Benda tadi adalah Payung, Kacamata, dan Gelas.
              </div>
              <button
                type="button"
                onClick={() => setRecallPhase('memorize')}
                className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-[#064E3B] min-h-[44px]"
              >
                Ulangi Latihan
              </button>
            </div>
          )}
        </div>
      )}

      {activeGame === 'breathing' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center max-w-xl space-y-5">
          <div
            className={`mx-auto w-28 h-28 rounded-full flex items-center justify-center transition-transform duration-1000 ${
              breathRunning
                ? isInhale
                  ? 'scale-110 bg-[#D1FAE5]'
                  : 'scale-90 bg-slate-100'
                : 'bg-[#D1FAE5]/60'
            }`}
          >
            <Wind className="w-10 h-10 text-[#064E3B]" />
          </div>
          <h2 className="text-xl font-bold text-[#064E3B]">Latihan Napas Tenang 60 Detik</h2>
          <p className="text-base text-slate-600">
            {breathRunning
              ? isInhale
                ? 'Tarik napas perlahan melalui hidung...'
                : 'Hembuskan napas perlahan melalui mulut...'
              : 'Tekan tombol Mulai untuk latihan relaksasi selama 1 menit.'}
          </p>
          <p className="text-4xl font-extrabold font-mono-num text-[#064E3B]">
            {breathRemaining} dtk
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (breathRemaining === 0) setBreathRemaining(60);
                setBreathRunning((r) => !r);
              }}
              className="rounded-xl bg-[#064E3B] px-6 py-3 text-sm font-semibold text-white min-h-[48px]"
            >
              {breathRunning ? 'Jeda' : 'Mulai Latihan'}
            </button>
            <button
              type="button"
              onClick={() => {
                setBreathRunning(false);
                setBreathRemaining(60);
              }}
              className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-[#334155] min-h-[48px]"
            >
              Reset
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 p-6">
        <h3 className="text-base font-bold text-[#064E3B] mb-3">Riwayat Sesi Kognitif</h3>
        {ptCognitive.length === 0 ? (
          <p className="text-sm text-slate-500">
            Belum ada sesi latihan kognitif yang tercatat untuk pasien ini.
          </p>
        ) : (
          <div className="space-y-2">
            {ptCognitive.slice(0, 8).map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs"
              >
                <span className="font-semibold text-[#064E3B]">
                  {exerciseTypeLabel(s.exerciseType)} — {s.notes}
                </span>
                <span className="font-mono-num text-slate-500">
                  Skor {s.scorePercent}% · {s.durationSeconds} dtk · {formatTimestamp(s.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const GPSTrackingPage: React.FC<{ onNavigate: (r: AppRoute) => void }> = ({
  onNavigate,
}) => {
  const {
    userAccount,
    activePatient,
    myPermissionForActivePatient,
    safeZones,
    locationRecords,
    careAlerts,
    recordLocationCheckIn,
  } = useFitLife();
  const [loadingGps, setLoadingGps] = useState(false);
  const [watchingLive, setWatchingLive] = useState(false);
  const [livePreview, setLivePreview] = useState<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
    updatedAtLabel: string;
  } | null>(null);
  const [savingLive, setSavingLive] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualLat, setManualLat] = useState(-6.2088);
  const [manualLon, setManualLon] = useState(106.8456);
  const [manualAccuracy, setManualAccuracy] = useState(35);
  const [savingManual, setSavingManual] = useState(false);
  const [zoneFilter, setZoneFilter] = useState<'all' | 'inside' | 'outside'>('all');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const access = computeCareAccess(activePatient, userAccount?.uid, myPermissionForActivePatient);

  const activeZone = useMemo(
    () =>
      safeZones.find((z) => (!activePatient || z.patientId === activePatient.patientId) && z.active) ||
      safeZones.find((z) => !activePatient || z.patientId === activePatient.patientId) ||
      null,
    [safeZones, activePatient]
  );

  const ptLocations = useMemo(
    () => locationRecords.filter((l) => !activePatient || l.patientId === activePatient.patientId),
    [locationRecords, activePatient]
  );

  const activeZoneExitAlerts = useMemo(
    () =>
      careAlerts.filter(
        (a) =>
          (!activePatient || a.patientId === activePatient.patientId) &&
          a.type === 'safe_zone_exit' &&
          a.status === 'active'
      ),
    [careAlerts, activePatient]
  );

  const filteredLocations = useMemo(() => {
    if (zoneFilter === 'inside') return ptLocations.filter((l) => l.insideSafeZone);
    if (zoneFilter === 'outside') return ptLocations.filter((l) => !l.insideSafeZone);
    return ptLocations;
  }, [ptLocations, zoneFilter]);

  useEffect(() => {
    if (activeZone) {
      setManualLat(activeZone.latitude);
      setManualLon(activeZone.longitude);
    }
  }, [activeZone?.id, activeZone?.latitude, activeZone?.longitude]);

  // Clean up foreground watch on unmount or toggle off
  useEffect(() => {
    if (!watchingLive) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!userAccount?.locationConsentGranted) {
      setErrorMsg('Persetujuan berbagi lokasi belum aktif. Aktifkan di Privasi & Persetujuan.');
      setWatchingLive(false);
      return;
    }
    if (!navigator.geolocation) {
      setErrorMsg('Browser atau perangkat ini tidak mendukung Geolocation API.');
      setWatchingLive(false);
      return;
    }

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setErrorMsg(null);
        setLivePreview({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy || 25),
          updatedAtLabel: new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        });
      },
      (geoErr) => {
        setErrorMsg(`Pantauan GPS sesi terhenti (${geoErr.message}).`);
        setWatchingLive(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    watchIdRef.current = id;

    return () => {
      if (navigator.geolocation) {
        navigator.geolocation.clearWatch(id);
      }
      watchIdRef.current = null;
    };
  }, [watchingLive, userAccount?.locationConsentGranted]);

  const handleCheckInGPS = () => {
    setErrorMsg(null);
    setStatusMsg(null);

    if (!userAccount?.locationConsentGranted) {
      setErrorMsg('Persetujuan berbagi lokasi belum aktif. Aktifkan di Privasi & Persetujuan.');
      return;
    }
    if (!navigator.geolocation) {
      setErrorMsg('Browser atau perangkat ini tidak mendukung Geolocation API.');
      return;
    }

    setLoadingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const result = await recordLocationCheckIn({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy || 25,
            source: 'browser_geolocation',
          });
          setStatusMsg(
            result.insideSafeZone
              ? 'Lokasi GPS browser tersimpan (berada dalam Safe Zone aktif).'
              : `Lokasi GPS browser tersimpan — terdeteksi ${result.distanceMeters ?? 0} m dari Safe Zone aktif. Peringatan keluar zona telah dibuat.`
          );
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan lokasi.');
        } finally {
          setLoadingGps(false);
        }
      },
      (geoErr) => {
        setLoadingGps(false);
        setErrorMsg(`Izin lokasi ditolak atau tidak tersedia (${geoErr.message}).`);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const handleSaveLivePreview = async () => {
    if (!livePreview) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setSavingLive(true);
    try {
      const result = await recordLocationCheckIn({
        latitude: livePreview.latitude,
        longitude: livePreview.longitude,
        accuracyMeters: livePreview.accuracyMeters,
        source: 'browser_geolocation',
      });
      setStatusMsg(
        result.insideSafeZone
          ? 'Titik pantauan sesi berhasil disimpan ke riwayat (dalam Safe Zone).'
          : `Titik pantauan sesi tersimpan — ${result.distanceMeters ?? 0} m dari Safe Zone aktif. Peringatan keluar zona dibuat.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan titik pantauan.');
    } finally {
      setSavingLive(false);
    }
  };

  const handleManualCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!userAccount?.locationConsentGranted) {
      setErrorMsg('Persetujuan berbagi lokasi belum aktif. Aktifkan di Privasi & Persetujuan.');
      return;
    }
    if (
      !Number.isFinite(manualLat) ||
      manualLat < -90 ||
      manualLat > 90 ||
      !Number.isFinite(manualLon) ||
      manualLon < -180 ||
      manualLon > 180
    ) {
      setErrorMsg('Koordinat tidak valid. Latitude harus -90..90 dan Longitude -180..180.');
      return;
    }
    setSavingManual(true);
    try {
      const result = await recordLocationCheckIn({
        latitude: manualLat,
        longitude: manualLon,
        accuracyMeters: Math.max(5, Math.min(5000, Math.round(manualAccuracy || 35))),
        source: 'manual_checkin',
      });
      setStatusMsg(
        result.insideSafeZone
          ? 'Check-in lokasi manual tersimpan (dalam batas Safe Zone aktif).'
          : `Check-in lokasi manual tersimpan — terdeteksi ${result.distanceMeters ?? 0} m dari Safe Zone aktif. Peringatan keluar Safe Zone dibuat.`
      );
      setShowManualForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan check-in manual.');
    } finally {
      setSavingManual(false);
    }
  };

  const latestLoc = ptLocations[0] || null;
  const latestDist =
    activeZone && latestLoc
      ? haversineDistanceMeters(
          activeZone.latitude,
          activeZone.longitude,
          latestLoc.latitude,
          latestLoc.longitude
        )
      : null;
  const latestBearing =
    activeZone && latestLoc
      ? bearingDegrees(
          activeZone.latitude,
          activeZone.longitude,
          latestLoc.latitude,
          latestLoc.longitude
        )
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">GPS Location Sharing</h1>
          <p className="mt-1 text-sm text-slate-600">
            Check-in lokasi langsung atau manual dengan persetujuan eksplisit pengguna untuk{' '}
            <strong>{activePatient?.fullName || 'Pasien'}</strong>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setWatchingLive((w) => !w)}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold min-h-[44px] ${
              watchingLive
                ? 'border-sky-600 bg-sky-50 text-sky-900'
                : 'border-slate-200 bg-white text-[#334155] hover:bg-slate-50'
            }`}
          >
            <Radio className="w-4 h-4" />
            {watchingLive ? 'Hentikan Pantau Sesi' : 'Pantau Sesi Aktif'}
          </button>
          <button
            type="button"
            onClick={() => setShowManualForm((s) => !s)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[44px]"
          >
            <MapPin className="w-4 h-4" />
            Check-In Manual
          </button>
          <button
            type="button"
            disabled={loadingGps}
            onClick={handleCheckInGPS}
            className="inline-flex items-center gap-2 rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#053f30] min-h-[44px] disabled:opacity-60"
          >
            <Navigation className="w-4 h-4" />
            {loadingGps ? 'Mengambil Koordinat...' : 'Bagikan Lokasi GPS'}
          </button>
        </div>
      </div>

      <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 leading-relaxed">
        <strong>Transparansi Teknis & Keamanan:</strong> Aplikasi web/PWA hanya dapat membaca GPS saat halaman dibuka aktif (bukan pelacakan latar belakang otomatis di semua browser). Data GPS membantu koordinasi, tetapi <strong>tidak pernah menggantikan pengawasan langsung</strong> dan tidak dapat menyatakan pasien pasti aman hanya dari titik koordinat.
      </div>

      {activeZoneExitAlerts.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-red-900">
                {activeZoneExitAlerts.length} Peringatan Keluar Safe Zone Aktif
              </p>
              <p className="text-xs text-red-700 mt-0.5">{activeZoneExitAlerts[0].message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('emergency')}
            className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 min-h-[44px]"
          >
            Buka Pusat Darurat
          </button>
        </div>
      )}

      {!userAccount?.locationConsentGranted && (
        <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
          <span className="text-xs text-slate-600">
            Izin berbagi lokasi saat ini dinonaktifkan pada akun Anda.
          </span>
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-semibold text-white min-h-[40px]"
          >
            Buka Privasi & Persetujuan
          </button>
        </div>
      )}

      {watchingLive && (
        <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold text-sky-900">
              Pemantauan GPS Sesi Terbuka Aktif (Hanya Saat Halaman Ini Dibuka)
            </p>
            {livePreview ? (
              <p className="text-sm font-mono-num text-sky-950">
                {livePreview.latitude.toFixed(5)}, {livePreview.longitude.toFixed(5)} · Akurasi ±
                {livePreview.accuracyMeters} m · Diperbarui {livePreview.updatedAtLabel}
              </p>
            ) : (
              <p className="text-xs text-sky-800">Menunggu pembacaan koordinat dari browser...</p>
            )}
          </div>
          {livePreview && (
            <button
              type="button"
              disabled={savingLive}
              onClick={() => void handleSaveLivePreview()}
              className="rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white min-h-[44px] disabled:opacity-60"
            >
              {savingLive ? 'Menyimpan...' : 'Catat Titik Ini ke Riwayat'}
            </button>
          )}
        </div>
      )}

      {showManualForm && (
        <form
          onSubmit={(e) => void handleManualCheckIn(e)}
          className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#064E3B]">Check-In Lokasi Manual</h2>
              <p className="text-xs text-slate-500">
                Catat titik koordinat secara manual bila sensor GPS perangkat tidak tersedia. Sumber tercatat sebagai Check-In Manual.
              </p>
            </div>
            {activeZone && (
              <button
                type="button"
                onClick={() => {
                  setManualLat(activeZone.latitude);
                  setManualLon(activeZone.longitude);
                }}
                className="text-xs font-semibold text-[#064E3B] hover:underline min-h-[36px]"
              >
                Gunakan Koordinat Safe Zone ({activeZone.label})
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Latitude</label>
              <input
                type="number"
                step="0.000001"
                required
                value={manualLat}
                onChange={(e) => setManualLat(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Longitude</label>
              <input
                type="number"
                step="0.000001"
                required
                value={manualLon}
                onChange={(e) => setManualLon(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Estimasi Akurasi (m)
              </label>
              <input
                type="number"
                min={5}
                max={5000}
                value={manualAccuracy}
                onChange={(e) => setManualAccuracy(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[44px]"
              />
            </div>
            <button
              type="submit"
              disabled={savingManual}
              className="rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white min-h-[44px] disabled:opacity-60"
            >
              {savingManual ? 'Menyimpan...' : 'Simpan Check-In Manual'}
            </button>
          </div>
        </form>
      )}

      {statusMsg && (
        <div className="rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/30 p-4 text-sm text-[#064E3B]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* 4-Card Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Status Safe Zone</p>
          <p
            className={`mt-1 text-lg font-bold ${
              !access.canViewLocation
                ? 'text-slate-500'
                : latestLoc
                  ? latestLoc.insideSafeZone
                    ? 'text-[#064E3B]'
                    : 'text-red-700'
                  : 'text-slate-600'
            }`}
          >
            {!access.canViewLocation
              ? 'Izin Terbatas'
              : latestLoc
                ? latestLoc.insideSafeZone
                  ? 'Dalam Safe Zone'
                  : 'Di Luar Safe Zone'
                : 'Belum Ada Data'}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Jarak & Arah Terakhir</p>
          <p className="mt-1 text-lg font-bold text-[#064E3B] font-mono-num">
            {access.canViewLocation && latestDist !== null ? `${latestDist} m` : '-'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {access.canViewLocation && latestBearing !== null
              ? `${compassDirectionIndo(latestBearing)} (${latestBearing}°)`
              : 'Menunggu zona & check-in'}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Sumber & Akurasi</p>
          <p className="mt-1 text-lg font-bold text-[#064E3B] font-mono-num">
            {access.canViewLocation && latestLoc ? `±${latestLoc.accuracyMeters} m` : '-'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {access.canViewLocation && latestLoc
              ? locationSourceLabel(latestLoc.source)
              : 'Belum ada check-in'}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Total Check-In</p>
          <p className="mt-1 text-lg font-bold text-[#064E3B] font-mono-num">
            {access.canViewLocation ? ptLocations.length : '-'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {activeZone ? `${activeZone.label} (${activeZone.radiusMeters} m)` : 'Zona belum diatur'}
          </p>
        </div>
      </div>

      {/* Radar Visualization + Check-In History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#064E3B]">Radar Posisi & Safe Zone</h2>
            <button
              type="button"
              onClick={() => onNavigate('safe-zone')}
              className="text-xs font-semibold text-[#064E3B] hover:underline min-h-[36px]"
            >
              Atur Safe Zone
            </button>
          </div>
          {!access.canViewLocation ? (
            <p className="py-12 text-center text-sm text-amber-800 bg-amber-50/40 rounded-xl">
              Izin melihat posisi GPS tidak aktif untuk akun Anda.
            </p>
          ) : activeZone ? (
            <SafeZoneRadar
              centerLabel={activeZone.label}
              centerLat={activeZone.latitude}
              centerLon={activeZone.longitude}
              radiusMeters={activeZone.radiusMeters}
              zoneActive={activeZone.active}
              locations={ptLocations}
              previewCoords={livePreview}
            />
          ) : (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-500">
                Belum ada Safe Zone yang ditetapkan untuk pasien ini.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('safe-zone')}
                className="rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white min-h-[44px]"
              >
                Tetapkan Safe Zone Sekarang
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#064E3B]">Riwayat Check-In Lokasi</h2>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'inside', label: 'Dalam Zona' },
                  { id: 'outside', label: 'Di Luar Zona' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setZoneFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold min-h-[36px] ${
                    zoneFilter === tab.id
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-slate-100 text-[#334155] hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {!access.canViewLocation ? (
            <p className="p-8 text-center text-sm text-amber-800 bg-amber-50/40">
              Akun Anda tidak memiliki izin melihat riwayat lokasi GPS untuk pasien ini. Hubungi pemilik profil pasien bila diperlukan.
            </p>
          ) : filteredLocations.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              {ptLocations.length === 0
                ? 'Belum ada catatan lokasi yang dibagikan untuk pasien ini.'
                : 'Tidak ada catatan lokasi pada filter yang dipilih.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredLocations.map((loc) => {
                const dist = activeZone
                  ? haversineDistanceMeters(
                      activeZone.latitude,
                      activeZone.longitude,
                      loc.latitude,
                      loc.longitude
                    )
                  : null;
                const bearing = activeZone
                  ? bearingDegrees(
                      activeZone.latitude,
                      activeZone.longitude,
                      loc.latitude,
                      loc.longitude
                    )
                  : null;
                return (
                  <div
                    key={loc.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <p className="font-mono-num font-bold text-[#064E3B]">
                        {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}
                      </p>
                      <p className="text-xs text-slate-500">
                        Akurasi ±{loc.accuracyMeters} m · {locationSourceLabel(loc.source)} ·{' '}
                        {dist !== null && bearing !== null
                          ? `Jarak ${dist} m (${compassDirectionIndo(bearing)}) · `
                          : ''}
                        {formatTimestamp(loc.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-semibold ${
                          loc.insideSafeZone ? 'text-[#064E3B]' : 'text-red-700'
                        }`}
                      >
                        {loc.insideSafeZone ? 'Dalam Safe Zone' : 'Di Luar Safe Zone'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const coords = `${loc.latitude.toFixed(6)}, ${loc.longitude.toFixed(6)}`;
                          void navigator.clipboard.writeText(coords);
                          setStatusMsg(`Koordinat ${coords} disalin ke papan klip.`);
                        }}
                        aria-label="Salin koordinat"
                        className="p-2 text-slate-400 hover:text-[#064E3B] min-h-[36px] min-w-[36px] flex items-center justify-center"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const SafeZonePage: React.FC = () => {
  const {
    userAccount,
    activePatient,
    myPermissionForActivePatient,
    safeZones,
    locationRecords,
    saveSafeZone,
  } = useFitLife();

  const access = computeCareAccess(activePatient, userAccount?.uid, myPermissionForActivePatient);

  const ptZones = useMemo(
    () => safeZones.filter((z) => !activePatient || z.patientId === activePatient.patientId),
    [safeZones, activePatient]
  );
  const activeZone = ptZones.find((z) => z.active) || ptZones[0] || null;
  const ptLocations = useMemo(
    () => locationRecords.filter((l) => !activePatient || l.patientId === activePatient.patientId),
    [locationRecords, activePatient]
  );
  const latestLoc = ptLocations[0] || null;

  const [label, setLabel] = useState(activeZone?.label || 'Rumah Utama');
  const [latitude, setLatitude] = useState(activeZone?.latitude ?? -6.2088);
  const [longitude, setLongitude] = useState(activeZone?.longitude ?? 106.8456);
  const [radiusMeters, setRadiusMeters] = useState(activeZone?.radiusMeters ?? 250);
  const [zoneActive, setZoneActive] = useState(activeZone?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFeedback(null);
    setError(null);
    if (activeZone) {
      setLabel(activeZone.label);
      setLatitude(activeZone.latitude);
      setLongitude(activeZone.longitude);
      setRadiusMeters(activeZone.radiusMeters);
      setZoneActive(activeZone.active);
    } else {
      setLabel('Rumah Utama');
      setLatitude(-6.2088);
      setLongitude(106.8456);
      setRadiusMeters(250);
      setZoneActive(true);
    }
  }, [activePatient?.patientId, activeZone?.id]);

  const useCurrentCoords = () => {
    setError(null);
    setFeedback(null);
    if (!navigator.geolocation) {
      setError('Browser ini tidak mendukung Geolocation API.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setFeedback('Koordinat perangkat saat ini dimasukkan ke formulir. Tekan Simpan Safe Zone.');
      },
      (geoErr) => {
        setError(`Gagal mengambil koordinat perangkat (${geoErr.message}).`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.canManageSafeZone) return;
    setFeedback(null);
    setError(null);
    if (
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      setError('Koordinat tidak valid. Latitude harus -90..90 dan Longitude -180..180.');
      return;
    }
    setSaving(true);
    try {
      await saveSafeZone({
        label,
        latitude,
        longitude,
        radiusMeters,
        active: zoneActive,
      });
      setFeedback(
        zoneActive
          ? 'Safe Zone berhasil disimpan dan aktif memantau check-in lokasi.'
          : 'Pengaturan Safe Zone tersimpan dalam status nonaktif sementara.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi Safe Zone.');
    } finally {
      setSaving(false);
    }
  };

  const previewDist =
    latestLoc && access.canViewLocation
      ? haversineDistanceMeters(latitude, longitude, latestLoc.latitude, latestLoc.longitude)
      : null;

  const radiusPresets = [
    { meters: 100, desc: 'Halaman Rumah' },
    { meters: 250, desc: 'Sekitar Rumah' },
    { meters: 500, desc: 'Blok Perumahan' },
    { meters: 1000, desc: 'Area Lingkungan' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Safe Zone & Batas Wilayah</h1>
          <p className="mt-1 text-sm text-slate-600">
            Tetapkan titik pusat serta radius zona aman untuk memicu peringatan otomatis saat check-in berada di luar batas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const coords = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
            void navigator.clipboard.writeText(coords);
            setFeedback(`Koordinat zona (${coords}) disalin ke papan klip.`);
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[44px]"
        >
          <Copy className="w-4 h-4" />
          Salin Koordinat Zona
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/30 p-4 text-sm text-[#064E3B]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
          {error}
        </div>
      )}
      {!access.canManageSafeZone && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
          Akun Anda hanya memiliki akses lihat untuk Safe Zone pasien ini. Hubungi pemilik profil untuk mengaktifkan izin Kelola Safe Zone.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <form
          onSubmit={(e) => void handleSave(e)}
          className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#064E3B]">Konfigurasi Safe Zone</h2>
            <button
              type="button"
              disabled={!access.canManageSafeZone}
              onClick={useCurrentCoords}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B] hover:underline disabled:opacity-50 min-h-[36px]"
            >
              <Crosshair className="w-3.5 h-3.5" />
              Ambil Koordinat Perangkat
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Nama Zona</label>
            <input
              type="text"
              required
              disabled={!access.canManageSafeZone}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Mis. Rumah Utama"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[44px] disabled:bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Latitude</label>
              <input
                type="number"
                step="0.000001"
                required
                disabled={!access.canManageSafeZone}
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[44px] disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Longitude</label>
              <input
                type="number"
                step="0.000001"
                required
                disabled={!access.canManageSafeZone}
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[44px] disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#334155]">Pilihan Radius Cepat:</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {radiusPresets.map((preset) => (
                <button
                  key={preset.meters}
                  type="button"
                  disabled={!access.canManageSafeZone}
                  onClick={() => setRadiusMeters(preset.meters)}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs min-h-[44px] disabled:opacity-50 ${
                    radiusMeters === preset.meters
                      ? 'border-[#064E3B] bg-[#D1FAE5]/70 text-[#064E3B] font-bold'
                      : 'border-slate-200 bg-white text-[#334155] hover:bg-slate-50'
                  }`}
                >
                  <span className="block font-mono-num font-bold">{preset.meters} m</span>
                  <span className="block text-[11px] text-slate-500">{preset.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-[#334155]">
                Radius Aman: <span className="font-mono-num text-[#064E3B]">{radiusMeters} meter</span>
              </label>
              <input
                type="number"
                min={20}
                max={10000}
                disabled={!access.canManageSafeZone}
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Math.max(20, Math.min(10000, Number(e.target.value) || 20)))}
                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono-num text-right min-h-[34px]"
              />
            </div>
            <input
              type="range"
              min={50}
              max={2000}
              step={50}
              disabled={!access.canManageSafeZone}
              value={Math.min(2000, radiusMeters)}
              onChange={(e) => setRadiusMeters(Number(e.target.value))}
              className="w-full accent-[#064E3B]"
            />
          </div>

          <label className="flex items-center justify-between rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-xs font-semibold text-[#064E3B] cursor-pointer">
            <span>Aktifkan Evaluasi Safe Zone Saat Check-In</span>
            <input
              type="checkbox"
              disabled={!access.canManageSafeZone}
              checked={zoneActive}
              onChange={(e) => setZoneActive(e.target.checked)}
              className="h-4 w-4 rounded accent-[#064E3B]"
            />
          </label>

          <button
            type="submit"
            disabled={saving || !access.canManageSafeZone}
            className="w-full rounded-xl bg-[#064E3B] py-3 text-sm font-semibold text-white hover:bg-[#053f30] min-h-[44px] disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Safe Zone'}
          </button>
        </form>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col items-center space-y-4">
          <div className="w-full flex items-center justify-between">
            <h2 className="text-base font-bold text-[#064E3B]">Pratinjau Batas Wilayah</h2>
            <span className="text-xs font-semibold text-slate-500">
              {zoneActive ? 'Status: Aktif' : 'Status: Nonaktif'}
            </span>
          </div>

          <SafeZoneRadar
            centerLabel={label || 'Safe Zone'}
            centerLat={latitude}
            centerLon={longitude}
            radiusMeters={radiusMeters}
            zoneActive={zoneActive}
            locations={access.canViewLocation ? ptLocations : []}
          />

          {previewDist !== null && (
            <p
              className={`w-full rounded-xl p-3 text-xs font-semibold text-center ${
                previewDist <= radiusMeters
                  ? 'bg-[#D1FAE5]/70 text-[#064E3B]'
                  : 'bg-red-50 text-red-800 border border-red-200'
              }`}
            >
              Simulasi batas formulir saat ini terhadap check-in terakhir ({previewDist} m):{' '}
              {previewDist <= radiusMeters
                ? 'Masih di dalam radius aman.'
                : 'Berada di luar radius aman (akan memicu peringatan).'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export const EmergencyCenterPage: React.FC = () => {
  const {
    userAccount,
    activePatient,
    myPermissionForActivePatient,
    emergencyContacts,
    careAlerts,
    addEmergencyContact,
    deleteEmergencyContact,
    triggerSOSAlert,
    updateAlertStatus,
  } = useFitLife();

  const access = computeCareAccess(activePatient, userAccount?.uid, myPermissionForActivePatient);

  const ptContacts = useMemo(
    () =>
      emergencyContacts.filter((c) => !activePatient || c.patientId === activePatient.patientId),
    [emergencyContacts, activePatient]
  );

  const ptAlerts = useMemo(
    () => careAlerts.filter((a) => !activePatient || a.patientId === activePatient.patientId),
    [careAlerts, activePatient]
  );

  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [phone, setPhone] = useState('');
  const [isPrimary, setIsPrimary] = useState(true);
  const [savingContact, setSavingContact] = useState(false);
  const [sendingSos, setSendingSos] = useState(false);
  const [sosSent, setSosSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    if (!isValidEmergencyPhone(phone)) {
      setError('Masukkan nomor telepon yang valid (5–30 karakter, minimal 5 digit angka).');
      return;
    }
    setError(null);
    setSavingContact(true);
    try {
      await addEmergencyContact({ name, relation: relation || 'Keluarga', phone, isPrimary });
      setName('');
      setRelation('');
      setPhone('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kontak darurat.');
    } finally {
      setSavingContact(false);
    }
  };

  const handleSOS = async () => {
    if (!access.canTriggerSOS) return;
    setError(null);
    setSendingSos(true);
    try {
      await triggerSOSAlert('Tombol SOS diaktifkan dari Pusat Darurat.');
      setSosSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim peringatan SOS.');
    } finally {
      setSendingSos(false);
    }
  };

  const primaryContact = ptContacts.find((c) => c.isPrimary) || ptContacts[0];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-red-600 text-white p-6 md:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-6 h-6" />
            <h1 className="text-2xl font-extrabold text-white">Pusat Darurat & SOS</h1>
          </div>
          <p className="text-sm text-red-100 leading-relaxed">
            Kirim peringatan darurat untuk{' '}
            <strong className="text-white">{activePatient?.fullName || 'Pasien'}</strong> ke seluruh keluarga dan caregiver yang terhubung serta hubungi kontak cepat di bawah ini.
          </p>
          {sosSent && (
            <p className="text-sm font-bold bg-red-800/70 rounded-lg px-3 py-2">
              Peringatan SOS aktif telah dicatat dan disinkronkan ke seluruh pendamping.
            </p>
          )}
          {!access.canTriggerSOS && (
            <p className="text-xs font-semibold bg-red-800/70 rounded-lg px-3 py-2">
              Izin pemicu SOS dinonaktifkan oleh pemilik profil pasien untuk akun Anda.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!access.canTriggerSOS || sendingSos}
            onClick={() => void handleSOS()}
            className="rounded-2xl bg-white text-red-700 hover:bg-red-50 px-7 py-4 text-base font-extrabold shadow-lg min-h-[60px] disabled:opacity-60"
          >
            {sendingSos ? 'MENGIRIM SOS...' : 'KIRIM SOS SEKARANG'}
          </button>
          {primaryContact && (
            <a
              href={sanitizeTelHref(primaryContact.phone)}
              className="inline-flex items-center gap-2 rounded-2xl bg-red-800 hover:bg-red-900 text-white px-6 py-4 text-base font-bold min-h-[60px]"
            >
              <PhoneCall className="w-5 h-5" />
              Telepon {primaryContact.name}
            </a>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Emergency Contacts */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
          <h2 className="text-base font-bold text-[#064E3B]">Kontak Darurat</h2>

          <form
            onSubmit={(e) => void handleAddContact(e)}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[44px]"
            />
            <input
              type="text"
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              placeholder="Hubungan (Anak/Dokter)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[44px]"
            />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="No. Telepon"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[44px]"
            />
            <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
                className="accent-[#064E3B]"
              />
              Jadikan kontak utama
            </label>
            <button
              type="submit"
              disabled={savingContact}
              className="rounded-lg bg-[#064E3B] py-2 text-xs font-semibold text-white min-h-[44px] disabled:opacity-60"
            >
              {savingContact ? 'Menyimpan...' : 'Simpan Kontak'}
            </button>
          </form>

          {ptContacts.length === 0 ? (
            <p className="text-sm text-slate-500">
              Belum ada kontak darurat tersimpan untuk pasien ini.
            </p>
          ) : (
            <div className="space-y-2.5">
              {ptContacts.map((c) => {
                const canDelete = c.ownerId === userAccount?.uid || access.isOwner;
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#064E3B]">
                        {c.name} {c.isPrimary ? '· Utama' : ''}
                      </p>
                      <p className="text-xs text-slate-500">
                        {c.relation} · <span className="font-mono-num">{c.phone}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={sanitizeTelHref(c.phone)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D1FAE5] px-3 py-2 text-xs font-bold text-[#064E3B] min-h-[44px]"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        Telepon
                      </a>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            void deleteEmergencyContact(c.id).catch((err) =>
                              setError(
                                err instanceof Error ? err.message : 'Gagal menghapus kontak.'
                              )
                            );
                          }}
                          aria-label="Hapus kontak"
                          className="p-2.5 text-slate-400 hover:text-red-600 min-h-[44px] min-w-[44px] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Care Alerts Feed */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#064E3B]">Daftar Peringatan (SOS & Safe Zone)</h2>
          {ptAlerts.length === 0 ? (
            <p className="text-sm text-slate-500">
              Tidak ada riwayat peringatan untuk pasien ini.
            </p>
          ) : (
            <div className="space-y-3">
              {ptAlerts.map((al) => (
                <div key={al.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          al.status === 'resolved' ? 'text-slate-400' : 'text-red-600'
                        }`}
                      />
                      <span className="text-sm font-bold text-[#064E3B]">
                        {alertTypeLabel(al.type)} · {al.title}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        al.status === 'resolved' ? 'text-slate-500' : 'text-red-700'
                      }`}
                    >
                      {alertStatusLabel(al.status)}
                    </span>
                  </div>
                  <p className="text-xs text-[#334155] leading-relaxed">{al.message}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-400">
                      {formatTimestamp(al.createdAt)}
                    </span>
                    {al.status !== 'resolved' && (
                      <div className="flex gap-2">
                        {al.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              void updateAlertStatus(al, 'acknowledged').catch((err) =>
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Gagal memperbarui status peringatan.'
                                )
                              );
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#334155] min-h-[36px]"
                          >
                            Tandai Diterima
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            void updateAlertStatus(al, 'resolved').catch((err) =>
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : 'Gagal menyelesaikan peringatan.'
                              )
                            );
                          }}
                          className="rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-white min-h-[36px]"
                        >
                          Selesaikan
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
