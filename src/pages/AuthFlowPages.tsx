import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Footprints,
  HeartHandshake,
  HeartPulse,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { auth, formatFirebaseAuthError, googleProvider } from '../lib/firebase';
import { useFitLife } from '../context/FitLifeContext';
import { PWAInstallButton } from '../components/PWAControls';
import type { UserRole } from '../types/fitlife';

export const SplashScreen: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  return (
    <div className="min-h-screen bg-[#064E3B] text-white flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl rounded-3xl bg-[#053f30] border border-emerald-700/50 overflow-hidden grid grid-cols-1 lg:grid-cols-2 items-stretch shadow-2xl">
        <div className="p-8 md:p-14 flex flex-col justify-between">
          <div className="inline-flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#10B981]/20 border border-[#D1FAE5]/30 flex items-center justify-center">
              <HeartPulse className="w-6 h-6 text-[#D1FAE5]" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-white">FitLife AI</span>
          </div>

          <div className="my-10 space-y-4">
            <p className="text-xs font-semibold tracking-wider text-[#D1FAE5]">
              Kesehatan Harian · Pendampingan Lansia & Demensia
            </p>
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-tight">
              Sehat Dimulai dari Langkah Kecil.
            </h1>
            <p className="text-base text-emerald-100/85 leading-relaxed max-w-md">
              Satu aplikasi tenang untuk melacak aktivitas harian, mengatur rutinitas perawatan, dan mendukung keluarga dengan bantuan AI yang bertanggung jawab.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onFinish}
              className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#10B981] px-7 py-3.5 text-base font-bold text-[#064E3B] hover:bg-[#D1FAE5] transition-colors min-h-[52px]"
            >
              Mulai Sekarang
              <ArrowRight className="w-5 h-5" />
            </button>
            <span className="text-xs text-emerald-100/75">
              Tersedia untuk Android, iPhone, Tablet & Desktop
            </span>
          </div>
        </div>

        <div className="relative min-h-[260px] lg:min-h-[520px] bg-emerald-950">
          <img
            src="/src/assets/images/hero_healthcare_walk_1796232088487.jpg"
            alt="Lansia berjalan santai bersama keluarga di taman pagi"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#064E3B]/80 via-[#064E3B]/15 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 text-white">
            <p className="text-xs font-semibold text-[#D1FAE5]">FitLife AI · FitLife Care</p>
            <p className="mt-1 text-sm text-emerald-50">
              Dirancang agar nyaman digunakan lansia, keluarga, dan caregiver.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const OnboardingScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [step, setStep] = useState(0);

  const slides = [
    {
      title: 'Langkah Kecil, Dampak Besar',
      subtitle: 'Modul FitLife AI',
      description:
        'Catat langkah harian secara manual, ukur durasi berjalan dengan timer sesi, atau impor riwayat dari Health Connect dan Apple HealthKit. Setiap catatan menampilkan sumber data, waktu pembaruan, dan status validasi secara jujur.',
      image: '/src/assets/images/hero_healthcare_walk_1796232088487.jpg',
      alt: 'Lansia berjalan pagi dengan pendamping keluarga di taman',
    },
    {
      title: 'Pendampingan Penuh Perhatian untuk Demensia',
      subtitle: 'Modul FitLife Care',
      description:
        'Terhubung antara akun Pasien (Mode Lansia berhuruf besar), Keluarga, dan Caregiver. Kelola jadwal makan, minum, dan obat sesuai instruksi dokter, Care Journal, latihan kognitif lembut, Safe Zone, serta tombol SOS darurat.',
      image: '/src/assets/images/care_companion_portrait_1796232089876.jpg',
      alt: 'Caregiver mendampingi orang tua dengan buku catatan harian',
    },
    {
      title: 'Privasi Terjaga & AI yang Bertanggung Jawab',
      subtitle: 'Transparansi & Keamanan',
      description:
        'Kami tidak mengklaim pembacaan sensor otomatis latar belakang pada semua browser dan tidak pernah mengirim data pribadi ke AI tanpa persetujuan Anda. AI hanya memberi edukasi dan ringkasan—bukan pengganti dokter.',
      image: '/src/assets/images/cognitive_garden_calm_1796232089882.jpg',
      alt: 'Meja latihan kognitif yang tenang dan rapi',
    },
  ];

  const current = slides[step];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl rounded-3xl bg-white border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-2 items-stretch shadow-sm">
        <div className="relative min-h-[260px] lg:min-h-[540px] bg-[#064E3B]">
          <img
            src={current.image}
            alt={current.alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#064E3B]/85 via-[#064E3B]/20 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 text-white">
            <p className="text-xs font-semibold tracking-wide text-[#D1FAE5]">{current.subtitle}</p>
            <p className="mt-1 text-lg font-bold">FitLife AI · FitLife Care</p>
          </div>
        </div>

        <div className="p-8 md:p-12 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span className="font-mono-num">
                Langkah 0{step + 1} / 0{slides.length}
              </span>
              <button
                type="button"
                onClick={onComplete}
                className="text-[#064E3B] hover:underline font-semibold min-h-[36px] px-2"
              >
                Lewati ke Masuk
              </button>
            </div>

            <h2 className="mt-8 text-2xl md:text-3xl font-extrabold text-[#064E3B] leading-tight">
              {current.title}
            </h2>
            <p className="mt-4 text-base text-[#334155] leading-relaxed">
              {current.description}
            </p>
          </div>

          <div className="mt-10 space-y-6">
            <div className="flex items-center gap-2">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Pilih langkah ${idx + 1}`}
                  onClick={() => setStep(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === step ? 'w-10 bg-[#064E3B]' : 'w-3 bg-slate-200 hover:bg-slate-300'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-3">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  className="px-5 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-[#334155] hover:bg-slate-50 min-h-[48px]"
                >
                  Kembali
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (step < slides.length - 1) setStep(step + 1);
                  else onComplete();
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#053f30] transition-colors min-h-[48px]"
              >
                {step < slides.length - 1 ? 'Lanjutkan' : 'Masuk atau Daftar'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AuthScreen: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        setInfoMsg(
          `Tautan atur ulang kata sandi telah dikirim ke ${cleanEmail}. Periksa kotak masuk atau folder spam Anda.`
        );
      } catch (err) {
        setErrorMsg(formatFirebaseAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setErrorMsg('Nama lengkap wajib diisi saat mendaftar.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: fullName.trim().slice(0, 100) }).catch(() => {
          // Abaikan bila gagal menyetel nama awal
        });
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Akun dibuat. Tautan verifikasi telah dikirim ke email Anda. Silakan verifikasi email sebelum menyimpan data.'
        );
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl rounded-3xl bg-white border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-2 items-stretch shadow-sm">
        <div className="bg-[#064E3B] text-white p-8 md:p-12 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2.5 text-white">
                <HeartPulse className="w-7 h-7 text-[#10B981]" />
                <span className="text-xl font-extrabold tracking-tight">FitLife AI</span>
              </div>
              <PWAInstallButton variant="compact" />
            </div>
            <h1 className="mt-8 text-3xl font-extrabold leading-tight text-white">
              Sehat Dimulai dari Langkah Kecil.
            </h1>
            <p className="mt-4 text-sm text-emerald-100/90 leading-relaxed">
              Satu ruang terpadu untuk memantau aktivitas harian dan mendampingi orang terkasih dengan demensia atau Alzheimer secara aman.
            </p>
          </div>

          <div className="mt-8 space-y-4 text-sm text-emerald-50">
            <div className="flex items-start gap-3">
              <Footprints className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
              <span>Pelacakan langkah transparan dengan sumber data & status validasi.</span>
            </div>
            <div className="flex items-start gap-3">
              <Users className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
              <span>Akun terpisah untuk Pasien (Mode Lansia), Keluarga, dan Caregiver.</span>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
              <span>Autentikasi Firebase aman, verifikasi email, dan persetujuan AI eksplisit.</span>
            </div>
          </div>
        </div>

        <div className="p-8 md:p-12 flex flex-col justify-center">
          {mode !== 'reset' ? (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors min-h-[44px] ${
                  mode === 'login' ? 'bg-white text-[#064E3B] shadow-sm' : 'text-slate-600'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors min-h-[44px] ${
                  mode === 'register' ? 'bg-white text-[#064E3B] shadow-sm' : 'text-slate-600'
                }`}
              >
                Registrasi
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B] hover:underline w-fit min-h-[36px]"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Halaman Masuk
            </button>
          )}

          <h2 className="text-2xl font-bold text-[#064E3B]">
            {mode === 'login'
              ? 'Selamat Datang Kembali'
              : mode === 'register'
                ? 'Buat Akun Baru'
                : 'Atur Ulang Kata Sandi'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {mode === 'login'
              ? 'Masuk untuk mengakses dashboard kesehatan dan FitLife Care.'
              : mode === 'register'
                ? 'Daftar cepat dengan Google atau email terverifikasi.'
                : 'Masukkan email akun Anda untuk menerima tautan pemulihan kata sandi dari Firebase.'}
          </p>

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleSignIn()}
                className="mt-6 w-full inline-flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-[#334155] hover:bg-slate-50 transition-colors min-h-[48px] disabled:opacity-60"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {mode === 'login' ? 'Masuk dengan Google' : 'Daftar dengan Google'}
              </button>

              <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
                <div className="h-px flex-1 bg-slate-200" />
                <span>atau gunakan email</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>
            </>
          )}

          <form
            onSubmit={(e) => void handleEmailAuth(e)}
            className={`space-y-4 ${mode === 'reset' ? 'mt-6' : ''}`}
          >
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-fullname" className="block text-xs font-semibold text-[#334155] mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Siti Rahmawati"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#334155] min-h-[44px]"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#334155] mb-1.5">
                Alamat Email
              </label>
              <div className="relative">
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pl-10 text-sm text-[#334155] min-h-[44px]"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="auth-password" className="block text-xs font-semibold text-[#334155]">
                    Kata Sandi
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="text-xs font-semibold text-[#064E3B] hover:underline"
                    >
                      Lupa kata sandi?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pl-10 pr-11 text-sm text-[#334155] min-h-[44px]"
                  />
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-[#064E3B]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label htmlFor="auth-confirm-password" className="block text-xs font-semibold text-[#334155] mb-1.5">
                  Konfirmasi Kata Sandi
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#334155] min-h-[44px]"
                />
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-800 leading-relaxed">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/30 p-3.5 text-xs text-[#064E3B] leading-relaxed">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#064E3B] py-3 text-sm font-semibold text-white hover:bg-[#053f30] transition-colors min-h-[48px] disabled:opacity-60"
            >
              {loading
                ? 'Memproses...'
                : mode === 'login'
                  ? 'Masuk ke Akun'
                  : mode === 'register'
                    ? 'Buat Akun'
                    : 'Kirim Tautan Atur Ulang'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export const EmailVerificationGate: React.FC = () => {
  const { firebaseUser, refreshAuthUser, logout } = useFitLife();
  const [status, setStatus] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleResend = async () => {
    if (!firebaseUser) return;
    setStatus(null);
    try {
      await sendEmailVerification(firebaseUser);
      setStatus('Email verifikasi baru telah dikirim. Periksa kotak masuk atau folder spam Anda.');
    } catch (err) {
      setStatus(formatFirebaseAuthError(err));
    }
  };

  const handleCheck = async () => {
    if (!firebaseUser) return;
    setStatus(null);
    setChecking(true);
    try {
      const verified = await refreshAuthUser();
      if (!verified) {
        setStatus('Email belum terverifikasi. Klik tautan di kotak masuk Anda lalu tekan tombol ini lagi.');
      }
    } catch (err) {
      setStatus(formatFirebaseAuthError(err));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-8 space-y-5 shadow-sm">
        <div className="w-12 h-12 rounded-xl bg-[#D1FAE5] flex items-center justify-center text-[#064E3B]">
          <UserCheck className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-[#064E3B]">Verifikasi Email Diperlukan</h2>
        <p className="text-sm text-[#334155] leading-relaxed">
          Untuk melindungi data kesehatan dan lokasi, akun email (<strong>{firebaseUser?.email}</strong>) harus terverifikasi sebelum membaca atau menyimpan data.
        </p>
        {status && (
          <p className="text-xs bg-slate-100 rounded-lg p-3 text-[#334155] leading-relaxed">{status}</p>
        )}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleCheck()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#064E3B] py-3 text-sm font-semibold text-white min-h-[44px] disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Memeriksa Status...' : 'Saya Sudah Verifikasi'}
          </button>
          <button
            type="button"
            onClick={() => void handleResend()}
            className="rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-[#334155] hover:bg-slate-50 min-h-[44px]"
          >
            Kirim Ulang Email Verifikasi
          </button>
          <button
            type="button"
            onClick={() => void logout().catch(() => {})}
            className="rounded-xl py-2 text-xs font-medium text-slate-500 hover:text-slate-700"
          >
            Keluar / Ganti Akun
          </button>
        </div>
      </div>
    </div>
  );
};

export const RoleRegistrationSetup: React.FC = () => {
  const { firebaseUser, completeAccountSetup, logout } = useFitLife();
  const [role, setRole] = useState<UserRole>('family');
  const [displayName, setDisplayName] = useState(firebaseUser?.displayName || '');
  const [patientFullName, setPatientFullName] = useState('');
  const [patientBirthYear, setPatientBirthYear] = useState(1955);
  const [inviteCode, setInviteCode] = useState('');
  const [heightCm, setHeightCm] = useState(165);
  const [weightKg, setWeightKg] = useState(65);
  const [dailyStepTarget, setDailyStepTarget] = useState(5000);
  const [aiConsent, setAiConsent] = useState(true);
  const [locationConsent, setLocationConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!displayName.trim()) {
      setError('Nama lengkap wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await completeAccountSetup({
        displayName,
        role,
        heightCm,
        weightKg,
        dailyStepTarget,
        aiConsentGranted: aiConsent,
        locationConsentGranted: locationConsent,
        patientFullName: role === 'patient' ? displayName : patientFullName || `Keluarga ${displayName}`,
        patientBirthYear,
        inviteCodeToJoin: inviteCode.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyelesaikan pendaftaran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-10 px-4 flex items-center justify-center">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 p-8 md:p-10 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#064E3B]">Lengkapi Profil & Peran Akun</h1>
            <p className="mt-1 text-sm text-slate-500">
              Pilih jenis akun agar tampilan dan hak akses FitLife AI & FitLife Care sesuai kebutuhan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout().catch(() => {})}
            className="text-xs font-medium text-slate-500 hover:text-slate-700 whitespace-nowrap"
          >
            Keluar
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-8 space-y-6">
          <div>
            <label className="block text-sm font-semibold text-[#334155] mb-3">
              Jenis Akun Anda
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                {
                  id: 'patient' as UserRole,
                  title: 'Pasien',
                  desc: 'Tombol besar, huruf besar, navigasi sederhana.',
                  icon: User,
                },
                {
                  id: 'family' as UserRole,
                  title: 'Keluarga',
                  desc: 'Pantau aktivitas, jadwal, lokasi & laporan pasien.',
                  icon: Users,
                },
                {
                  id: 'caregiver' as UserRole,
                  title: 'Caregiver',
                  desc: 'Catat Care Journal, rutinitas harian & observasi.',
                  icon: HeartHandshake,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRole(opt.id)}
                    className={`text-left rounded-xl border p-4 transition-colors min-h-[96px] ${
                      role === opt.id
                        ? 'border-[#064E3B] bg-[#D1FAE5]/40'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 font-bold text-sm text-[#064E3B]">
                        <Icon className="w-4 h-4 text-[#10B981]" />
                        {opt.title}
                      </span>
                      {role === opt.id && <Check className="w-4 h-4 text-[#064E3B]" />}
                    </div>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                Nama Lengkap Anda
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Siti Rahmawati"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                Target Langkah Harian
              </label>
              <input
                type="number"
                min={500}
                max={50000}
                value={dailyStepTarget}
                onChange={(e) => setDailyStepTarget(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-num min-h-[44px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                Tinggi Badan (cm)
              </label>
              <input
                type="number"
                min={100}
                max={230}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-num min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                Berat Badan (kg)
              </label>
              <input
                type="number"
                min={30}
                max={250}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-num min-h-[44px]"
              />
            </div>
          </div>

          {role !== 'patient' && (
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-4">
              <p className="text-xs font-semibold text-[#064E3B]">
                Hubungkan Profil Pasien (Buat Baru atau Masukkan Kode Undangan)
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nama Pasien Baru (jika buat baru)
                  </label>
                  <input
                    type="text"
                    value={patientFullName}
                    onChange={(e) => setPatientFullName(e.target.value)}
                    placeholder="Contoh: Ibu Hartini"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Tahun Lahir Pasien
                  </label>
                  <input
                    type="number"
                    min={1910}
                    max={2025}
                    value={patientBirthYear}
                    onChange={(e) => setPatientBirthYear(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-num min-h-[42px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Atau Masukkan Kode Undangan Pasien (opsional)
                </label>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: FL-8K4M2P"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono uppercase min-h-[42px]"
                />
              </div>
            </div>
          )}

          <div className="space-y-3 border-t border-slate-200 pt-5">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={aiConsent}
                onChange={(e) => setAiConsent(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#064E3B]"
              />
              <span className="text-xs text-[#334155] leading-relaxed">
                <strong>Persetujuan AI Health Assistant:</strong> Saya menyetujui pengiriman ringkasan aktivitas anonim (tanpa nama, email, atau lokasi) ke Gemini AI untuk edukasi kesehatan dan ringkasan konsultasi dokter.
              </span>
            </label>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={locationConsent}
                onChange={(e) => setLocationConsent(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#064E3B]"
              />
              <span className="text-xs text-[#334155] leading-relaxed">
                <strong>Persetujuan Berbagi Lokasi GPS:</strong> Saya memahami lokasi hanya dibagikan saat tombol check-in ditekan pada browser (bukan pelacakan latar belakang otomatis).
              </span>
            </label>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#064E3B] py-3.5 text-sm font-semibold text-white hover:bg-[#053f30] transition-colors min-h-[48px] disabled:opacity-60"
          >
            {submitting ? 'Menyimpan Profil...' : 'Simpan & Masuk ke Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
