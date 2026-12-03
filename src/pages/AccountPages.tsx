import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Download,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Settings as SettingsIcon,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { RefreshCw } from 'lucide-react';
import { useFitLife } from '../context/FitLifeContext';
import { PWAInstallButton } from '../components/PWAControls';
import { useOnlineStatus, usePWAInstall, usePWAStatus } from '../hooks/usePWAInstall';
import { formatTimestamp, getTodayDateKey } from '../lib/calculations';
import { alertStatusLabel, alertTypeLabel, routineCategoryLabel } from '../lib/careLabels';
import { formatFirebaseAuthError, formatReadableFirestoreError } from '../lib/firebase';
import type { AppRoute, FontScale, HealthBridgeProvider, UserRole } from '../types/fitlife';

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
      checked ? 'bg-[#064E3B]' : 'bg-slate-300'
    }`}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
        checked ? 'translate-x-6' : 'translate-x-1'
      }`}
    />
  </button>
);

export const NotificationPage: React.FC<{ onNavigate: (r: AppRoute) => void }> = ({ onNavigate }) => {
  const { activePatient, careAlerts, routines, updateAlertStatus } = useFitLife();
  const todayKey = getTodayDateKey();
  const pendingRoutines = routines
    .filter((r) => !activePatient || r.patientId === activePatient.patientId)
    .filter((r) => !(r.completedToday && r.lastCompletedDate === todayKey))
    .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  const ptAlerts = careAlerts.filter(
    (al) => !activePatient || al.patientId === activePatient.patientId
  );
  const [notifPermission, setNotifPermission] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const requestNotif = async () => {
    if (typeof Notification === 'undefined') return;
    setErrorMsg(null);
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        new Notification('FitLife AI', {
          body: 'Pengingat jadwal aktivitas dan perawatan aktif pada perangkat ini.',
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal meminta izin notifikasi.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Notifikasi & Pengingat</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pantau pengingat rutinitas hari ini serta peringatan darurat FitLife Care untuk{' '}
            <strong>{activePatient?.fullName || 'Pasien'}</strong>.
          </p>
        </div>
        {notifPermission !== 'unsupported' && notifPermission !== 'granted' && (
          <button
            type="button"
            onClick={() => void requestNotif()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white min-h-[44px]"
          >
            <Bell className="w-4 h-4" />
            Aktifkan Notifikasi Browser
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#064E3B]">Pengingat Jadwal Belum Selesai</h2>
            <button
              type="button"
              onClick={() => onNavigate('daily-routine')}
              className="text-xs font-semibold text-[#064E3B] hover:underline min-h-[36px]"
            >
              Buka Jadwal
            </button>
          </div>
          {pendingRoutines.length === 0 ? (
            <p className="text-sm text-slate-500">Semua jadwal perawatan hari ini sudah selesai.</p>
          ) : (
            <div className="space-y-2.5">
              {pendingRoutines.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-3.5">
                  <p className="text-sm font-bold text-[#064E3B]">
                    <span className="font-mono-num mr-2">{r.scheduledTime}</span>
                    {r.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {routineCategoryLabel(r.category)}
                    {r.instruction ? ` · ${r.instruction}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#064E3B]">Peringatan Sistem & Darurat</h2>
            <button
              type="button"
              onClick={() => onNavigate('emergency')}
              className="text-xs font-semibold text-[#064E3B] hover:underline min-h-[36px]"
            >
              Pusat Darurat
            </button>
          </div>
          {ptAlerts.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada peringatan aktif atau riwayat alert.</p>
          ) : (
            <div className="space-y-2.5">
              {ptAlerts.map((al) => (
                <div key={al.id} className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#064E3B]">
                      {alertTypeLabel(al.type)} · {al.title}
                    </span>
                    <span
                      className={`font-semibold ${
                        al.status === 'resolved' ? 'text-slate-500' : 'text-red-700'
                      }`}
                    >
                      {alertStatusLabel(al.status)}
                    </span>
                  </div>
                  <p className="text-xs text-[#334155]">{al.message}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{formatTimestamp(al.createdAt)}</span>
                    {al.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          void updateAlertStatus(al, 'resolved').catch((err) =>
                            setErrorMsg(err instanceof Error ? err.message : 'Gagal menyelesaikan alert.')
                          );
                        }}
                        className="text-[#064E3B] font-semibold hover:underline min-h-[32px]"
                      >
                        Tandai Selesai
                      </button>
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

export const SettingsPage: React.FC = () => {
  const { userAccount, updateUserPreferences } = useFitLife();
  const { isInstalled } = usePWAInstall();
  const { swReady, needRefresh, checkingUpdate, checkForUpdate, applyUpdate } = usePWAStatus();
  const isOnline = useOnlineStatus();
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pwaNote, setPwaNote] = useState<string | null>(null);

  if (!userAccount) return null;

  const handlePatch = async (patch: Parameters<typeof updateUserPreferences>[0]) => {
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      await updateUserPreferences(patch);
      setSavedMsg('Pengaturan berhasil diperbarui.');
    } catch (err) {
      setErrorMsg(formatReadableFirestoreError(err));
    }
  };

  const handleCheckUpdate = async () => {
    setPwaNote(null);
    const ok = await checkForUpdate();
    if (!ok) {
      setPwaNote('Pemeriksaan pembaruan tidak tersedia pada sesi browser saat ini.');
    } else if (!needRefresh) {
      setPwaNote('Aplikasi sudah menggunakan versi terbaru.');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-[#064E3B]">Pengaturan Aplikasi & Aksesibilitas</h1>
        <p className="mt-1 text-sm text-slate-600">
          Sesuaikan Mode Pasien ramah lansia, ukuran teks, dan pemasangan aplikasi PWA.
        </p>
      </div>

      {savedMsg && (
        <div className="rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/30 p-3 text-xs font-semibold text-[#064E3B]">
          {savedMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <p className="text-sm font-bold text-[#064E3B]">Mode Pasien (Tampilan Ramah Lansia)</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Menggunakan tombol sangat besar, teks besar, navigasi sederhana, dan tombol SOS langsung.
            </p>
          </div>
          <ToggleSwitch
            checked={userAccount.patientModeEnabled}
            onChange={(val) => void handlePatch({ patientModeEnabled: val })}
            label="Aktifkan Mode Pasien"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Peran Akun</label>
            <select
              value={userAccount.role}
              onChange={(e) => void handlePatch({ role: e.target.value as UserRole })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white min-h-[42px]"
            >
              <option value="patient">Pasien</option>
              <option value="family">Keluarga</option>
              <option value="caregiver">Caregiver</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Ukuran Teks</label>
            <select
              value={userAccount.fontScale}
              onChange={(e) => void handlePatch({ fontScale: e.target.value as FontScale })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white min-h-[42px]"
            >
              <option value="normal">Normal (15px)</option>
              <option value="large">Besar — Disarankan Lansia (16px)</option>
              <option value="xlarge">Sangat Besar (18px)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Sumber Impor Kesehatan Utama
            </label>
            <select
              value={userAccount.healthBridgeProvider}
              onChange={(e) =>
                void handlePatch({ healthBridgeProvider: e.target.value as HealthBridgeProvider })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white min-h-[42px]"
            >
              <option value="none">Input Manual / Timer Sesi</option>
              <option value="health_connect">Android Health Connect</option>
              <option value="apple_healthkit">Apple HealthKit</option>
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#064E3B]">Aplikasi Web Progresif (PWA)</p>
              <p className="text-xs text-slate-500">
                Pasang FitLife AI di layar utama Android, iPhone, tablet, atau komputer agar dapat dibuka cepat dan mendukung cache offline.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <PWAInstallButton variant="full" />
              {needRefresh ? (
                <button
                  type="button"
                  onClick={() => void applyUpdate()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#053f30] min-h-[44px]"
                >
                  <RefreshCw className="w-4 h-4" />
                  Terapkan Pembaruan
                </button>
              ) : (
                <button
                  type="button"
                  disabled={checkingUpdate || !swReady}
                  onClick={() => void handleCheckUpdate()}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-[#334155] hover:bg-slate-50 min-h-[44px] disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 text-[#064E3B] ${checkingUpdate ? 'animate-spin' : ''}`} />
                  {checkingUpdate ? 'Memeriksa...' : 'Periksa Pembaruan'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
              <p className="text-slate-500">Mode Tampilan</p>
              <p className="mt-1 font-bold text-[#064E3B]">
                {isInstalled ? 'Terpasang (Standalone)' : 'Browser Web'}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
              <p className="text-slate-500">Service Worker Offline</p>
              <p className="mt-1 font-bold text-[#064E3B]">
                {swReady ? 'Aktif & Siap Offline' : 'Menunggu Registrasi'}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
              <p className="text-slate-500">Koneksi Jaringan</p>
              <p className="mt-1 font-bold text-[#064E3B]">
                {isOnline ? 'Online (Sinkronisasi Aktif)' : 'Offline (Data Lokal)'}
              </p>
            </div>
          </div>

          {pwaNote && (
            <p className="text-xs font-medium text-[#064E3B] bg-[#D1FAE5]/50 border border-[#10B981]/30 rounded-lg px-3 py-2">
              {pwaNote}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export const PrivacyConsentPage: React.FC = () => {
  const {
    firebaseUser,
    userAccount,
    activities,
    routines,
    careLogs,
    updateUserPreferences,
    deleteAccountAndAllData,
    reauthenticateWithGoogle,
    reauthenticateWithPassword,
  } = useFitLife();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthing, setReauthing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!userAccount) return null;

  const providerIds = firebaseUser?.providerData.map((p) => p.providerId) || [];
  const hasGoogle = providerIds.includes('google.com');
  const hasPassword = providerIds.includes('password');

  const exportAllJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      account: userAccount,
      activities,
      routines,
      careLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitlife-data-export-${getTodayDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    setError(null);
    setDeleting(true);
    try {
      await deleteAccountAndAllData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus akun.';
      if (msg.includes('REQUIRES_RECENT_LOGIN') || msg.includes('requires-recent-login')) {
        setNeedsReauth(true);
        setError('Verifikasi ulang identitas diperlukan sebelum akun dapat dihapus secara permanen.');
      } else {
        setError(msg);
      }
      setDeleting(false);
    }
  };

  const handleGoogleReauthAndDelete = async () => {
    setError(null);
    setReauthing(true);
    try {
      await reauthenticateWithGoogle();
      setNeedsReauth(false);
      setDeleting(true);
      await deleteAccountAndAllData();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
      setDeleting(false);
    } finally {
      setReauthing(false);
    }
  };

  const handlePasswordReauthAndDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reauthPassword) return;
    setError(null);
    setReauthing(true);
    try {
      await reauthenticateWithPassword(reauthPassword);
      setNeedsReauth(false);
      setDeleting(true);
      await deleteAccountAndAllData();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
      setDeleting(false);
    } finally {
      setReauthing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-[#064E3B]">Privasi & Persetujuan Data</h1>
        <p className="mt-1 text-sm text-slate-600">
          Kontrol penuh atas persetujuan AI, izin lokasi, ekspor data pribadi, dan penghapusan akun permanen.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-800">
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <p className="text-sm font-bold text-[#064E3B]">Persetujuan AI Health Assistant (Gemini AI)</p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Bila aktif, hanya ringkasan angka anonim (tanpa nama, email, nomor telepon, atau koordinat lokasi) yang dapat dikirim ke server AI atas permintaan Anda.
            </p>
          </div>
          <ToggleSwitch
            checked={userAccount.aiConsentGranted}
            onChange={(val) => {
              setError(null);
              void updateUserPreferences({ aiConsentGranted: val }).catch((err) =>
                setError(formatReadableFirestoreError(err))
              );
            }}
            label="Persetujuan AI Health Assistant"
          />
        </div>

        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <p className="text-sm font-bold text-[#064E3B]">Persetujuan GPS Location Sharing</p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Koordinat hanya diambil saat pengguna menekan tombol check-in secara sadar di browser.
            </p>
          </div>
          <ToggleSwitch
            checked={userAccount.locationConsentGranted}
            onChange={(val) => {
              setError(null);
              void updateUserPreferences({ locationConsentGranted: val }).catch((err) =>
                setError(formatReadableFirestoreError(err))
              );
            }}
            label="Persetujuan GPS Location Sharing"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-[#064E3B]">Unduh Salinan Data Anda</p>
            <p className="text-xs text-slate-500">Ekspor seluruh riwayat aktivitas dan catatan dalam format JSON.</p>
          </div>
          <button
            type="button"
            onClick={exportAllJson}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[44px]"
          >
            <Download className="w-4 h-4" />
            Ekspor Data JSON
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-red-50 border border-red-200 p-6 space-y-4">
        <div className="flex items-center gap-2 text-red-800">
          <ShieldAlert className="w-5 h-5" />
          <h2 className="text-base font-bold">Penghapusan Akun & Data Permanen</h2>
        </div>
        <p className="text-xs text-red-700 leading-relaxed">
          Menghapus akun akan menghapus seluruh data profil, aktivitas, jadwal, jurnal, kontak darurat, dan lokasi yang dimiliki akun ini dari Cloud Firestore serta Firebase Authentication secara permanen.
        </p>
        {error && <p className="text-xs font-semibold text-red-900">{error}</p>}
        {needsReauth ? (
          <div className="rounded-xl bg-white border border-red-200 p-4 space-y-3">
            <p className="text-xs font-bold text-red-900">
              Konfirmasi Ulang Identitas Firebase Auth
            </p>
            {hasGoogle && (
              <button
                type="button"
                disabled={reauthing}
                onClick={() => void handleGoogleReauthAndDelete()}
                className="w-full rounded-xl bg-red-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-800 min-h-[44px] disabled:opacity-60"
              >
                {reauthing ? 'Memverifikasi...' : 'Verifikasi Ulang dengan Google & Hapus Akun'}
              </button>
            )}
            {hasPassword && (
              <form onSubmit={(e) => void handlePasswordReauthAndDelete(e)} className="space-y-2.5">
                <input
                  type="password"
                  required
                  value={reauthPassword}
                  onChange={(e) => setReauthPassword(e.target.value)}
                  placeholder="Masukkan kata sandi saat ini"
                  className="w-full rounded-lg border border-red-200 px-3 py-2 text-xs min-h-[40px]"
                />
                <button
                  type="submit"
                  disabled={reauthing}
                  className="w-full rounded-xl bg-red-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-800 min-h-[44px] disabled:opacity-60"
                >
                  {reauthing ? 'Memverifikasi...' : 'Verifikasi Kata Sandi & Hapus Permanen'}
                </button>
              </form>
            )}
            <button
              type="button"
              onClick={() => {
                setNeedsReauth(false);
                setConfirmDelete(false);
                setError(null);
              }}
              className="rounded-xl border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-800 min-h-[40px]"
            >
              Batal
            </button>
          </div>
        ) : !confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 min-h-[44px]"
          >
            <Trash2 className="w-4 h-4" />
            Hapus Akun & Semua Data
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDeleteAccount()}
              className="rounded-xl bg-red-700 px-5 py-2.5 text-xs font-bold text-white min-h-[44px]"
            >
              {deleting ? 'Menghapus Permanen...' : 'Konfirmasi: Ya, Hapus Permanen'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-xl border border-red-300 bg-white px-4 py-2.5 text-xs font-semibold text-red-800 min-h-[44px]"
            >
              Batal
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const UserProfilePage: React.FC<{ onNavigate: (r: AppRoute) => void }> = ({ onNavigate }) => {
  const {
    firebaseUser,
    emailVerified,
    userAccount,
    updateUserPreferences,
    sendResetPasswordEmail,
    linkGoogleAccount,
    logout,
  } = useFitLife();
  const [displayName, setDisplayName] = useState(userAccount?.displayName || '');
  const [heightCm, setHeightCm] = useState(userAccount?.heightCm || 165);
  const [weightKg, setWeightKg] = useState(userAccount?.weightKg || 65);
  const [dailyStepTarget, setDailyStepTarget] = useState(userAccount?.dailyStepTarget || 5000);
  const [saved, setSaved] = useState(false);
  const [authActionMsg, setAuthActionMsg] = useState<string | null>(null);
  const [authActionErr, setAuthActionErr] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  if (!userAccount) return null;

  const strideCm = Math.round(heightCm * 0.414);
  const providerIds = firebaseUser?.providerData.map((p) => p.providerId) || [];
  const hasGoogle = providerIds.includes('google.com');
  const hasPassword = providerIds.includes('password');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    await updateUserPreferences({
      displayName,
      heightCm,
      weightKg,
      dailyStepTarget,
    });
    setSaved(true);
  };

  const handleLinkGoogle = async () => {
    setAuthActionMsg(null);
    setAuthActionErr(null);
    setAuthBusy(true);
    try {
      await linkGoogleAccount();
      setAuthActionMsg('Akun Google berhasil ditautkan ke akun FitLife Anda.');
    } catch (err) {
      setAuthActionErr(formatFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!firebaseUser?.email) return;
    setAuthActionMsg(null);
    setAuthActionErr(null);
    setAuthBusy(true);
    try {
      await sendResetPasswordEmail(firebaseUser.email);
      setAuthActionMsg(`Email ubah/atur ulang kata sandi telah dikirim ke ${firebaseUser.email}.`);
    } catch (err) {
      setAuthActionErr(formatFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#064E3B]">Profil Pengguna</h1>
          <p className="mt-1 text-sm text-slate-600">
            {userAccount.email} · Peran: <strong className="text-[#064E3B]">{userAccount.role}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void logout().catch(() => {})}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#334155] hover:bg-slate-50 min-h-[44px]"
        >
          <LogOut className="w-4 h-4" />
          Keluar
        </button>
      </div>

      {saved && (
        <div className="rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/30 p-3 text-xs font-semibold text-[#064E3B]">
          Profil berhasil disimpan.
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Nama Tampilan</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[42px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Target Langkah Harian</label>
            <input
              type="number"
              min={500}
              max={50000}
              value={dailyStepTarget}
              onChange={(e) => setDailyStepTarget(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[42px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Tinggi Badan (cm)</label>
            <input
              type="number"
              min={100}
              max={230}
              value={heightCm}
              onChange={(e) => setHeightCm(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[42px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Berat Badan (kg)</label>
            <input
              type="number"
              min={30}
              max={250}
              value={weightKg}
              onChange={(e) => setWeightKg(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num min-h-[42px]"
            />
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Estimasi panjang langkah otomatis untuk kalkulasi jarak: <strong className="font-mono-num text-[#064E3B]">{strideCm} cm/langkah</strong>
        </p>
        <button
          type="submit"
          className="rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#053f30] min-h-[44px]"
        >
          Simpan Profil
        </button>
      </form>

      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#10B981]" />
            <div>
              <h2 className="text-base font-bold text-[#064E3B]">Keamanan & Autentikasi Firebase</h2>
              <p className="text-xs text-slate-500">
                Status sesi, metode masuk terhubung, dan verifikasi email akun.
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
              emailVerified
                ? 'bg-[#D1FAE5] text-[#064E3B]'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {emailVerified ? 'Email Terverifikasi' : 'Belum Terverifikasi'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
            <p className="text-slate-500">Metode Masuk Terhubung</p>
            <p className="mt-1 font-bold text-[#064E3B]">
              {[hasGoogle ? 'Google Sign-In' : null, hasPassword ? 'Email & Kata Sandi' : null]
                .filter(Boolean)
                .join(' · ') || 'Firebase Auth'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
            <p className="text-slate-500">ID Autentikasi (UID)</p>
            <p className="mt-1 font-mono text-[11px] font-semibold text-[#334155] truncate">
              {firebaseUser?.uid || '-'}
            </p>
          </div>
        </div>

        {authActionMsg && (
          <p className="rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/30 p-3 text-xs font-semibold text-[#064E3B]">
            {authActionMsg}
          </p>
        )}
        {authActionErr && (
          <p className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
            {authActionErr}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {!hasGoogle && (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleLinkGoogle()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[44px] disabled:opacity-60"
            >
              <Link2 className="w-4 h-4 text-[#10B981]" />
              Tautkan Akun Google
            </button>
          )}
          {hasPassword && (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleSendPasswordReset()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[44px] disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4 text-[#10B981]" />
              Kirim Email Ubah Kata Sandi
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('patient-profile')}
          className="flex items-center gap-2.5 rounded-xl bg-white border border-slate-200 p-4 text-left text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[56px]"
        >
          <User className="w-4 h-4 text-[#10B981]" />
          Profil Pasien & Undangan
        </button>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="flex items-center gap-2.5 rounded-xl bg-white border border-slate-200 p-4 text-left text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[56px]"
        >
          <SettingsIcon className="w-4 h-4 text-[#10B981]" />
          Pengaturan & Mode Pasien
        </button>
        <button
          type="button"
          onClick={() => onNavigate('privacy')}
          className="flex items-center gap-2.5 rounded-xl bg-white border border-slate-200 p-4 text-left text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[56px]"
        >
          <Lock className="w-4 h-4 text-[#10B981]" />
          Privasi & Persetujuan
        </button>
      </div>
    </div>
  );
};
