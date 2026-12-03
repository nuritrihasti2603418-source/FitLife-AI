import React, { useState } from 'react';
import { CheckCircle2, Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall, usePWAStatus } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'full'
            ? 'inline-flex items-center justify-center gap-2 rounded-lg bg-[#064E3B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#053f30] transition-colors whitespace-nowrap shrink-0 min-h-[44px]'
            : 'inline-flex items-center gap-2 rounded-lg border border-[#064E3B]/20 bg-[#D1FAE5]/60 px-3 py-2 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5] transition-colors whitespace-nowrap shrink-0 min-h-[40px]'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        Instal Aplikasi
      </button>
    );
  }

  if (isIOS || variant === 'full') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'full'
              ? 'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-[#334155] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]'
              : 'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#334155] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]'
          }
        >
          <Download className="w-4 h-4 shrink-0 text-[#064E3B]" />
          {isIOS ? 'Instal di iOS' : 'Panduan Instal'}
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-6 border border-slate-200 shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-bold text-[#064E3B]">Instal FitLife AI di Layar Utama</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Tutup panduan"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-3 space-y-2 text-sm text-[#334155] leading-relaxed list-decimal pl-5">
                  <li>
                    Ketuk tombol{' '}
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Share className="w-3.5 h-3.5" /> Bagikan (Share)
                    </span>{' '}
                    pada bilah Safari.
                  </li>
                  <li>
                    Gulir ke bawah dan pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                  </li>
                  <li>
                    Ketuk <strong>Tambah</strong> untuk membuka FitLife AI layaknya aplikasi terpasang.
                  </li>
                </ol>
              ) : (
                <p className="mt-3 text-sm text-[#334155] leading-relaxed">
                  Pada browser Chrome atau Edge, buka menu browser di pojok kanan atas lalu pilih{' '}
                  <strong>Instal Aplikasi / Tambah ke Layar Utama</strong>. Jika browser Anda sedang
                  menampilkan pratinjau dalam frame, buka aplikasi langsung di tab baru untuk memicu
                  pemasangan PWA.
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#064E3B] py-2.5 text-sm font-semibold text-white hover:bg-[#053f30] transition-colors min-h-[44px]"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg no-print"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Mode Offline — Data tersimpan tetap dapat dibuka.</span>
    </div>
  );
};

export const PWAUpdateToast: React.FC = () => {
  const { offlineReady, needRefresh, applyUpdate, dismissOfflineReady, dismissNeedRefresh } =
    usePWAStatus();

  if (!offlineReady && !needRefresh) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-4 right-4 z-50 max-w-sm rounded-xl bg-[#064E3B] text-white p-3.5 shadow-xl border border-emerald-700/60 flex items-center gap-3 no-print"
    >
      {needRefresh ? (
        <>
          <RefreshCw className="w-4 h-4 text-[#D1FAE5] shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold">Pembaruan Aplikasi Tersedia</p>
            <p className="text-[11px] text-emerald-100/80">Muat ulang untuk memakai versi terbaru.</p>
          </div>
          <button
            type="button"
            onClick={() => void applyUpdate()}
            className="rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-bold text-[#064E3B] hover:bg-[#D1FAE5] shrink-0 min-h-[36px]"
          >
            Perbarui
          </button>
          <button
            type="button"
            onClick={dismissNeedRefresh}
            aria-label="Tutup pemberitahuan"
            className="p-1.5 rounded-lg text-emerald-100 hover:bg-emerald-800/60"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </>
      ) : (
        <>
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <p className="flex-1 text-xs font-medium">FitLife AI siap digunakan dalam mode offline.</p>
          <button
            type="button"
            onClick={dismissOfflineReady}
            aria-label="Tutup pemberitahuan"
            className="p-1.5 rounded-lg text-emerald-100 hover:bg-emerald-800/60"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </div>
  );
};
