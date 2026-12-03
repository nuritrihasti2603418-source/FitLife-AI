import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Bot,
  Brain,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Flame,
  Footprints,
  MapPin,
  Pause,
  PhoneCall,
  Play,
  Plus,
  Printer,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useFitLife } from '../context/FitLifeContext';
import { auth, formatReadableFirestoreError } from '../lib/firebase';
import {
  aggregateActivitiesByDate,
  estimateCaloriesKcal,
  estimateDistanceKm,
  estimateDurationMinutes,
  formatTimestamp,
  getDateKeyDaysAgo,
  getTodayDateKey,
  parseHealthBridgeExport,
  sanitizeTelHref,
} from '../lib/calculations';
import { computeCareAccess, moodLabel } from '../lib/careLabels';
import { ActivityChart, type ChartMetric } from '../components/ActivityChart';
import type {
  ActivitySource,
  ActivityType,
  AppRoute,
  HealthBridgeProvider,
  RoutineCategory,
  ValidationStatus,
} from '../types/fitlife';

function sourceLabel(src: ActivitySource): string {
  switch (src) {
    case 'manual_input':
      return 'Input Manual';
    case 'session_timer':
      return 'Timer Sesi';
    case 'health_connect_import':
      return 'Impor Health Connect';
    case 'apple_healthkit_import':
      return 'Impor Apple HealthKit';
  }
}

function validationLabel(val: ValidationStatus): string {
  switch (val) {
    case 'verified_manual':
      return 'Terverifikasi Manual';
    case 'imported_verified':
      return 'Terverifikasi Impor';
    case 'needs_review':
      return 'Perlu Tinjauan';
  }
}

