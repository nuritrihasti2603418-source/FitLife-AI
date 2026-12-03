import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAStoreState {
  swReady: boolean;
  offlineReady: boolean;
  needRefresh: boolean;
  checkingUpdate: boolean;
}

let storeState: PWAStoreState = {
  swReady: false,
  offlineReady: false,
  needRefresh: false,
  checkingUpdate: false,
};

const listeners = new Set<() => void>();
let swInitialized = false;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let swRegistration: ServiceWorkerRegistration | undefined;

function emitState(patch: Partial<PWAStoreState>) {
  storeState = { ...storeState, ...patch };
  listeners.forEach((listener) => listener());
}

export function initPWARegistration() {
  if (swInitialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  swInitialized = true;

  try {
    updateSWFn = registerSW({
      immediate: true,
      onNeedRefresh() {
        emitState({ needRefresh: true, swReady: true });
      },
      onOfflineReady() {
        emitState({ offlineReady: true, swReady: true });
      },
      onRegisteredSW(_swUrl, registration) {
        swRegistration = registration;
        emitState({ swReady: Boolean(registration) });
      },
      onRegisterError(err) {
        console.warn('Service worker registration skipped:', err);
      },
    });
  } catch (err) {
    console.warn('PWA service worker setup skipped:', err);
  }
}

export function usePWAStatus() {
  const [state, setState] = useState<PWAStoreState>(storeState);

  useEffect(() => {
    const onUpdate = () => setState(storeState);
    listeners.add(onUpdate);
    setState(storeState);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const applyUpdate = async () => {
    if (updateSWFn) {
      await updateSWFn(true);
    }
  };

  const checkForUpdate = async () => {
    if (!swRegistration) return false;
    emitState({ checkingUpdate: true });
    try {
      await swRegistration.update();
      return true;
    } catch {
      return false;
    } finally {
      emitState({ checkingUpdate: false });
    }
  };

  const dismissOfflineReady = () => emitState({ offlineReady: false });
  const dismissNeedRefresh = () => emitState({ needRefresh: false });

  return {
    ...state,
    applyUpdate,
    checkForUpdate,
    dismissOfflineReady,
    dismissNeedRefresh,
  };
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const computeStandalone = () =>
      mediaQuery.matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    setIsInstalled(computeStandalone());

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    const handleDisplayChange = () => setIsInstalled(computeStandalone());
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    mediaQuery.addEventListener?.('change', handleDisplayChange);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      mediaQuery.removeEventListener?.('change', handleDisplayChange);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
