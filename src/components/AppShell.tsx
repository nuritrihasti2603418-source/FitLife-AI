import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Brain,
  CalendarClock,
  FileText,
  Footprints,
  HeartHandshake,
  HeartPulse,
  History,
  Home,
  Lock,
  MapPin,
  Menu,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useFitLife } from '../context/FitLifeContext';
import { formatReadableFirestoreError } from '../lib/firebase';
import { PWAInstallButton } from './PWAControls';
import type { AppRoute } from '../types/fitlife';

interface NavItem {
  route: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MAIN_NAV: NavItem[] = [
  { route: 'dashboard', label: 'Beranda', icon: Home },
  { route: 'activity', label: 'Aktivitas', icon: Footprints },
  { route: 'analytics', label: 'Analisis', icon: BarChart3 },
  { route: 'assistant', label: 'AI Assistant', icon: Bot },
  { route: 'profile', label: 'Profil', icon: User },
];

const ACTIVITY_EXTRA: NavItem[] = [
  { route: 'history', label: 'Riwayat Langkah', icon: History },
  { route: 'report', label: 'Laporan Kesehatan', icon: FileText },
];

const CARE_NAV: NavItem[] = [
  { route: 'caregiver-dashboard', label: 'Caregiver Hub', icon: HeartHandshake },
  { route: 'patient-profile', label: 'Profil Pasien', icon: Users },
  { route: 'daily-routine', label: 'Jadwal Harian', icon: CalendarClock },
  { route: 'care-journal', label: 'Care Journal', icon: BookOpen },
  { route: 'cognitive', label: 'Aktivitas Kognitif', icon: Brain },
  { route: 'gps-tracking', label: 'Pelacakan GPS', icon: MapPin },
  { route: 'safe-zone', label: 'Safe Zone', icon: ShieldCheck },
  { route: 'emergency', label: 'Pusat Darurat SOS', icon: ShieldAlert },
];

const SYSTEM_NAV: NavItem[] = [
  { route: 'notifications', label: 'Notifikasi', icon: Bell },
  { route: 'settings', label: 'Pengaturan', icon: Settings },
  { route: 'privacy', label: 'Privasi & Persetujuan', icon: Lock },
];

export const AppShell: React.FC<{
  activeRoute: AppRoute;
  onNavigate: (r: AppRoute) => void;
  children: React.ReactNode;
}> = ({ activeRoute, onNavigate, children }) => {
  const {
    userAccount,
    patientProfiles,
    activePatient,
    setActivePatientId,
    careAlerts,
    dataError,
    clearDataError,
  } = useFitLife();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const activeAlertCount = careAlerts.filter(
    (a) => (!activePatient || a.patientId === activePatient.patientId) && a.status === 'active'
  ).length;

  const fontClass =
    userAccount?.fontScale === 'xlarge'
      ? 'text-[18px]'
      : userAccount?.fontScale === 'large'
        ? 'text-[16px]'
        : 'text-[15px]';

  const handleNav = (r: AppRoute) => {
    onNavigate(r);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderNavSection = (title: string, items: NavItem[]) => (
    <div className="space-y-1">
      <p className="px-3 text-[11px] font-semibold text-slate-400 tracking-wide">{title}</p>
      {items.map((item) => {
        const Icon = item.icon;
        const active = activeRoute === item.route;
        return (
          <button
            key={item.route}
            type="button"
            onClick={() => handleNav(item.route)}
            className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors min-h-[42px] whitespace-nowrap ${
              active
                ? 'bg-[#064E3B] text-white'
                : 'text-[#334155] hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#10B981]' : 'text-slate-500'}`} />
              <span className="truncate">{item.label}</span>
            </span>
            {item.route === 'emergency' && activeAlertCount > 0 && (
              <span
                className={`text-xs font-mono-num font-bold ${
                  active ? 'text-[#D1FAE5]' : 'text-red-600'
                }`}
              >
                {activeAlertCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const pageMetaMap: Record<AppRoute, { module: string; title: string }> = {
    dashboard: { module: 'FitLife AI', title: 'Beranda Kesehatan' },
    activity: { module: 'FitLife AI', title: 'Pemantauan Aktivitas' },
    history: { module: 'FitLife AI', title: 'Riwayat Langkah' },
    analytics: { module: 'FitLife AI', title: 'Analisis Aktivitas' },
    assistant: { module: 'FitLife AI', title: 'AI Health Assistant' },
    report: { module: 'FitLife AI', title: 'Laporan Kesehatan' },
    'patient-profile': { module: 'FitLife Care', title: 'Profil Pasien' },
    'caregiver-dashboard': { module: 'FitLife Care', title: 'Dashboard Caregiver' },
    'daily-routine': { module: 'FitLife Care', title: 'Jadwal Harian' },
    'care-journal': { module: 'FitLife Care', title: 'Care Journal' },
    cognitive: { module: 'FitLife Care', title: 'Aktivitas Kognitif' },
    'gps-tracking': { module: 'FitLife Care', title: 'Pelacakan GPS' },
    'safe-zone': { module: 'FitLife Care', title: 'Safe Zone' },
    emergency: { module: 'FitLife Care', title: 'Pusat Darurat & SOS' },
    notifications: { module: 'Sistem', title: 'Notifikasi & Pengingat' },
    settings: { module: 'Sistem', title: 'Pengaturan' },
    privacy: { module: 'Sistem', title: 'Privasi & Persetujuan' },
    profile: { module: 'Akun', title: 'Profil Pengguna' },
  };

  const meta = pageMetaMap[activeRoute];

  const sidebarFooter = (
    <div className="p-4 border-t border-slate-100 space-y-2.5">
      {patientProfiles.length > 1 ? (
        <div>
          <label htmlFor="sidebar-patient-select" className="block text-[11px] font-medium text-slate-400 mb-1">
            Pasien Aktif
          </label>
          <select
            id="sidebar-patient-select"
            value={activePatient?.patientId || ''}
            onChange={(e) => {
              setSwitchError(null);
              void setActivePatientId(e.target.value).catch((err) =>
                setSwitchError(formatReadableFirestoreError(err))
              );
            }}
            className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#064E3B]"
          >
            {patientProfiles.map((pt) => (
              <option key={pt.patientId} value={pt.patientId}>
                {pt.fullName}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div>
          <p className="text-xs font-bold text-[#064E3B] truncate">
            {activePatient?.fullName || userAccount?.displayName}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {userAccount?.role === 'patient'
              ? 'Akun Pasien'
              : userAccount?.role === 'family'
                ? 'Akun Keluarga'
                : 'Akun Caregiver'}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className={`min-h-screen bg-[#F8FAFC] text-[#334155] flex ${fontClass}`}>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30 no-print">
        <div className="px-5 py-5 border-b border-slate-100">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <HeartPulse className="w-6 h-6 text-[#064E3B] shrink-0" />
            <span className="text-lg font-extrabold tracking-tight text-[#064E3B] whitespace-nowrap">
              FitLife AI
            </span>
          </button>
          <p className="mt-1 text-[11px] text-slate-500">Sehat Dimulai dari Langkah Kecil.</p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {renderNavSection('FitLife AI', [...MAIN_NAV, ...ACTIVITY_EXTRA])}
          {renderNavSection('FitLife Care', CARE_NAV)}
          {renderNavSection('Akun & Sistem', SYSTEM_NAV)}
        </nav>

        {sidebarFooter}
      </aside>

      {/* Mobile Slide-Over Drawer for All Pages */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col z-10 border-r border-slate-200 shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HeartPulse className="w-5 h-5 text-[#064E3B]" />
                <span className="font-extrabold text-[#064E3B]">FitLife AI</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
                className="p-2 rounded-lg text-slate-500 min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {renderNavSection('FitLife AI', [...MAIN_NAV, ...ACTIVITY_EXTRA])}
              {renderNavSection('FitLife Care', CARE_NAV)}
              {renderNavSection('Akun & Sistem', SYSTEM_NAV)}
            </nav>
            {sidebarFooter}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Top Header */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 md:px-8 flex items-center justify-between gap-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka semua menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#064E3B] hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="hidden sm:inline text-slate-400 font-medium">{meta.module}</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-bold text-[#064E3B] truncate">{meta.title}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => handleNav('notifications')}
              aria-label="Notifikasi"
              className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <Bell className="w-4 h-4" />
              {activeAlertCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-[10px] font-bold text-white flex items-center justify-center font-mono-num">
                  {activeAlertCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleNav(userAccount?.patientModeEnabled ? 'emergency' : 'activity')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 min-h-[40px] ${
                userAccount?.patientModeEnabled
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-[#064E3B] hover:bg-[#053f30]'
              }`}
            >
              {userAccount?.patientModeEnabled ? 'SOS Darurat' : 'Catat Langkah'}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 md:px-8 py-6 pb-24 lg:pb-12 max-w-7xl w-full mx-auto">
          {(dataError || switchError) && (
            <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-800">
              <span>{dataError || switchError}</span>
              <button
                type="button"
                onClick={() => {
                  clearDataError();
                  setSwitchError(null);
                }}
                className="font-semibold underline shrink-0"
              >
                Tutup
              </button>
            </div>
          )}
          <motion.div
            key={activeRoute}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 Main Menus, <= 15% sticky viewport cap) */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center no-print"
      >
        {MAIN_NAV.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.route;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => handleNav(item.route)}
              className={`relative flex flex-col items-center justify-center h-full min-h-[44px] text-[10px] font-medium transition-colors ${
                active ? 'text-[#064E3B] font-bold' : 'text-slate-500'
              }`}
            >
              {active && (
                <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#064E3B]" />
              )}
              <Icon className={`w-5 h-5 ${active ? 'text-[#10B981]' : 'text-slate-500'}`} />
              <span className="mt-1 truncate max-w-[64px]">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