function getGreetingIndo(): string {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat Pagi';
  if (h < 15) return 'Selamat Siang';
  if (h < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

function getFormattedTodayIndo(): string {
  return new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const StepProgressRing: React.FC<{
  steps: number;
  target: number;
  size?: number;
  darkBg?: boolean;
}> = ({ steps, target, size = 132, darkBg = false }) => {
  const pct = Math.min(100, Math.round((steps / Math.max(1, target)) * 100));
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={darkBg ? '#065F46' : '#E2E8F0'}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={darkBg ? '#D1FAE5' : pct >= 100 ? '#064E3B' : '#10B981'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={`text-xl font-extrabold font-mono-num ${darkBg ? 'text-white' : 'text-[#064E3B]'}`}>
          {pct}%
        </span>
        <span className={`text-[10px] font-medium ${darkBg ? 'text-emerald-100' : 'text-slate-500'}`}>
          Target
        </span>
      </div>
    </div>
  );
};

export const DashboardPage: React.FC<{ onNavigate: (r: AppRoute) => void }> = ({ onNavigate }) => {
  const {
    userAccount,
    activePatient,
    activities,
    routines,
    careLogs,
    locationRecords,
    careAlerts,
    emergencyContacts,
    logActivity,
    toggleRoutineToday,
    triggerSOSAlert,
    updateUserPreferences,
  } = useFitLife();

  const todayKey = getTodayDateKey();
  const [quickSteps, setQuickSteps] = useState('1200');
  const [savingQuick, setSavingQuick] = useState(false);
  const [sosNotice, setSosNotice] = useState<string | null>(null);
  const [patientQuickFeedback, setPatientQuickFeedback] = useState<string | null>(null);
  const [quickError, setQuickError] = useState<string | null>(null);

  const patientActivities = useMemo(
    () => activities.filter((a) => !activePatient || a.patientId === activePatient.patientId),
    [activities, activePatient]
  );

  const todayStats = useMemo(() => {
    const todayItems = patientActivities.filter((a) => a.dateKey === todayKey);
    const steps = todayItems.reduce((acc, a) => acc + a.steps, 0);
    const distanceKm = Number(todayItems.reduce((acc, a) => acc + a.distanceKm, 0).toFixed(2));
    const caloriesKcal = todayItems.reduce((acc, a) => acc + a.caloriesKcal, 0);
    const durationMinutes = todayItems.reduce((acc, a) => acc + a.durationMinutes, 0);
    const latest = todayItems[0] || patientActivities[0] || null;
    return { steps, distanceKm, caloriesKcal, durationMinutes, latest };
  }, [patientActivities, todayKey]);

  const patientRoutines = useMemo(
    () =>
      routines
        .filter((r) => !activePatient || r.patientId === activePatient.patientId)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    [routines, activePatient]
  );

  const activeAlerts = useMemo(
    () =>
      careAlerts.filter(
        (a) => (!activePatient || a.patientId === activePatient.patientId) && a.status === 'active'
      ),
    [careAlerts, activePatient]
  );

  const patientEmergencyContacts = useMemo(
    () =>
      emergencyContacts.filter((c) => !activePatient || c.patientId === activePatient.patientId),
    [emergencyContacts, activePatient]
  );

  const latestCareLog = useMemo(
    () => careLogs.find((l) => !activePatient || l.patientId === activePatient.patientId) || null,
    [careLogs, activePatient]
  );
  const latestLocation = useMemo(
    () =>
      locationRecords.find((r) => !activePatient || r.patientId === activePatient.patientId) || null,
    [locationRecords, activePatient]
  );

  const targetSteps = activePatient?.dailyStepTarget || userAccount?.dailyStepTarget || 5000;
  const progressPct = Math.min(100, Math.round((todayStats.steps / targetSteps) * 100));
  const weeklyData = useMemo(() => aggregateActivitiesByDate(patientActivities, 7), [patientActivities]);

  const handleQuickLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickError(null);
    const num = Number(quickSteps);
    if (!Number.isFinite(num) || num <= 0 || num > 100000) {
      setQuickError('Masukkan jumlah langkah antara 1 hingga 100.000.');
      return;
    }
    setSavingQuick(true);
    try {
      await logActivity({
        dateKey: todayKey,
        steps: num,
        durationMinutes: estimateDurationMinutes(num),
        activityType: 'walk',
        source: 'manual_input',
        validationStatus: 'verified_manual',
        notes: 'Catatan langkah cepat dari Beranda',
      });
      setQuickSteps('');
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'Gagal menyimpan langkah.');
    } finally {
      setSavingQuick(false);
    }
  };

  const handlePatientAddSteps = async (count: number) => {
    setPatientQuickFeedback(null);
    setQuickError(null);
    try {
      await logActivity({
        dateKey: todayKey,
        steps: count,
        durationMinutes: estimateDurationMinutes(count),
        activityType: 'walk',
        source: 'manual_input',
        validationStatus: 'verified_manual',
        notes: `Tambah cepat ${count} langkah dari Mode Pasien`,
      });
      setPatientQuickFeedback(`Bagus sekali! ${count.toLocaleString('id-ID')} langkah ditambahkan.`);
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'Gagal menyimpan langkah.');
    }
  };

  const handleSOS = async () => {
    setSosNotice(null);
    setQuickError(null);
    try {
      await triggerSOSAlert('Tombol SOS ditekan langsung dari Dashboard.');
      setSosNotice('Peringatan SOS telah dikirim ke keluarga dan caregiver.');
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'Gagal mengirim peringatan SOS.');
    }
  };

  // Dedicated Elderly / Dementia Patient Mode
  if (userAccount?.patientModeEnabled) {
    const doneCount = patientRoutines.filter(
      (r) => r.completedToday && r.lastCompletedDate === todayKey
    ).length;

    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="rounded-3xl bg-[#064E3B] text-white p-6 md:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <p className="text-sm font-semibold text-[#D1FAE5]">{getFormattedTodayIndo()}</p>
              <button
                type="button"
                onClick={() => {
                  setQuickError(null);
                  void updateUserPreferences({ patientModeEnabled: false }).catch((err) =>
                    setQuickError(formatReadableFirestoreError(err))
                  );
                }}
                className="text-xs underline text-emerald-100 hover:text-white"
              >
                Keluar Mode Pasien
              </button>
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white">
              {getGreetingIndo()}, {activePatient?.fullName || userAccount.displayName}
            </h1>
            <p className="text-lg text-emerald-100">
              Langkah hari ini:{' '}
              <strong className="font-mono-num text-white text-2xl">
                {todayStats.steps.toLocaleString('id-ID')}
              </strong>{' '}
              / {targetSteps.toLocaleString('id-ID')}
            </p>
          </div>
          <StepProgressRing steps={todayStats.steps} target={targetSteps} size={132} darkBg />
        </div>

        {/* 1-Tap Step Buttons for Seniors */}
        <div className="rounded-2xl bg-white border-2 border-slate-200 p-5 space-y-3">
          <p className="text-lg font-bold text-[#064E3B]">Baru Saja Berjalan? Ketuk untuk Catat:</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void handlePatientAddSteps(500)}
              className="rounded-xl bg-[#D1FAE5] hover:bg-[#10B981]/30 border-2 border-[#10B981] text-[#064E3B] py-4 px-5 text-xl font-extrabold min-h-[64px]"
            >
              + 500 Langkah (Jalan Singkat)
            </button>
            <button
              type="button"
              onClick={() => void handlePatientAddSteps(1000)}
              className="rounded-xl bg-[#064E3B] hover:bg-[#053f30] text-white py-4 px-5 text-xl font-extrabold min-h-[64px]"
            >
              + 1.000 Langkah (Jalan Santai)
            </button>
          </div>
          {patientQuickFeedback && (
            <p className="text-base font-bold text-[#064E3B]">{patientQuickFeedback}</p>
          )}
          {quickError && (
            <p className="text-base font-bold text-red-700">{quickError}</p>
          )}
        </div>

        {sosNotice && (
          <div className="rounded-2xl bg-red-600 text-white p-5 text-lg font-bold">
            {sosNotice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => void handleSOS()}
            className="rounded-2xl bg-red-600 hover:bg-red-700 text-white p-6 text-left transition-colors min-h-[120px] flex flex-col justify-between"
          >
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-8 h-8 shrink-0" />
              <span className="text-2xl font-extrabold">TOMBOL SOS DARURAT</span>
            </div>
            <p className="text-base text-red-100 mt-2">
              Ketuk di sini jika Anda butuh bantuan keluarga segera.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('daily-routine')}
            className="rounded-2xl bg-white border-2 border-[#064E3B] hover:bg-[#D1FAE5]/40 text-[#064E3B] p-6 text-left transition-colors min-h-[120px] flex flex-col justify-between"
          >
            <div className="flex items-center gap-3">
              <CalendarClock className="w-8 h-8 shrink-0" />
              <span className="text-2xl font-extrabold">Jadwal Hari Ini</span>
            </div>
            <p className="text-base text-[#334155] mt-2">
              {doneCount} dari {patientRoutines.length} jadwal sudah selesai.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('cognitive')}
            className="rounded-2xl bg-white border-2 border-slate-300 hover:bg-slate-50 text-[#064E3B] p-6 text-left transition-colors min-h-[120px] flex flex-col justify-between"
          >
            <div className="flex items-center gap-3">
              <Brain className="w-8 h-8 shrink-0" />
              <span className="text-2xl font-extrabold">Latihan Memori</span>
            </div>
            <p className="text-base text-[#334155] mt-2">
              Permainan kartu lembut dan pengenalan hari.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="rounded-2xl bg-white border-2 border-slate-300 hover:bg-slate-50 text-[#064E3B] p-6 text-left transition-colors min-h-[120px] flex flex-col justify-between"
          >
            <div className="flex items-center gap-3">
              <Bot className="w-8 h-8 shrink-0" />
              <span className="text-2xl font-extrabold">Tanya Asisten AI</span>
            </div>
            <p className="text-base text-[#334155] mt-2">
              Tanya informasi kesehatan dengan bahasa sederhana.
            </p>
          </button>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="text-2xl font-bold text-[#064E3B]">Checklist Makan, Minum & Obat</h2>
          {patientRoutines.length === 0 ? (
            <p className="text-base text-slate-600">
              Belum ada jadwal hari ini. Keluarga atau caregiver dapat menambahkan jadwal harian.
            </p>
          ) : (
            <div className="space-y-3">
              {patientRoutines.map((r) => {
                const done = r.completedToday && r.lastCompletedDate === todayKey;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setQuickError(null);
                      void toggleRoutineToday(r).catch((err) =>
                        setQuickError(formatReadableFirestoreError(err))
                      );
                    }}
                    className={`w-full flex items-center justify-between gap-4 rounded-xl border-2 p-4 text-left transition-colors min-h-[72px] ${
                      done
                        ? 'border-[#10B981] bg-[#D1FAE5]/50 text-[#064E3B]'
                        : 'border-slate-200 bg-white text-[#334155]'
                    }`}
                  >
                    <div>
                      <p className="text-lg font-bold">
                        <span className="font-mono-num mr-2">{r.scheduledTime}</span>
                        {r.title}
                      </p>
                      {r.instruction && <p className="text-sm text-slate-600 mt-0.5">{r.instruction}</p>}
                    </div>
                    <span className="text-base font-extrabold shrink-0">
                      {done ? 'Sudah Selesai' : 'Tandai Selesai'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {patientEmergencyContacts.length > 0 && (
          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            <h2 className="text-xl font-bold text-[#064E3B] mb-3">Telepon Keluarga Cepat</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {patientEmergencyContacts.slice(0, 2).map((c) => (
                <a
                  key={c.id}
                  href={sanitizeTelHref(c.phone)}
                  className="flex items-center justify-between rounded-xl border-2 border-slate-200 p-4 hover:bg-slate-50 min-h-[64px]"
                >
                  <div>
                    <p className="text-lg font-bold text-[#064E3B]">{c.name}</p>
                    <p className="text-sm text-slate-600">{c.relation}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-base font-bold text-[#064E3B]">
                    <PhoneCall className="w-5 h-5" />
                    Hubungi
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Standard Health + Care Dashboard
  return (
    <div className="space-y-6">
      {/* Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#064E3B]">{getFormattedTodayIndo()}</span>
          <span aria-hidden="true">·</span>
          <span>Profil aktif: <strong className="text-[#334155]">{activePatient?.fullName || userAccount?.displayName}</strong></span>
        </div>
        <button
          type="button"
          onClick={() => {
            setQuickError(null);
            void updateUserPreferences({ patientModeEnabled: true }).catch((err) =>
              setQuickError(formatReadableFirestoreError(err))
            );
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5]/40 min-h-[38px]"
        >
          <UserCheck className="w-4 h-4 text-[#10B981]" />
          Aktifkan Mode Pasien (Lansia)
        </button>
      </div>

      {quickError && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-800">
          {quickError}
        </div>
      )}

      {activeAlerts.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-red-900">
                {activeAlerts.length} Peringatan Aktif FitLife Care
              </p>
              <p className="text-xs text-red-700 mt-0.5">{activeAlerts[0].title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('emergency')}
            className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap min-h-[40px]"
          >
            Buka Pusat Darurat
          </button>
        </div>
      )}

      {/* Hero Summary Card with Step Ring */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 flex flex-col sm:flex-row items-start sm:items-center gap-6">
          <StepProgressRing steps={todayStats.steps} target={targetSteps} size={128} />
          <div className="space-y-2.5 flex-1">
            <p className="text-xs font-semibold text-[#064E3B]">
              {getGreetingIndo()}, {userAccount?.displayName}
            </p>
            <h1 className="text-2xl md:text-3xl font-extrabold text-[#064E3B] leading-tight">
              Sehat Dimulai dari Langkah Kecil
            </h1>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-3xl md:text-4xl font-extrabold text-[#064E3B] font-mono-num">
                {todayStats.steps.toLocaleString('id-ID')}
              </span>
              <span className="text-sm text-slate-500 font-mono-num">
                / {targetSteps.toLocaleString('id-ID')} target hari ini ({progressPct}%)
              </span>
            </div>
            <div className="pt-1 text-xs text-slate-500 flex flex-wrap items-center gap-2">
              <span>
                Sumber:{' '}
                <strong className="text-[#334155]">
                  {todayStats.latest ? sourceLabel(todayStats.latest.source) : 'Belum ada catatan'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Pembaruan:{' '}
                <strong className="text-[#334155]">
                  {todayStats.latest ? formatTimestamp(todayStats.latest.updatedAt) : '-'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Status:{' '}
                <strong className="text-[#064E3B]">
                  {todayStats.latest ? validationLabel(todayStats.latest.validationStatus) : 'Menunggu Data'}
                </strong>
              </span>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleQuickLog(e)}
          className="lg:col-span-4 rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-3"
        >
          <label htmlFor="quick-steps" className="block text-xs font-bold text-[#064E3B]">
            Catat Langkah Cepat (Manual)
          </label>
          <div className="flex items-center gap-2">
            <input
              id="quick-steps"
              type="number"
              min={1}
              max={100000}
              value={quickSteps}
              onChange={(e) => setQuickSteps(e.target.value)}
              placeholder="Jumlah langkah"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-num min-h-[44px]"
            />
            <button
              type="submit"
              disabled={savingQuick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#053f30] min-h-[44px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {savingQuick ? 'Simpan...' : 'Simpan'}
            </button>
          </div>
          {quickError && <p className="text-xs text-red-700">{quickError}</p>}
          <p className="text-[11px] text-slate-500">
            Tersimpan dengan waktu pembaruan dan status terverifikasi manual.
          </p>
        </form>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Estimasi Jarak',
            value: `${todayStats.distanceKm.toLocaleString('id-ID')} km`,
            sub: 'Panjang langkah dari tinggi badan',
            icon: Footprints,
          },
          {
            label: 'Estimasi Kalori',
            value: `${todayStats.caloriesKcal.toLocaleString('id-ID')} kkal`,
            sub: 'Dihitung dari berat badan profil',
            icon: Flame,
          },
          {
            label: 'Durasi Aktivitas',
            value: `${todayStats.durationMinutes} menit`,
            sub: 'Akumulasi sesi berjalan hari ini',
            icon: Clock,
          },
          {
            label: 'Jadwal Care Hari Ini',
            value: `${patientRoutines.filter((r) => r.completedToday && r.lastCompletedDate === todayKey).length}/${patientRoutines.length}`,
            sub: 'Makan, minum & obat dokter',
            icon: CalendarClock,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-xl bg-white border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">{kpi.label}</span>
                <Icon className="w-4 h-4 text-[#10B981]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#064E3B] font-mono-num">{kpi.value}</p>
              <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Chart + Today Care Routines */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ActivityChart
            data={weeklyData}
            targetSteps={targetSteps}
            title="Perkembangan Langkah 7 Hari Terakhir"
          />
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-bold text-[#064E3B]">Jadwal Perawatan Hari Ini</h3>
              <button
                type="button"
                onClick={() => onNavigate('daily-routine')}
                className="text-xs font-semibold text-[#064E3B] hover:underline"
              >
                Kelola
              </button>
            </div>
            {patientRoutines.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-500">Belum ada jadwal harian.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('daily-routine')}
                  className="mt-3 rounded-lg bg-[#D1FAE5] px-4 py-2 text-xs font-semibold text-[#064E3B]"
                >
                  Tambah Jadwal Pertama
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {patientRoutines.slice(0, 5).map((r) => {
                  const done = r.completedToday && r.lastCompletedDate === todayKey;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setQuickError(null);
                        void toggleRoutineToday(r).catch((err) =>
                          setQuickError(formatReadableFirestoreError(err))
                        );
                      }}
                      className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-left hover:bg-slate-50 min-h-[48px]"
                    >
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold truncate ${done ? 'line-through text-slate-400' : 'text-[#334155]'}`}>
                          <span className="font-mono-num mr-2 text-xs text-slate-500">{r.scheduledTime}</span>
                          {r.title}
                        </p>
                      </div>
                      <CheckCircle2
                        className={`w-5 h-5 shrink-0 ${done ? 'text-[#10B981]' : 'text-slate-300'}`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[40px]"
            >
              <Bot className="w-4 h-4" />
              AI Assistant
            </button>
            <button
              type="button"
              onClick={() => onNavigate('caregiver-dashboard')}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[40px]"
            >
              <BookOpen className="w-4 h-4" />
              Caregiver Hub
            </button>
          </div>
        </div>
      </div>

      {/* FitLife Care Quick Snapshot */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div>
          <p className="text-xs font-semibold text-[#064E3B]">Ringkasan FitLife Care</p>
          <p className="mt-1 text-sm font-bold text-[#334155]">
            {latestCareLog
              ? `Suasana hati terakhir: ${moodLabel(latestCareLog.mood)} (${latestCareLog.dateKey})`
              : 'Belum ada catatan Care Journal'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {latestCareLog ? latestCareLog.summary.slice(0, 90) : 'Catat kondisi harian untuk koordinasi keluarga.'}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#064E3B]">Lokasi & Safe Zone</p>
          <p className="mt-1 text-sm font-bold text-[#334155]">
            {latestLocation
              ? latestLocation.insideSafeZone
                ? 'Check-in terakhir di dalam Safe Zone'
                : 'Check-in terakhir di luar Safe Zone'
              : 'Belum ada check-in GPS'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {latestLocation ? formatTimestamp(latestLocation.createdAt) : 'Bagikan lokasi hanya saat diperlukan.'}
          </p>
        </div>

        <div className="flex flex-wrap md:justify-end gap-2">
          <button
            type="button"
            onClick={() => onNavigate('care-journal')}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[40px]"
          >
            Care Journal
          </button>
          <button
            type="button"
            onClick={() => onNavigate('gps-tracking')}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[40px]"
          >
            Cek GPS
          </button>
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="rounded-lg bg-[#D1FAE5] px-3.5 py-2 text-xs font-bold text-[#064E3B] hover:bg-[#10B981]/30 min-h-[40px]"
          >
            Laporan Dokter
          </button>
        </div>
      </div>
    </div>
  );
};

export const ActivityMonitoringPage: React.FC<{ onNavigate?: (r: AppRoute) => void }> = ({
  onNavigate,
}) => {
  const { userAccount, activePatient, activities, logActivity, deleteActivity, updateUserPreferences } =
    useFitLife();
  const todayKey = getTodayDateKey();

  const [dateKey, setDateKey] = useState(todayKey);
  const [steps, setSteps] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [activityType, setActivityType] = useState<ActivityType>('walk');
  const [validationStatus, setValidationStatus] = useState<ValidationStatus>('verified_manual');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Persistent Walking Session Timer across route changes in sessionStorage
  const [timerRunning, setTimerRunning] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('fitlife_timer_running') === '1';
    } catch {
      return false;
    }
  });
  const [elapsedSec, setElapsedSec] = useState<number>(() => {
    try {
      const base = Number(sessionStorage.getItem('fitlife_timer_base') || '0');
      const startedAt = Number(sessionStorage.getItem('fitlife_timer_started') || '0');
      if (sessionStorage.getItem('fitlife_timer_running') === '1' && startedAt > 0) {
        return base + Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
      }
      return base;
    } catch {
      return 0;
    }
  });
  const [sessionSteps, setSessionSteps] = useState('');
  const [sessionType, setSessionType] = useState<ActivityType>('walk');

  // Health Connect / Apple HealthKit Import with preview validation
  const [bridgeProvider, setBridgeProvider] = useState<HealthBridgeProvider>(
    userAccount?.healthBridgeProvider && userAccount.healthBridgeProvider !== 'none'
      ? userAccount.healthBridgeProvider
      : 'health_connect'
  );
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      try {
        const base = Number(sessionStorage.getItem('fitlife_timer_base') || '0');
        const startedAt = Number(sessionStorage.getItem('fitlife_timer_started') || '0');
        if (startedAt > 0) {
          setElapsedSec(base + Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
        } else {
          setElapsedSec((s) => s + 1);
        }
      } catch {
        setElapsedSec((s) => s + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const toggleTimer = () => {
    try {
      if (timerRunning) {
        sessionStorage.setItem('fitlife_timer_base', String(elapsedSec));
        sessionStorage.setItem('fitlife_timer_running', '0');
        sessionStorage.removeItem('fitlife_timer_started');
        setTimerRunning(false);
      } else {
        sessionStorage.setItem('fitlife_timer_base', String(elapsedSec));
        sessionStorage.setItem('fitlife_timer_started', String(Date.now()));
        sessionStorage.setItem('fitlife_timer_running', '1');
        setTimerRunning(true);
      }
    } catch {
      setTimerRunning((r) => !r);
    }
  };

  const resetTimer = () => {
    try {
      sessionStorage.removeItem('fitlife_timer_base');
      sessionStorage.removeItem('fitlife_timer_started');
      sessionStorage.removeItem('fitlife_timer_running');
    } catch {
      // ignore
    }
    setTimerRunning(false);
    setElapsedSec(0);
  };

  const todayPatientActivities = useMemo(
    () =>
      activities
        .filter((a) => (!activePatient || a.patientId === activePatient.patientId) && a.dateKey === todayKey),
    [activities, activePatient, todayKey]
  );

  const todaySummary = useMemo(() => {
    const totalSteps = todayPatientActivities.reduce((s, a) => s + a.steps, 0);
    const totalDistance = Number(todayPatientActivities.reduce((s, a) => s + a.distanceKm, 0).toFixed(2));
    const totalCalories = todayPatientActivities.reduce((s, a) => s + a.caloriesKcal, 0);
    const totalMinutes = todayPatientActivities.reduce((s, a) => s + a.durationMinutes, 0);
    const target = activePatient?.dailyStepTarget || userAccount?.dailyStepTarget || 5000;
    const pct = Math.min(100, Math.round((totalSteps / Math.max(1, target)) * 100));
    return { totalSteps, totalDistance, totalCalories, totalMinutes, target, pct };
  }, [todayPatientActivities, activePatient, userAccount]);

  const numericSteps = Number(steps) || 0;
  const previewDistance = estimateDistanceKm(numericSteps, userAccount?.heightCm || 165);
  const previewCalories = estimateCaloriesKcal(numericSteps, userAccount?.weightKg || 65);
  const previewDuration = Number(durationMinutes) || estimateDurationMinutes(numericSteps);
  const previewCadence =
    numericSteps > 0 && previewDuration > 0 ? Math.round(numericSteps / previewDuration) : 0;

  const parsedImportPreview = useMemo(() => {
    if (!importText.trim()) return { rows: [], parseError: null as string | null };
    try {
      const selected = bridgeProvider === 'none' ? 'health_connect' : bridgeProvider;
      const rows = parseHealthBridgeExport(importText, selected);
      return { rows, parseError: null as string | null };
    } catch (err) {
      return {
        rows: [],
        parseError: err instanceof Error ? err.message : 'Format impor tidak dikenali.',
      };
    }
  }, [importText, bridgeProvider]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const val = Number(steps);
    if (!Number.isFinite(val) || val <= 0 || val > 200000) {
      setError('Jumlah langkah harus antara 1 dan 200.000.');
      return;
    }
    setSaving(true);
    try {
      await logActivity({
        dateKey,
        steps: val,
        durationMinutes: previewDuration,
        activityType,
        source: 'manual_input',
        validationStatus,
        notes,
      });
      setSteps('');
      setDurationMinutes('');
      setNotes('');
      setFeedback(
        `Catatan aktivitas (${val.toLocaleString('id-ID')} langkah) disimpan dengan status ${validationLabel(validationStatus)}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan aktivitas.');
    } finally {
      setSaving(false);
    }
  };

  const handleFinishSession = async () => {
    setError(null);
    setFeedback(null);
    const val = Number(sessionSteps);
    if (!Number.isFinite(val) || val <= 0) {
      setError('Masukkan perkiraan atau hasil penghitung langkah selama sesi berjalan.');
      return;
    }
    const mins = Math.max(1, Math.round(elapsedSec / 60));
    setSaving(true);
    try {
      await logActivity({
        dateKey: getTodayDateKey(),
        steps: val,
        durationMinutes: mins,
        activityType: sessionType,
        source: 'session_timer',
        validationStatus: 'verified_manual',
        notes: `Sesi aktivitas terukur selama ${mins} menit`,
      });
      resetTimer();
      setSessionSteps('');
      setFeedback('Sesi aktivitas selesai dan tersimpan dengan sumber Timer Sesi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan sesi.');
    } finally {
      setSaving(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportText(text);
  };

  const handleImportSubmit = async () => {
    setError(null);
    setFeedback(null);
    const selectedProvider =
      bridgeProvider === 'none' ? 'health_connect' : bridgeProvider;
    setImporting(true);
    try {
      const rows = parseHealthBridgeExport(importText, selectedProvider);
      let reviewCount = 0;
      for (const row of rows) {
        const needsReview = row.steps === 0 || row.steps > 35000;
        if (needsReview) reviewCount++;
        await logActivity({
          dateKey: row.dateKey,
          steps: row.steps,
          durationMinutes: row.durationMinutes,
          activityType: 'imported_sync',
          source:
            selectedProvider === 'apple_healthkit'
              ? 'apple_healthkit_import'
              : 'health_connect_import',
          validationStatus: needsReview ? 'needs_review' : 'imported_verified',
          notes: row.notes,
        });
      }
      await updateUserPreferences({ healthBridgeProvider: selectedProvider });
      setImportText('');
      setFeedback(
        reviewCount > 0
          ? `${rows.length} catatan diimpor (${reviewCount} entri ditandai Perlu Tinjauan karena nilai ekstrem/nol).`
          : `${rows.length} catatan langkah berhasil diimpor dan divalidasi.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses data impor.');
    } finally {
      setImporting(false);
    }
  };

  const downloadSampleJson = () => {
    const sample = JSON.stringify(
      [{ dateKey: getTodayDateKey(), steps: 3250, durationMinutes: 35 }],
      null,
      2
    );
    const blob = new Blob([sample], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fitlife-health-import-sample.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadSampleCsv = () => {
    const sample = `date,steps,durationMinutes\n${getTodayDateKey()},3250,35\n${getDateKeyDaysAgo(1)},4100,44\n`;
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fitlife-health-import-sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');
  const sessionNumeric = Number(sessionSteps) || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Activity Monitoring</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pantau aktivitas harian dengan sumber data, waktu pembaruan, dan status validasi yang jelas tanpa data sensor palsu.
          </p>
        </div>
        {onNavigate && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[40px]"
            >
              Riwayat Lengkap
            </button>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="rounded-xl bg-[#D1FAE5] px-3.5 py-2 text-xs font-bold text-[#064E3B] hover:bg-[#10B981]/30 min-h-[40px]"
            >
              Lihat Analisis
            </button>
          </div>
        )}
      </div>

      {/* Live Today Activity Monitoring Summary */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#064E3B]">
              Pemantauan Hari Ini · {activePatient?.fullName || userAccount?.displayName}
            </p>
            <p className="text-xs text-slate-500">
              {todayPatientActivities.length} catatan tersimpan pada {todayKey}
            </p>
          </div>
          <span className="text-xs font-bold font-mono-num text-[#064E3B] bg-[#D1FAE5]/70 px-3 py-1 rounded-lg">
            {todaySummary.pct}% dari target {todaySummary.target.toLocaleString('id-ID')} langkah
          </span>
        </div>

        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#10B981] transition-all duration-500"
            style={{ width: `${todaySummary.pct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-100 p-3.5">
            <p className="text-[11px] text-slate-500">Langkah Hari Ini</p>
            <p className="mt-1 text-xl font-extrabold text-[#064E3B] font-mono-num">
              {todaySummary.totalSteps.toLocaleString('id-ID')}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-100 p-3.5">
            <p className="text-[11px] text-slate-500">Estimasi Jarak</p>
            <p className="mt-1 text-xl font-extrabold text-[#064E3B] font-mono-num">
              {todaySummary.totalDistance} km
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-100 p-3.5">
            <p className="text-[11px] text-slate-500">Estimasi Kalori</p>
            <p className="mt-1 text-xl font-extrabold text-[#064E3B] font-mono-num">
              {todaySummary.totalCalories.toLocaleString('id-ID')} kkal
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-100 p-3.5">
            <p className="text-[11px] text-slate-500">Durasi Terukur</p>
            <p className="mt-1 text-xl font-extrabold text-[#064E3B] font-mono-num">
              {todaySummary.totalMinutes} mnt
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/30 p-4 text-sm text-[#064E3B] font-medium">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Manual Input */}
        <form onSubmit={(e) => void handleManualSubmit(e)} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#064E3B]">
            <Footprints className="w-5 h-5" />
            <h2 className="text-lg font-bold">Input Aktivitas Manual</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Jenis Aktivitas</label>
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as ActivityType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white min-h-[42px]"
              >
                <option value="walk">Jalan Santai</option>
                <option value="light_exercise">Senam / Latihan Ringan</option>
                <option value="daily_mobility">Mobilitas Harian di Rumah</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Status Validasi</label>
              <select
                value={validationStatus}
                onChange={(e) => setValidationStatus(e.target.value as ValidationStatus)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white min-h-[42px]"
              >
                <option value="verified_manual">Terverifikasi Manual</option>
                <option value="needs_review">Perlu Tinjauan</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-[#334155]">Jumlah Langkah</label>
              <div className="flex items-center gap-1.5">
                {[500, 1000, 2500, 5000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSteps(String((Number(steps) || 0) + preset))}
                    className="rounded-md bg-slate-100 hover:bg-[#D1FAE5] px-2 py-1 text-[11px] font-mono-num font-semibold text-[#064E3B]"
                  >
                    +{preset.toLocaleString('id-ID')}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="number"
                required
                min={1}
                max={200000}
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
                placeholder="Contoh: 2500"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
              <input
                type="number"
                min={1}
                max={1440}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                placeholder="Durasi menit (otomatis ~95 lkh/mnt)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 text-xs text-slate-600 flex flex-wrap gap-4">
            <span>Estimasi Jarak: <strong className="font-mono-num text-[#064E3B]">{previewDistance} km</strong></span>
            <span>Estimasi Kalori: <strong className="font-mono-num text-[#064E3B]">{previewCalories} kkal</strong></span>
            <span>Durasi: <strong className="font-mono-num text-[#064E3B]">{numericSteps > 0 ? previewDuration : 0} mnt</strong></span>
            {previewCadence > 0 && (
              <span>Ritme: <strong className="font-mono-num text-[#064E3B]">{previewCadence} lkh/mnt</strong></span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Catatan (opsional)</label>
            <input
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Jalan pagi di halaman bersama keluarga"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[42px]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#064E3B] py-3 text-sm font-semibold text-white hover:bg-[#053f30] min-h-[48px] disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Catatan Langkah'}
          </button>
        </form>

        {/* Session Timer */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#064E3B]">
                <Clock className="w-5 h-5" />
                <h2 className="text-lg font-bold">Pengatur Waktu Sesi Jalan</h2>
              </div>
              <select
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value as ActivityType)}
                aria-label="Jenis sesi aktivitas"
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="walk">Jalan Santai</option>
                <option value="light_exercise">Senam Ringan</option>
                <option value="daily_mobility">Mobilitas</option>
              </select>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Ukur durasi berjalan secara langsung (tetap berjalan selama sesi tab aktif), lalu masukkan langkah dari jam atau pedometer Anda setelah selesai.
            </p>

            <div className="mt-5 rounded-2xl bg-[#F8FAFC] border border-slate-200 py-7 text-center">
              <p className="text-5xl font-extrabold text-[#064E3B] font-mono-num">
                {mins}:{secs}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {timerRunning ? 'Sesi berjalan sedang berlangsung...' : elapsedSec > 0 ? 'Sesi dijeda' : 'Siap memulai sesi'}
              </p>
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={toggleTimer}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white min-h-[44px]"
                >
                  {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {timerRunning ? 'Jeda' : elapsedSec > 0 ? 'Lanjutkan' : 'Mulai Jalan'}
                </button>
                <button
                  type="button"
                  onClick={resetTimer}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-[#334155] min-h-[44px]"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#334155]">
                Langkah Terukur Selama Sesi
              </label>
              <div className="flex items-center gap-1.5">
                {[250, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSessionSteps(String((Number(sessionSteps) || 0) + preset))}
                    className="rounded-md bg-slate-100 hover:bg-[#D1FAE5] px-2 py-0.5 text-[11px] font-mono-num font-semibold text-[#064E3B]"
                  >
                    +{preset}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                value={sessionSteps}
                onChange={(e) => setSessionSteps(e.target.value)}
                placeholder="Contoh: 1450"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[44px]"
              />
              <button
                type="button"
                disabled={saving || elapsedSec === 0}
                onClick={() => void handleFinishSession()}
                className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#064E3B] hover:bg-[#D1FAE5] disabled:opacity-50 min-h-[44px] whitespace-nowrap"
              >
                Simpan Sesi
              </button>
            </div>
            {sessionNumeric > 0 && (
              <p className="text-[11px] text-slate-500 font-mono-num">
                Estimasi sesi: {estimateDistanceKm(sessionNumeric, userAccount?.heightCm || 165)} km ·{' '}
                {estimateCaloriesKcal(sessionNumeric, userAccount?.weightKg || 65)} kkal
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Health Connect & Apple HealthKit Structured Import */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Smartphone className="w-5 h-5 text-[#064E3B] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-bold text-[#064E3B]">
                Integrasi & Impor Health Connect (Android) / Apple HealthKit (iOS)
              </h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed max-w-3xl">
                Browser web & PWA tidak dapat membaca sensor Health Connect atau Apple HealthKit secara otomatis di latar belakang. Ekspor riwayat langkah dari ponsel Anda lalu impor JSON/CSV di sini untuk menjaga keaslian sumber data.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadSampleJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[40px]"
            >
              <Download className="w-4 h-4" />
              Contoh JSON
            </button>
            <button
              type="button"
              onClick={downloadSampleCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[40px]"
            >
              <Download className="w-4 h-4" />
              Contoh CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Sumber Ekosistem Perangkat
            </label>
            <select
              value={bridgeProvider}
              onChange={(e) => setBridgeProvider(e.target.value as HealthBridgeProvider)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white min-h-[44px]"
            >
              <option value="health_connect">Android Health Connect</option>
              <option value="apple_healthkit">Apple HealthKit (iOS)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Unggah Berkas Ekspor (.json / .csv)
            </label>
            <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 cursor-pointer min-h-[44px]">
              <Upload className="w-4 h-4" />
              Pilih Berkas Ekspor
              <input type="file" accept=".json,.csv,.txt" onChange={(e) => void handleFileImport(e)} className="hidden" />
            </label>
          </div>
          <button
            type="button"
            disabled={importing || parsedImportPreview.rows.length === 0}
            onClick={() => void handleImportSubmit()}
            className="rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#053f30] disabled:opacity-50 min-h-[44px]"
          >
            {importing
              ? 'Memvalidasi & Mengimpor...'
              : parsedImportPreview.rows.length > 0
                ? `Impor ${parsedImportPreview.rows.length} Baris Tervalidasi`
                : 'Validasi & Impor Data'}
          </button>
        </div>

        <textarea
          rows={3}
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder='Tempel JSON [{"dateKey":"2026-12-02","steps":3200,"durationMinutes":35}] atau CSV: 2026-12-02,3200,35'
          className="w-full rounded-lg border border-slate-300 p-3 text-xs font-mono"
        />

        {parsedImportPreview.parseError && (
          <p className="text-xs text-red-700">{parsedImportPreview.parseError}</p>
        )}

        {parsedImportPreview.rows.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
            <p className="text-xs font-bold text-[#064E3B]">
              Pratinjau Validasi ({parsedImportPreview.rows.length} baris siap diimpor)
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-1.5 pr-3">Tanggal</th>
                    <th className="py-1.5 pr-3">Langkah</th>
                    <th className="py-1.5 pr-3">Durasi</th>
                    <th className="py-1.5">Status Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {parsedImportPreview.rows.slice(0, 6).map((r, idx) => {
                    const needsReview = r.steps === 0 || r.steps > 35000;
                    return (
                      <tr key={`${r.dateKey}-${idx}`}>
                        <td className="py-1.5 pr-3 font-mono-num">{r.dateKey}</td>
                        <td className="py-1.5 pr-3 font-mono-num font-bold text-[#064E3B]">
                          {r.steps.toLocaleString('id-ID')}
                        </td>
                        <td className="py-1.5 pr-3 font-mono-num">{r.durationMinutes} mnt</td>
                        <td className="py-1.5">
                          <span
                            className={`font-semibold ${
                              needsReview ? 'text-amber-700' : 'text-[#064E3B]'
                            }`}
                          >
                            {needsReview ? 'Perlu Tinjauan' : 'Terverifikasi Impor'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Today's Activity Log Feed */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#064E3B]">Catatan Aktivitas Hari Ini</h2>
            <p className="text-xs text-slate-500">
              Transparansi sumber, waktu pembaruan, dan status validasi untuk setiap sesi hari ini.
            </p>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-[#064E3B] hover:underline"
            >
              Buka Semua Riwayat →
            </button>
          )}
        </div>

        {todayPatientActivities.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            Belum ada aktivitas tercatat hari ini. Gunakan formulir di atas, timer sesi, atau impor berkas kesehatan Anda.
          </p>
        ) : (
          <div className="space-y-2.5">
            {todayPatientActivities.map((act) => (
              <div
                key={act.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-extrabold text-[#064E3B] font-mono-num">
                      {act.steps.toLocaleString('id-ID')} langkah
                    </span>
                    <span className="text-xs text-slate-500 font-mono-num">
                      · {act.distanceKm} km · {act.caloriesKcal} kkal · {act.durationMinutes} mnt
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold text-[#064E3B]">{sourceLabel(act.source)}</span>
                    {' · '}
                    <span
                      className={
                        act.validationStatus === 'needs_review'
                          ? 'font-semibold text-amber-700'
                          : 'font-semibold text-[#064E3B]'
                      }
                    >
                      {validationLabel(act.validationStatus)}
                    </span>
                    {' · '}
                    <span>{formatTimestamp(act.updatedAt)}</span>
                  </p>
                  {act.notes && <p className="text-xs text-slate-500">{act.notes}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    void deleteActivity(act.id).catch((err) =>
                      setError(formatReadableFirestoreError(err))
                    );
                  }}
                  aria-label="Hapus aktivitas hari ini"
                  className="p-2 text-slate-400 hover:text-red-600 min-h-[38px] min-w-[38px]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const ActivityHistoryPage: React.FC = () => {
  const { activePatient, activities, deleteActivity } = useFitLife();
  const [filterSource, setFilterSource] = useState<'all' | ActivitySource>('all');
  const [search, setSearch] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const rows = useMemo(() => {
    return activities
      .filter((a) => !activePatient || a.patientId === activePatient.patientId)
      .filter((a) => filterSource === 'all' || a.source === filterSource)
      .filter(
        (a) =>
          !search.trim() ||
          a.dateKey.includes(search.trim()) ||
          a.notes.toLowerCase().includes(search.trim().toLowerCase())
      )
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [activities, activePatient, filterSource, search]);

  const totals = useMemo(() => {
    const steps = rows.reduce((s, r) => s + r.steps, 0);
    const dist = Number(rows.reduce((s, r) => s + r.distanceKm, 0).toFixed(2));
    const kcal = rows.reduce((s, r) => s + r.caloriesKcal, 0);
    return { steps, dist, kcal };
  }, [rows]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Riwayat Langkah Harian</h1>
          <p className="mt-1 text-sm text-slate-600">
            Menampilkan seluruh aktivitas dengan sumber data, waktu pembaruan, dan status validasi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari tanggal atau catatan..."
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
          />
          <select
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value as 'all' | ActivitySource)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
          >
            <option value="all">Semua Sumber</option>
            <option value="manual_input">Input Manual</option>
            <option value="session_timer">Timer Sesi</option>
            <option value="health_connect_import">Impor Health Connect</option>
            <option value="apple_healthkit_import">Impor Apple HealthKit</option>
          </select>
        </div>
      </div>

      {deleteError && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
          {deleteError}
        </div>
      )}

      {/* Filtered Summary Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Total Langkah Terfilter</p>
          <p className="mt-1 text-xl font-bold text-[#064E3B] font-mono-num">
            {totals.steps.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Total Jarak</p>
          <p className="mt-1 text-xl font-bold text-[#064E3B] font-mono-num">{totals.dist} km</p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Jumlah Catatan</p>
          <p className="mt-1 text-xl font-bold text-[#064E3B] font-mono-num">{rows.length}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-12 text-center">
            <Activity className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="mt-3 text-sm font-medium text-slate-600">Belum ada riwayat aktivitas yang cocok.</p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {rows.map((row) => (
                <div key={row.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num font-bold text-sm text-[#064E3B]">{row.dateKey}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-extrabold text-base text-[#064E3B]">
                        {row.steps.toLocaleString('id-ID')} langkah
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          void deleteActivity(row.id).catch((err) =>
                            setDeleteError(formatReadableFirestoreError(err))
                          );
                        }}
                        aria-label="Hapus aktivitas"
                        className="p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 font-mono-num">
                    {row.distanceKm} km · {row.caloriesKcal} kkal · {row.durationMinutes} mnt
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {sourceLabel(row.source)} · {validationLabel(row.validationStatus)} · {formatTimestamp(row.updatedAt)}
                  </p>
                  {row.notes && <p className="text-xs text-[#334155]">{row.notes}</p>}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4 text-right">Langkah</th>
                    <th className="py-3 px-4 text-right">Jarak</th>
                    <th className="py-3 px-4 text-right">Kalori</th>
                    <th className="py-3 px-4 text-right">Durasi</th>
                    <th className="py-3 px-4">Sumber & Validasi</th>
                    <th className="py-3 px-4">Diperbarui</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-num font-medium text-[#064E3B] whitespace-nowrap">
                        {row.dateKey}
                        {row.notes && (
                          <p className="text-xs font-sans font-normal text-slate-500 max-w-[200px] truncate">
                            {row.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-[#064E3B]">
                        {row.steps.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num">{row.distanceKm} km</td>
                      <td className="py-3 px-4 text-right font-mono-num">{row.caloriesKcal} kkal</td>
                      <td className="py-3 px-4 text-right font-mono-num">{row.durationMinutes} mnt</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {sourceLabel(row.source)} · {validationLabel(row.validationStatus)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatTimestamp(row.updatedAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            void deleteActivity(row.id).catch((err) =>
                              setDeleteError(formatReadableFirestoreError(err))
                            );
                          }}
                          aria-label="Hapus aktivitas"
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

function activityTypeLabel(t: ActivityType): string {
  switch (t) {
    case 'walk':
      return 'Jalan Kaki';
    case 'light_exercise':
      return 'Olahraga Ringan';
    case 'daily_mobility':
      return 'Mobilitas Harian';
    case 'imported_sync':
      return 'Sinkronisasi Impor';
  }
}

export const AnalyticsPage: React.FC<{ onNavigate?: (r: AppRoute) => void }> = ({ onNavigate }) => {
  const { userAccount, activePatient, activities } = useFitLife();
  const [period, setPeriod] = useState<7 | 14 | 30>(7);
  const [metric, setMetric] = useState<ChartMetric>('steps');
  const [showOnlyActiveDays, setShowOnlyActiveDays] = useState(false);

  const patientActivities = useMemo(
    () => activities.filter((a) => !activePatient || a.patientId === activePatient.patientId),
    [activities, activePatient]
  );

  const chartData = useMemo(
    () => aggregateActivitiesByDate(patientActivities, period),
    [patientActivities, period]
  );

  const target = activePatient?.dailyStepTarget || userAccount?.dailyStepTarget || 5000;
  const heightCm = userAccount?.heightCm || 165;
  const weightKg = userAccount?.weightKg || 65;

  const summary = useMemo(() => {
    const periodStart = chartData[0]?.dateKey || '';
    const periodEnd = chartData[chartData.length - 1]?.dateKey || '';

    const periodEntries = patientActivities.filter(
      (a) => a.dateKey >= periodStart && a.dateKey <= periodEnd
    );

    const totalSteps = chartData.reduce((s, d) => s + d.steps, 0);
    const totalDistance = Number(chartData.reduce((s, d) => s + d.distanceKm, 0).toFixed(2));
    const totalCalories = chartData.reduce((s, d) => s + d.caloriesKcal, 0);
    const totalDuration = chartData.reduce((s, d) => s + d.durationMinutes, 0);
    const activeDays = chartData.filter((d) => d.steps > 0).length;
    const targetMetDays = chartData.filter((d) => d.steps >= target).length;
    const targetCompletionPct = Math.round((targetMetDays / period) * 100);
    const avgStepsActive = activeDays > 0 ? Math.round(totalSteps / activeDays) : 0;
    const avgStepsAll = Math.round(totalSteps / period);
    const avgCadence = totalDuration > 0 ? Math.round(totalSteps / totalDuration) : 0;

    // Best day in selected period
    let bestDay: (typeof chartData)[number] | null = null;
    for (const d of chartData) {
      if (d.steps > 0 && (!bestDay || d.steps > bestDay.steps)) {
        bestDay = d;
      }
    }

    // Active day streak ending today (or yesterday if today has no logged entry yet)
    const todayHasSteps = (chartData[chartData.length - 1]?.steps || 0) > 0;
    let activeStreak = 0;
    for (let i = chartData.length - (todayHasSteps ? 1 : 2); i >= 0; i--) {
      if (chartData[i].steps > 0) {
        activeStreak += 1;
      } else {
        break;
      }
    }

    // Previous equal-length period comparison
    const prevStart = getDateKeyDaysAgo(period * 2 - 1);
    const prevEnd = getDateKeyDaysAgo(period);
    const prevEntries = patientActivities.filter(
      (a) => a.dateKey >= prevStart && a.dateKey <= prevEnd
    );
    const prevSteps = prevEntries.reduce((s, a) => s + a.steps, 0);
    const deltaPct =
      prevSteps > 0 ? Math.round(((totalSteps - prevSteps) / prevSteps) * 100) : null;

    // Source breakdown (steps + session count)
    const sourceStats: Record<ActivitySource, { steps: number; count: number }> = {
      manual_input: { steps: 0, count: 0 },
      session_timer: { steps: 0, count: 0 },
      health_connect_import: { steps: 0, count: 0 },
      apple_healthkit_import: { steps: 0, count: 0 },
    };

    // Activity type breakdown
    const typeStats: Record<ActivityType, { steps: number; count: number }> = {
      walk: { steps: 0, count: 0 },
      light_exercise: { steps: 0, count: 0 },
      daily_mobility: { steps: 0, count: 0 },
      imported_sync: { steps: 0, count: 0 },
    };

    // Validation status breakdown
    const validationStats: Record<ValidationStatus, { steps: number; count: number }> = {
      verified_manual: { steps: 0, count: 0 },
      imported_verified: { steps: 0, count: 0 },
      needs_review: { steps: 0, count: 0 },
    };

    const entriesPerDate = new Map<string, number>();

    for (const a of periodEntries) {
      sourceStats[a.source].steps += a.steps;
      sourceStats[a.source].count += 1;

      typeStats[a.activityType].steps += a.steps;
      typeStats[a.activityType].count += 1;

      validationStats[a.validationStatus].steps += a.steps;
      validationStats[a.validationStatus].count += 1;

      entriesPerDate.set(a.dateKey, (entriesPerDate.get(a.dateKey) || 0) + 1);
    }

    return {
      periodStart,
      periodEnd,
      entryCount: periodEntries.length,
      totalSteps,
      totalDistance,
      totalCalories,
      totalDuration,
      activeDays,
      targetMetDays,
      targetCompletionPct,
      avgStepsActive,
      avgStepsAll,
      avgCadence,
      bestDay,
      activeStreak,
      todayHasSteps,
      prevSteps,
      deltaPct,
      sourceStats,
      typeStats,
      validationStats,
      entriesPerDate,
    };
  }, [chartData, patientActivities, period, target]);

  const dailyRows = useMemo(() => {
    const reversed = [...chartData].reverse();
    return showOnlyActiveDays ? reversed.filter((d) => d.steps > 0) : reversed;
  }, [chartData, showOnlyActiveDays]);

  const handleExportCsv = () => {
    const header = [
      'Tanggal',
      'Langkah',
      'Target_Harian',
      'Capaian_Target_Persen',
      'Jarak_km',
      'Kalori_kkal',
      'Durasi_Menit',
      'Ritme_Langkah_Per_Menit',
      'Jumlah_Sesi',
    ].join(',');

    const lines = [...chartData].reverse().map((d) => {
      const pct = target > 0 ? Math.round((d.steps / target) * 100) : 0;
      const cadence = d.durationMinutes > 0 ? Math.round(d.steps / d.durationMinutes) : 0;
      const sessions = summary.entriesPerDate.get(d.dateKey) || 0;
      return [
        d.dateKey,
        d.steps,
        target,
        pct,
        d.distanceKm.toFixed(2),
        d.caloriesKcal,
        d.durationMinutes,
        cadence,
        sessions,
      ].join(',');
    });

    const csvContent = [header, ...lines].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitlife-analytics-${period}hari-${getTodayDateKey()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chartTitle =
    period === 7
      ? 'Tren Aktivitas Mingguan (7 Hari)'
      : period === 14
        ? 'Tren Aktivitas 2 Minggu (14 Hari)'
        : 'Tren Aktivitas Bulanan (30 Hari)';

  const activeDurationHours = Math.floor(summary.totalDuration / 60);
  const activeDurationRemainder = summary.totalDuration % 60;

  return (
    <div className="space-y-6">
      {/* Header & Workspace Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Analytics Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Analisis mingguan dan bulanan untuk{' '}
            <span className="font-semibold text-[#064E3B]">
              {activePatient?.fullName || userAccount?.displayName || 'Pengguna'}
            </span>{' '}
            ·{' '}
            <span className="font-mono-num">
              {summary.periodStart} s/d {summary.periodEnd}
            </span>{' '}
            ·{' '}
            <span className="font-mono-num">{summary.entryCount} sesi tercatat</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
            role="tablist"
            aria-label="Rentang waktu analisis"
          >
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                role="tab"
                aria-selected={period === days}
                onClick={() => setPeriod(days)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                  period === days
                    ? 'bg-white text-[#064E3B] shadow-sm'
                    : 'text-slate-600 hover:text-[#064E3B]'
                }`}
              >
                {days === 7 ? '7 Hari' : days === 14 ? '14 Hari' : '30 Hari'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={summary.entryCount === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Download className="w-4 h-4" />
            Unduh CSV
          </button>

          {onNavigate && (
            <>
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.setItem(
                      'fitlife_ai_prefill',
                      `Bandingkan pola aktivitas ${period} hari terakhir saya dengan periode sebelumnya dan beri saran langkah ringan yang aman.`
                    );
                  } catch {
                    // ignore
                  }
                  onNavigate('assistant');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#10B981]/50 bg-[#D1FAE5]/40 px-4 py-2 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5] whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <Bot className="w-4 h-4" />
                Tanya AI Pola Ini
              </button>
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#053f30] whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <FileText className="w-4 h-4" />
                Laporan Kesehatan
              </button>
            </>
          )}
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Total Langkah ({period} hari)</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#064E3B] font-mono-num">
            {summary.totalSteps.toLocaleString('id-ID')}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 font-mono-num">
            {summary.deltaPct !== null ? (
              <span className={summary.deltaPct >= 0 ? 'font-semibold text-[#064E3B]' : 'font-semibold text-amber-700'}>
                {summary.deltaPct >= 0 ? '+' : ''}
                {summary.deltaPct}% vs {period} hari sebelumnya
              </span>
            ) : (
              <span>{summary.activeDays} dari {period} hari aktif</span>
            )}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Rata-rata Harian & Target</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#064E3B] font-mono-num">
            {summary.avgStepsActive.toLocaleString('id-ID')}{' '}
            <span className="text-xs font-normal text-slate-500">lkh/hari aktif</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-600 font-mono-num">
            {summary.targetMetDays}/{period} hari capai target ({summary.targetCompletionPct}%)
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Estimasi Jarak & Kalori</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#064E3B] font-mono-num">
            {summary.totalDistance.toFixed(2)} km
          </p>
          <p className="mt-1.5 text-xs text-slate-600 font-mono-num">
            {summary.totalCalories.toLocaleString('id-ID')} kkal · {heightCm} cm / {weightKg} kg
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Durasi & Ritme Berjalan</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#064E3B] font-mono-num">
            {activeDurationHours > 0
              ? `${activeDurationHours}j ${activeDurationRemainder}m`
              : `${summary.totalDuration} menit`}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 font-mono-num">
            {summary.avgCadence > 0
              ? `Rata-rata ritme ${summary.avgCadence} lkh/mnt`
              : 'Belum ada durasi aktivitas'}
          </p>
        </div>
      </div>

      {/* Interactive Multi-Metric Trend Chart */}
      <ActivityChart
        data={chartData}
        targetSteps={target}
        title={chartTitle}
        metric={metric}
        onMetricChange={setMetric}
        emptyActionLabel={onNavigate ? 'Catat Aktivitas Pertama' : undefined}
        onEmptyAction={onNavigate ? () => onNavigate('activity') : undefined}
      />

      {/* Analytical Breakdown Grid (Single-Elevation Panels, Hairline Dividers) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Target Consistency & Activity Types */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#064E3B]">Konsistensi Target & Jenis Aktivitas</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Ringkasan pencapaian target harian ({target.toLocaleString('id-ID')} langkah) dan komposisi aktivitas.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 border-y border-slate-100 py-4">
            <div>
              <p className="text-xs text-slate-500">Rangkaian Aktif</p>
              <p className="mt-1 text-lg font-bold text-[#064E3B] font-mono-num">
                {summary.activeStreak} hari
              </p>
              <p className="text-[11px] text-slate-500">
                {summary.todayHasSteps ? 'Termasuk hari ini' : 'Hingga kemarin'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Hari Puncak</p>
              <p className="mt-1 text-lg font-bold text-[#064E3B] font-mono-num">
                {summary.bestDay ? summary.bestDay.steps.toLocaleString('id-ID') : '0'}
              </p>
              <p className="text-[11px] text-slate-500 font-mono-num">
                {summary.bestDay ? summary.bestDay.dateKey : 'Belum ada'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Rata-rata Kalender</p>
              <p className="mt-1 text-lg font-bold text-[#064E3B] font-mono-num">
                {summary.avgStepsAll.toLocaleString('id-ID')}
              </p>
              <p className="text-[11px] text-slate-500">Semua {period} hari</p>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#334155]">Komposisi Jenis Aktivitas</h3>
            {(Object.keys(summary.typeStats) as ActivityType[]).map((typeKey) => {
              const stat = summary.typeStats[typeKey];
              const pct = summary.totalSteps > 0 ? Math.round((stat.steps / summary.totalSteps) * 100) : 0;
              return (
                <div key={typeKey} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#334155]">
                      {activityTypeLabel(typeKey)}{' '}
                      <span className="text-slate-400 font-mono-num">· {stat.count} sesi</span>
                    </span>
                    <span className="font-mono-num font-semibold text-[#064E3B]">
                      {stat.steps.toLocaleString('id-ID')} lkh ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#10B981] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Data Source Transparency & Validation Audit */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#064E3B]">Transparansi Sumber & Validasi</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Proporsi asal pencatatan data dan status verifikasi pada periode {period} hari.
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-semibold text-[#064E3B] hover:underline whitespace-nowrap shrink-0"
              >
                Lihat Riwayat →
              </button>
            )}
          </div>

          <div className="space-y-3 border-b border-slate-100 pb-4">
            {(Object.keys(summary.sourceStats) as ActivitySource[]).map((src) => {
              const stat = summary.sourceStats[src];
              const pct = summary.totalSteps > 0 ? Math.round((stat.steps / summary.totalSteps) * 100) : 0;
              return (
                <div key={src} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#334155]">
                      {sourceLabel(src)}{' '}
                      <span className="text-slate-400 font-mono-num">· {stat.count} catatan</span>
                    </span>
                    <span className="font-mono-num font-semibold text-[#064E3B]">
                      {stat.steps.toLocaleString('id-ID')} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#064E3B] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#334155]">Status Validasi Catatan</h3>
            <div className="divide-y divide-slate-100">
              {(Object.keys(summary.validationStats) as ValidationStatus[]).map((vStatus) => {
                const stat = summary.validationStats[vStatus];
                const isReview = vStatus === 'needs_review';
                return (
                  <div key={vStatus} className="py-2 flex items-center justify-between text-xs">
                    <span
                      className={`font-semibold ${
                        isReview && stat.count > 0 ? 'text-amber-700' : 'text-[#064E3B]'
                      }`}
                    >
                      {validationLabel(vStatus)}
                    </span>
                    <span className="font-mono-num text-slate-600">
                      {stat.count} catatan · {stat.steps.toLocaleString('id-ID')} langkah
                    </span>
                  </div>
                );
              })}
            </div>
            {summary.validationStats.needs_review.count > 0 && onNavigate && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="text-xs font-semibold text-amber-700 hover:underline"
                >
                  Tinjau {summary.validationStats.needs_review.count} catatan berstatus Perlu Tinjauan →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Daily Aggregated Breakdown Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#064E3B]">Rincian Harian ({period} Hari)</h2>
            <p className="text-xs text-slate-500">
              Agregasi langkah, target harian, jarak, kalori, durasi, dan ritme berjalan per tanggal.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={showOnlyActiveDays}
              onChange={(e) => setShowOnlyActiveDays(e.target.checked)}
              className="h-4 w-4 rounded accent-[#064E3B]"
            />
            Hanya tampilkan hari aktif
          </label>
        </div>

        {dailyRows.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Activity className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-600">
              Belum ada aktivitas yang tercatat pada rentang {period} hari terakhir.
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('activity')}
                className="inline-flex items-center justify-center rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#053f30] min-h-[40px]"
              >
                Catat Aktivitas Sekarang
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Compact List */}
            <div className="md:hidden divide-y divide-slate-100">
              {dailyRows.map((row) => {
                const pct = target > 0 ? Math.round((row.steps / target) * 100) : 0;
                const sessions = summary.entriesPerDate.get(row.dateKey) || 0;
                const cadence = row.durationMinutes > 0 ? Math.round(row.steps / row.durationMinutes) : 0;
                return (
                  <div key={row.dateKey} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num text-sm font-bold text-[#064E3B]">
                        {row.dateKey}
                      </span>
                      <span className="font-mono-num text-sm font-extrabold text-[#064E3B]">
                        {row.steps.toLocaleString('id-ID')} lkh ({pct}%)
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 font-mono-num">
                      {row.distanceKm.toFixed(2)} km · {row.caloriesKcal.toLocaleString('id-ID')} kkal ·{' '}
                      {row.durationMinutes} mnt{cadence > 0 ? ` · ${cadence} lkh/mnt` : ''} · {sessions} sesi
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Desktop High-Density Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 px-4">Tanggal</th>
                    <th className="py-2.5 px-4 text-right">Langkah</th>
                    <th className="py-2.5 px-4 text-right">Capaian Target</th>
                    <th className="py-2.5 px-4 text-right">Jarak</th>
                    <th className="py-2.5 px-4 text-right">Kalori</th>
                    <th className="py-2.5 px-4 text-right">Durasi</th>
                    <th className="py-2.5 px-4 text-right">Ritme</th>
                    <th className="py-2.5 px-4 text-right">Sesi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono-num text-xs">
                  {dailyRows.map((row) => {
                    const pct = target > 0 ? Math.round((row.steps / target) * 100) : 0;
                    const reached = row.steps >= target;
                    const sessions = summary.entriesPerDate.get(row.dateKey) || 0;
                    const cadence =
                      row.durationMinutes > 0 ? Math.round(row.steps / row.durationMinutes) : 0;
                    return (
                      <tr key={row.dateKey} className="hover:bg-slate-50/70 h-[40px]">
                        <td className="py-2 px-4 font-semibold text-[#064E3B] whitespace-nowrap">
                          {row.dateKey}
                        </td>
                        <td className="py-2 px-4 text-right font-bold text-[#064E3B]">
                          {row.steps.toLocaleString('id-ID')}
                        </td>
                        <td
                          className={`py-2 px-4 text-right font-semibold ${
                            reached
                              ? 'text-[#064E3B]'
                              : row.steps > 0
                                ? 'text-slate-700'
                                : 'text-slate-400'
                          }`}
                        >
                          {pct}%{reached ? ' · Tercapai' : ''}
                        </td>
                        <td className="py-2 px-4 text-right text-slate-700">
                          {row.distanceKm.toFixed(2)} km
                        </td>
                        <td className="py-2 px-4 text-right text-slate-700">
                          {row.caloriesKcal.toLocaleString('id-ID')} kkal
                        </td>
                        <td className="py-2 px-4 text-right text-slate-700">
                          {row.durationMinutes} mnt
                        </td>
                        <td className="py-2 px-4 text-right text-slate-600">
                          {cadence > 0 ? `${cadence} lkh/mnt` : '—'}
                        </td>
                        <td className="py-2 px-4 text-right text-slate-600">{sessions}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

interface ChatMsg {
  role: 'user' | 'model';
  text: string;
}

interface SuggestedRoutineItem {
  title: string;
  category: RoutineCategory;
  scheduledTime: string;
  instruction: string;
}

const ROUTINE_CAT_LABELS: Record<RoutineCategory, string> = {
  meal: 'Makan',
  hydration: 'Minum Air',
  medication: 'Obat (Instruksi Dokter)',
  movement: 'Aktivitas Ringan',
  cognitive: 'Stimulasi Kognitif',
};

const INITIAL_ASSISTANT_GREETING: ChatMsg = {
  role: 'model',
  text: 'Halo! Saya Asisten Kesehatan FitLife AI. Saya dapat membantu menjelaskan informasi kesehatan umum, merangkum & membandingkan pola aktivitas, menyusun rutinitas harian yang lembut, memberikan edukasi demensia/Alzheimer, atau menyiapkan poin konsultasi dokter. Saya bukan pengganti dokter dan tidak memberikan diagnosis atau mengubah dosis obat.',
};

export const AIAssistantPage: React.FC<{ onNavigate: (r: AppRoute) => void }> = ({ onNavigate }) => {
  const {
    userAccount,
    activePatient,
    myPermissionForActivePatient,
    activities,
    routines,
    careLogs,
    addCareRoutine,
  } = useFitLife();

  const [activeTab, setActiveTab] = useState<'chat' | 'routine'>('chat');
  const [messages, setMessages] = useState<ChatMsg[]>([INITIAL_ASSISTANT_GREETING]);
  const [input, setInput] = useState<string>(() => {
    try {
      const prefill = sessionStorage.getItem('fitlife_ai_prefill');
      if (prefill) {
        sessionStorage.removeItem('fitlife_ai_prefill');
        return prefill;
      }
    } catch {
      // ignore
    }
    return '';
  });
  const [includeContext, setIncludeContext] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Routine Builder AI State
  const [routineFocus, setRoutineFocus] = useState('Rutinitas harian seimbang untuk lansia');
  const [routinePreferences, setRoutinePreferences] = useState('');
  const [generatingRoutine, setGeneratingRoutine] = useState(false);
  const [routineOverview, setRoutineOverview] = useState<string | null>(null);
  const [suggestedRoutines, setSuggestedRoutines] = useState<SuggestedRoutineItem[]>([]);
  const [addedRoutineIndices, setAddedRoutineIndices] = useState<number[]>([]);
  const [addingAllRoutines, setAddingAllRoutines] = useState(false);

  const canUseAIForPatient =
    !activePatient ||
    activePatient.ownerId === userAccount?.uid ||
    (myPermissionForActivePatient?.canUseAI ?? false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const minimizedSummary = useMemo(() => {
    const patientActs = activities.filter(
      (a) => !activePatient || a.patientId === activePatient.patientId
    );
    const recent = aggregateActivitiesByDate(patientActs, 7);
    const total = recent.reduce((s, d) => s + d.steps, 0);
    const totalDist = Number(recent.reduce((s, d) => s + d.distanceKm, 0).toFixed(2));
    const totalKcal = recent.reduce((s, d) => s + d.caloriesKcal, 0);
    const totalMinutes = recent.reduce((s, d) => s + d.durationMinutes, 0);
    const activeDays = recent.filter((d) => d.steps > 0).length;

    const prevStart = getDateKeyDaysAgo(13);
    const prevEnd = getDateKeyDaysAgo(7);
    const previousTotalSteps = patientActs
      .filter((a) => a.dateKey >= prevStart && a.dateKey <= prevEnd)
      .reduce((s, a) => s + a.steps, 0);
    const weeklyTrendDeltaPercent =
      previousTotalSteps > 0
        ? Math.round(((total - previousTotalSteps) / previousTotalSteps) * 100)
        : undefined;

    const todayKey = getTodayDateKey();
    const ptRoutines = routines.filter((r) => !activePatient || r.patientId === activePatient.patientId);
    const ptCareLogs = careLogs.filter((l) => !activePatient || l.patientId === activePatient.patientId);
    const doneCount = ptRoutines.filter((r) => r.completedToday && r.lastCompletedDate === todayKey).length;
    const routinePct = ptRoutines.length > 0 ? Math.round((doneCount / ptRoutines.length) * 100) : 0;

    return {
      role: userAccount?.role || 'family',
      recentTotalSteps: total,
      recentAvgSteps: activeDays > 0 ? Math.round(total / activeDays) : 0,
      previousTotalSteps,
      ...(weeklyTrendDeltaPercent !== undefined ? { weeklyTrendDeltaPercent } : {}),
      recentDistanceKm: totalDist,
      recentCaloriesKcal: totalKcal,
      recentDurationMinutes: totalMinutes,
      activeDaysCount: activeDays,
      routineCompletionPercent: routinePct,
      recentMoodTrend: ptCareLogs.slice(0, 5).map((l) => l.mood),
      mobilityLevel: activePatient?.mobilityLevel || 'independent',
      targetSteps: activePatient?.dailyStepTarget || userAccount?.dailyStepTarget || 5000,
    };
  }, [activities, activePatient, routines, careLogs, userAccount]);

  const stopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  };

  const sendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;
    setError(null);

    if (!userAccount?.aiConsentGranted) {
      setError('Persetujuan AI belum diaktifkan. Aktifkan di halaman Privasi & Persetujuan terlebih dahulu.');
      return;
    }
    if (!canUseAIForPatient) {
      setError('Akun Anda belum memiliki izin Penggunaan AI untuk pasien aktif ini.');
      return;
    }

    const userMsg: ChatMsg = { role: 'user', text: textToSend.trim() };
    const priorHistory = messages.slice(-6);
    setMessages((prev) => [...prev, userMsg, { role: 'model', text: '' }]);
    setInput('');
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error('Sesi login tidak valid.');

      const resp = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          message: userMsg.text,
          consentGranted: userAccount.aiConsentGranted,
          includeContext,
          minimizedContext: includeContext ? minimizedSummary : undefined,
          history: priorHistory,
        }),
      });

      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok || !contentType.includes('text/event-stream') || !resp.body) {
        const errPayload = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errPayload.error || 'Gagal mendapatkan respons dari Gemini AI.');
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const evt of events) {
          const lines = evt.split('\n').filter((l) => l.startsWith('data: '));
          for (const line of lines) {
            const raw = line.slice(6).trim();
            if (!raw) continue;
            const parsed = JSON.parse(raw) as { delta?: string; done?: boolean; error?: string };
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.delta) {
              accumulated += parsed.delta;
              const snapshot = accumulated;
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = { role: 'model', text: snapshot };
                return copy;
              });
            }
          }
        }
      }

      if (!accumulated.trim()) {
        throw new Error('Respons AI kosong. Silakan coba kembali.');
      }
    } catch (err) {
      const isAborted = err instanceof DOMException && err.name === 'AbortError';
      if (isAborted) {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.role === 'model' && !last.text.trim()) {
            return prev.slice(0, -1);
          }
          return prev;
        });
      } else {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.role === 'model' && !last.text.trim()) {
            return prev.slice(0, -1);
          }
          return prev;
        });
        setError(err instanceof Error ? err.message : 'Terjadi kesalahan koneksi AI.');
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  };

  const handleGenerateRoutinePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!userAccount?.aiConsentGranted) {
      setError('Persetujuan AI belum diaktifkan. Aktifkan di halaman Privasi & Persetujuan terlebih dahulu.');
      return;
    }
    if (!canUseAIForPatient) {
      setError('Akun Anda belum memiliki izin Penggunaan AI untuk pasien aktif ini.');
      return;
    }

    setGeneratingRoutine(true);
    setAddedRoutineIndices([]);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error('Sesi login tidak valid.');

      const resp = await fetch('/api/ai/suggest-routine', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          consentGranted: userAccount.aiConsentGranted,
          focus: routineFocus,
          preferences: routinePreferences,
          minimizedContext: includeContext ? minimizedSummary : {},
        }),
      });

      const data = (await resp.json()) as {
        overview?: string;
        routines?: SuggestedRoutineItem[];
        error?: string;
      };
      if (!resp.ok || !data.routines) {
        throw new Error(data.error || 'Gagal menyusun rekomendasi rutinitas.');
      }
      setRoutineOverview(data.overview || null);
      setSuggestedRoutines(data.routines);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi Gemini AI.');
    } finally {
      setGeneratingRoutine(false);
    }
  };

  const handleAddSuggestedRoutine = async (item: SuggestedRoutineItem, index: number) => {
    if (addedRoutineIndices.includes(index)) return;
    await addCareRoutine(item);
    setAddedRoutineIndices((prev) => [...prev, index]);
  };

  const handleAddAllSuggestedRoutines = async () => {
    setAddingAllRoutines(true);
    try {
      for (let i = 0; i < suggestedRoutines.length; i++) {
        if (!addedRoutineIndices.includes(i)) {
          await addCareRoutine(suggestedRoutines[i]);
        }
      }
      setAddedRoutineIndices(suggestedRoutines.map((_, idx) => idx));
    } finally {
      setAddingAllRoutines(false);
    }
  };

  const quickPrompts = [
    'Rangkum & bandingkan pola langkah 7 hari terakhir dengan minggu sebelumnya.',
    'Bantu susun rutinitas pagi dan sore yang nyaman untuk lansia.',
    'Apa cara berkomunikasi yang tenang saat lansia dengan demensia merasa bingung?',
    'Buatkan daftar poin diskusi untuk konsultasi rutin ke dokter.',
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">AI Health Assistant</h1>
          <p className="mt-1 text-sm text-slate-600">
            Didukung Gemini AI melalui server aman dengan minimisasi data pribadi dan batasan klinis ketat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              onClick={() => setActiveTab('chat')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                activeTab === 'chat'
                  ? 'bg-white text-[#064E3B] shadow-sm'
                  : 'text-slate-600 hover:text-[#064E3B]'
              }`}
            >
              Percakapan Asisten
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'routine'}
              onClick={() => setActiveTab('routine')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                activeTab === 'routine'
                  ? 'bg-white text-[#064E3B] shadow-sm'
                  : 'text-slate-600 hover:text-[#064E3B]'
              }`}
            >
              Susun Rutinitas AI
            </button>
          </div>

          {!userAccount?.aiConsentGranted && (
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white min-h-[40px] whitespace-nowrap shrink-0"
            >
              Aktifkan Persetujuan AI
            </button>
          )}
        </div>
      </div>

      {!canUseAIForPatient && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
          Pemilik profil pasien belum mengaktifkan izin <strong>Gunakan AI</strong> untuk akun Anda. Minta pemilik profil mengaktifkannya di halaman Profil Pasien.
        </div>
      )}

      <div className="rounded-xl bg-[#D1FAE5]/40 border border-[#10B981]/30 p-4 text-xs text-[#064E3B] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="h-4 w-4 rounded accent-[#064E3B]"
            />
            Sertakan Ringkasan Aktivitas Anonim (Tanpa Nama, Email, atau Koordinat GPS)
          </label>
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className="text-xs font-semibold underline"
          >
            {showPreview ? 'Tutup Pratinjau Data' : 'Lihat Data yang Dikirim'}
          </button>
        </div>
        {showPreview && (
          <pre className="rounded-lg bg-white/80 border border-emerald-200 p-3 text-[11px] font-mono overflow-x-auto">
            {JSON.stringify(includeContext ? minimizedSummary : { contextIncluded: false }, null, 2)}
          </pre>
        )}
        <p className="text-[11px] text-slate-600">
          Batasan keamanan: AI tidak mendiagnosis penyakit, tidak menentukan stadium Alzheimer, tidak mengubah dosis obat, dan tidak menyimpulkan keamanan pasien dari GPS.
        </p>
      </div>

      {activeTab === 'chat' ? (
        <div className="rounded-2xl bg-white border border-slate-200 flex flex-col h-[560px] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 bg-[#F8FAFC] flex items-center justify-between text-xs">
            <span className="font-semibold text-[#064E3B]">Sesi Tanya Jawab Kesehatan & Pendampingan</span>
            {messages.length > 1 && !loading && (
              <button
                type="button"
                onClick={() => {
                  setMessages([INITIAL_ASSISTANT_GREETING]);
                  setError(null);
                }}
                className="text-xs font-medium text-slate-500 hover:text-[#064E3B]"
              >
                Mulai Percakapan Baru
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'model' && (
                  <div className="w-8 h-8 rounded-lg bg-[#D1FAE5] text-[#064E3B] flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-[#F8FAFC] border border-slate-200 text-[#334155]'
                  }`}
                >
                  <p>{m.text || (loading && idx === messages.length - 1 ? 'Menyusun jawaban...' : '')}</p>
                  {m.role === 'model' && idx > 0 && m.text.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(m.text);
                        setCopiedIdx(idx);
                        window.setTimeout(() => setCopiedIdx(null), 1500);
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#064E3B]"
                    >
                      {copiedIdx === idx ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedIdx === idx ? 'Disalin' : 'Salin jawaban'}
                    </button>
                  )}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-slate-200 p-3 bg-[#F8FAFC] space-y-3">
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => void sendMessage(qp)}
                  disabled={loading || !canUseAIForPatient}
                  className="text-left rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-[#064E3B] hover:bg-[#D1FAE5]/40 transition-colors disabled:opacity-50"
                >
                  {qp}
                </button>
              ))}
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
                {error}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Tulis pertanyaan kesehatan, perbandingan aktivitas, atau pendampingan..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm min-h-[44px]"
              />
              {loading ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-100 min-h-[44px]"
                >
                  <Pause className="w-4 h-4" />
                  Hentikan
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim() || !canUseAIForPatient}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#053f30] disabled:opacity-50 min-h-[44px]"
                >
                  <Send className="w-4 h-4" />
                  Kirim
                </button>
              )}
            </form>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={(e) => void handleGenerateRoutinePlan(e)}
            className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-[#064E3B]">Susun Jadwal Harian Otomatis</h2>
              <p className="mt-1 text-xs text-slate-600">
                Gemini AI menyusun usulan jadwal makan, hidrasi, aktivitas ringan, dan stimulasi kognitif yang bisa langsung disimpan ke Jadwal Harian.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Fokus Rutinitas</label>
              <select
                value={routineFocus}
                onChange={(e) => setRoutineFocus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white min-h-[44px]"
              >
                <option value="Rutinitas harian seimbang untuk lansia">Rutinitas harian seimbang untuk lansia</option>
                <option value="Fokus hidrasi, makan teratur, dan jalan pagi ringan">Fokus hidrasi, makan teratur & jalan pagi</option>
                <option value="Pendampingan tenang untuk pasien demensia & stimulasi memori">Pendampingan tenang demensia & stimulasi memori</option>
                <option value="Peningkatan konsistensi langkah harian bertahap">Peningkatan konsistensi langkah bertahap</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Preferensi atau Kebiasaan Khusus (Opsional, tanpa data PII)
              </label>
              <textarea
                rows={3}
                value={routinePreferences}
                onChange={(e) => setRoutinePreferences(e.target.value)}
                placeholder="Contoh: Biasa bangun pukul 06.00, suka jalan santai pagi 15 menit, istirahat siang pukul 13.00."
                className="w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={generatingRoutine || !canUseAIForPatient}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#064E3B] py-3 text-sm font-semibold text-white hover:bg-[#053f30] disabled:opacity-50 min-h-[44px]"
            >
              <Sparkles className="w-4 h-4" />
              {generatingRoutine ? 'Menyusun Rekomendasi...' : 'Buat Rekomendasi Rutinitas'}
            </button>
          </form>

          <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#064E3B]">Usulan Jadwal dari Gemini AI</h2>
                {routineOverview && <p className="mt-0.5 text-xs text-slate-600">{routineOverview}</p>}
              </div>
              {suggestedRoutines.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      addingAllRoutines || addedRoutineIndices.length === suggestedRoutines.length
                    }
                    onClick={() => void handleAddAllSuggestedRoutines()}
                    className="rounded-lg bg-[#10B981] px-3.5 py-2 text-xs font-bold text-[#064E3B] hover:bg-[#D1FAE5] disabled:opacity-50 min-h-[38px]"
                  >
                    {addedRoutineIndices.length === suggestedRoutines.length
                      ? 'Semua Sudah Ditambahkan'
                      : addingAllRoutines
                        ? 'Menyimpan...'
                        : 'Tambahkan Semua ke Jadwal'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('daily-routine')}
                    className="text-xs font-semibold text-[#064E3B] hover:underline"
                  >
                    Buka Jadwal Harian →
                  </button>
                </div>
              )}
            </div>

            {suggestedRoutines.length === 0 ? (
              <div className="py-12 px-4 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-slate-200">
                <CalendarClock className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="mt-3 text-sm font-semibold text-[#334155]">
                  Belum ada rancangan rutinitas yang dibuat
                </p>
                <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                  Pilih fokus rutinitas di sebelah kiri lalu klik Buat Rekomendasi Rutinitas. Pengingat obat hanya berupa penjadwalan umum sesuai resep dokter.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {suggestedRoutines.map((item, idx) => {
                  const added = addedRoutineIndices.includes(idx);
                  return (
                    <div
                      key={`${item.scheduledTime}-${item.title}-${idx}`}
                      className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-[#064E3B]">
                          <span className="font-mono-num mr-2">{item.scheduledTime}</span>
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-600">
                          <span className="font-semibold text-[#064E3B]">
                            {ROUTINE_CAT_LABELS[item.category]}
                          </span>
                          {item.instruction ? ` · ${item.instruction}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => void handleAddSuggestedRoutine(item, idx)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold min-h-[36px] ${
                          added
                            ? 'bg-[#D1FAE5] text-[#064E3B]'
                            : 'border border-slate-300 bg-white text-[#064E3B] hover:bg-slate-50'
                        }`}
                      >
                        {added ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        {added ? 'Tersimpan' : 'Tambah ke Jadwal'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const HealthReportPage: React.FC = () => {
  const {
    userAccount,
    activePatient,
    myPermissionForActivePatient,
    activities,
    routines,
    careLogs,
    careReports,
    saveCareReport,
  } = useFitLife();
  const [periodDays, setPeriodDays] = useState<7 | 30>(7);
  const [generating, setGenerating] = useState(false);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const access = computeCareAccess(
    activePatient,
    userAccount?.uid,
    myPermissionForActivePatient
  );
  const canUseAIForPatient = access.canUseAI;

  const patientActs = useMemo(
    () => activities.filter((a) => !activePatient || a.patientId === activePatient.patientId),
    [activities, activePatient]
  );

  const ptCareLogs = useMemo(
    () => careLogs.filter((l) => !activePatient || l.patientId === activePatient.patientId),
    [careLogs, activePatient]
  );

  const ptReports = useMemo(
    () => careReports.filter((rep) => !activePatient || rep.patientId === activePatient.patientId),
    [careReports, activePatient]
  );

  const periodData = useMemo(
    () => aggregateActivitiesByDate(patientActs, periodDays),
    [patientActs, periodDays]
  );

  const totalSteps = periodData.reduce((s, d) => s + d.steps, 0);
  const totalDistance = Number(periodData.reduce((s, d) => s + d.distanceKm, 0).toFixed(2));
  const totalCalories = periodData.reduce((s, d) => s + d.caloriesKcal, 0);
  const totalDuration = periodData.reduce((s, d) => s + d.durationMinutes, 0);
  const activeDays = periodData.filter((d) => d.steps > 0).length;

  const prevStart = getDateKeyDaysAgo(periodDays * 2 - 1);
  const prevEnd = getDateKeyDaysAgo(periodDays);
  const previousTotalSteps = patientActs
    .filter((a) => a.dateKey >= prevStart && a.dateKey <= prevEnd)
    .reduce((s, a) => s + a.steps, 0);
  const weeklyTrendDeltaPercent =
    previousTotalSteps > 0
      ? Math.round(((totalSteps - previousTotalSteps) / previousTotalSteps) * 100)
      : undefined;

  const todayKey = getTodayDateKey();
  const ptRoutines = routines.filter((r) => !activePatient || r.patientId === activePatient.patientId);
  const doneCount = ptRoutines.filter((r) => r.completedToday && r.lastCompletedDate === todayKey).length;
  const adherence = ptRoutines.length > 0 ? Math.round((doneCount / ptRoutines.length) * 100) : 0;
  const periodLabel = periodDays === 7 ? '7 Hari Terakhir' : '30 Hari Terakhir';

  const handleGenerateDoctorSummary = async () => {
    setError(null);
    if (!userAccount?.aiConsentGranted) {
      setError('Aktifkan persetujuan AI di halaman Privasi & Persetujuan terlebih dahulu.');
      return;
    }
    if (!canUseAIForPatient) {
      setError('Akun Anda belum memiliki izin Penggunaan AI untuk pasien aktif ini.');
      return;
    }
    setGenerating(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error('Sesi autentikasi tidak ditemukan.');
      const resp = await fetch('/api/ai/consultation-summary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          consentGranted: true,
          periodLabel,
          minimizedContext: {
            role: userAccount.role,
            recentTotalSteps: totalSteps,
            recentAvgSteps: activeDays > 0 ? Math.round(totalSteps / activeDays) : 0,
            previousTotalSteps,
            ...(weeklyTrendDeltaPercent !== undefined ? { weeklyTrendDeltaPercent } : {}),
            recentDistanceKm: totalDistance,
            recentCaloriesKcal: totalCalories,
            recentDurationMinutes: totalDuration,
            activeDaysCount: activeDays,
            routineCompletionPercent: adherence,
            recentMoodTrend: ptCareLogs.slice(0, 5).map((l) => l.mood),
            mobilityLevel: activePatient?.mobilityLevel || 'independent',
          },
          careHighlights: ptCareLogs
            .slice(0, 5)
            .map((l) => `${l.dateKey} (${l.mood}): ${l.summary}`),
        }),
      });
      const data = (await resp.json()) as { summary?: string; error?: string };
      if (!resp.ok || !data.summary) throw new Error(data.error || 'Gagal membuat ringkasan.');
      setAiSummary(data.summary);
      await saveCareReport({
        periodLabel,
        totalSteps,
        routineAdherencePercent: adherence,
        summaryText: data.summary,
        generatedBy: 'gemini_assistant',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat ringkasan konsultasi.');
    } finally {
      setGenerating(false);
    }
  };

  const downloadTxtReport = () => {
    const lines = [
      `LAPORAN KESEHATAN & PERAWATAN FITLIFE AI`,
      `Pasien: ${activePatient?.fullName || userAccount?.displayName}`,
      `Periode: ${periodLabel}`,
      `Tanggal Cetak: ${todayKey}`,
      `Total Langkah (${periodLabel}): ${totalSteps.toLocaleString('id-ID')}`,
      `Total Jarak (${periodLabel}): ${totalDistance} km`,
      `Kepatuhan Rutinitas Hari Ini: ${adherence}%`,
      ``,
      `RINCIAN HARIAN:`,
      ...periodData.map((w) => `- ${w.dateKey}: ${w.steps} langkah (${w.distanceKm} km, ${w.caloriesKcal} kkal)`),
      ``,
      aiSummary ? `RINGKASAN KONSULTASI DOKTER:\n${aiSummary}` : '',
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-fitlife-${periodDays}hari-${todayKey}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!access.canViewReports) {
    return (
      <div className="rounded-2xl bg-amber-50 border border-amber-200 p-6 text-sm text-amber-900">
        Pemilik profil pasien menonaktifkan izin <strong>Lihat Laporan</strong> untuk akun Anda.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Laporan Kesehatan & Perawatan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan aktivitas, kepatuhan jadwal, dan catatan konsultasi dokter berbasis Gemini AI.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setPeriodDays(7)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg min-h-[36px] ${
                periodDays === 7 ? 'bg-white text-[#064E3B] shadow-sm' : 'text-slate-600'
              }`}
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={() => setPeriodDays(30)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg min-h-[36px] ${
                periodDays === 30 ? 'bg-white text-[#064E3B] shadow-sm' : 'text-slate-600'
              }`}
            >
              30 Hari
            </button>
          </div>
          <button
            type="button"
            disabled={generating || !canUseAIForPatient}
            onClick={() => void handleGenerateDoctorSummary()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#053f30] min-h-[44px] disabled:opacity-60"
          >
            <Bot className="w-4 h-4" />
            {generating ? 'Menyusun Ringkasan...' : 'Buat Ringkasan Konsultasi Dokter'}
          </button>
          <button
            type="button"
            onClick={downloadTxtReport}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#334155] hover:bg-slate-50 min-h-[44px]"
          >
            <Download className="w-4 h-4" />
            Unduh .TXT
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#334155] hover:bg-slate-50 min-h-[44px]"
          >
            <Printer className="w-4 h-4" />
            Cetak PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="border-b border-slate-200 pb-4 flex flex-wrap justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#064E3B]">
              Laporan Terintegrasi — {activePatient?.fullName || userAccount?.displayName}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Periode: {periodLabel} · Dibuat tanggal {todayKey}
            </p>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-500">
            <p>Mobilitas: {activePatient?.mobilityLevel || 'independent'}</p>
            <p>Catatan Dokter: {activePatient?.doctorScheduleNote || '-'}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Total Langkah ({periodLabel})</p>
            <p className="mt-1 text-2xl font-bold text-[#064E3B] font-mono-num">
              {totalSteps.toLocaleString('id-ID')}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Total Jarak Berjalan</p>
            <p className="mt-1 text-2xl font-bold text-[#064E3B] font-mono-num">{totalDistance} km</p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Kepatuhan Rutinitas Hari Ini</p>
            <p className="mt-1 text-2xl font-bold text-[#064E3B] font-mono-num">{adherence}%</p>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold text-[#064E3B] mb-2">Rincian Langkah ({periodLabel})</h3>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4 text-right">Langkah</th>
                  <th className="py-2.5 px-4 text-right">Jarak</th>
                  <th className="py-2.5 px-4 text-right">Kalori</th>
                  <th className="py-2.5 px-4 text-right">Durasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono-num">
                {periodData.map((w) => (
                  <tr key={w.dateKey}>
                    <td className="py-2 px-4 text-[#064E3B] font-semibold">{w.dateKey}</td>
                    <td className="py-2 px-4 text-right">{w.steps.toLocaleString('id-ID')}</td>
                    <td className="py-2 px-4 text-right">{w.distanceKm} km</td>
                    <td className="py-2 px-4 text-right">{w.caloriesKcal} kkal</td>
                    <td className="py-2 px-4 text-right">{w.durationMinutes} mnt</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {aiSummary && (
          <div className="rounded-xl bg-[#D1FAE5]/30 border border-[#10B981]/30 p-5 space-y-2">
            <div className="flex items-center gap-2 text-[#064E3B]">
              <FileText className="w-4 h-4" />
              <h3 className="text-sm font-bold">Ringkasan Konsultasi Dokter (Terbaru)</h3>
            </div>
            <div className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed">
              {aiSummary}
            </div>
          </div>
        )}

        <div>
          <h3 className="text-sm font-bold text-[#064E3B] mb-3">Arsip Laporan Tersimpan</h3>
          {ptReports.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada laporan yang disimpan. Klik "Buat Ringkasan Konsultasi Dokter" untuk membuat arsip pertama.
            </p>
          ) : (
            <div className="space-y-3">
              {ptReports.slice(0, 5).map((rep) => (
                <div key={rep.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-[#064E3B]">{rep.periodLabel}</span>
                    <span>{formatTimestamp(rep.createdAt)}</span>
                  </div>
                  <p className="text-xs text-[#334155] whitespace-pre-wrap leading-relaxed">
                    {rep.summaryText}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
