import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FitLifeProvider, useFitLife } from './context/FitLifeContext';
import {
  AuthScreen,
  EmailVerificationGate,
  OnboardingScreen,
  RoleRegistrationSetup,
  SplashScreen,
} from './pages/AuthFlowPages';
import { AppShell } from './components/AppShell';
import {
  ActivityHistoryPage,
  ActivityMonitoringPage,
  AIAssistantPage,
  AnalyticsPage,
  DashboardPage,
  HealthReportPage,
} from './pages/FitLifeAIPages';
import {
  CaregiverDashboardPage,
  CareJournalPage,
  CognitiveActivitiesPage,
  DailyRoutinePage,
  EmergencyCenterPage,
  GPSTrackingPage,
  PatientProfilePage,
  SafeZonePage,
} from './pages/FitLifeCarePages';
import {
  NotificationPage,
  PrivacyConsentPage,
  SettingsPage,
  UserProfilePage,
} from './pages/AccountPages';
import { OfflineIndicator, PWAUpdateToast } from './components/PWAControls';
import type { AppRoute } from './types/fitlife';

const FitLifeRouter: React.FC = () => {
  const { authReady, firebaseUser, emailVerified, userAccount, loadingAccount } = useFitLife();
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem('fitlife_splash_seen');
    } catch {
      return false;
    }
  });
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('fitlife_onboarding_done');
    } catch {
      return false;
    }
  });
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');

  if (showSplash) {
    return (
      <SplashScreen
        onFinish={() => {
          try {
            sessionStorage.setItem('fitlife_splash_seen', '1');
          } catch {
            // ignore
          }
          setShowSplash(false);
        }}
      />
    );
  }

  if (!authReady || loadingAccount) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-4 border-[#D1FAE5] border-t-[#064E3B] animate-spin mx-auto" />
          <p className="text-sm font-medium text-[#064E3B]">Memuat FitLife AI...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    if (showOnboarding) {
      return (
        <OnboardingScreen
          onComplete={() => {
            try {
              localStorage.setItem('fitlife_onboarding_done', '1');
            } catch {
              // ignore
            }
            setShowOnboarding(false);
          }}
        />
      );
    }
    return <AuthScreen />;
  }

  if (!emailVerified) {
    return <EmailVerificationGate />;
  }

  if (!userAccount || !userAccount.onboardingCompleted) {
    return <RoleRegistrationSetup />;
  }

  const renderPage = () => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveRoute} />;
      case 'activity':
        return <ActivityMonitoringPage onNavigate={setActiveRoute} />;
      case 'history':
        return <ActivityHistoryPage />;
      case 'analytics':
        return <AnalyticsPage onNavigate={setActiveRoute} />;
      case 'assistant':
        return <AIAssistantPage onNavigate={setActiveRoute} />;
      case 'report':
        return <HealthReportPage />;
      case 'patient-profile':
        return <PatientProfilePage />;
      case 'caregiver-dashboard':
        return <CaregiverDashboardPage onNavigate={setActiveRoute} />;
      case 'daily-routine':
        return <DailyRoutinePage />;
      case 'care-journal':
        return <CareJournalPage />;
      case 'cognitive':
        return <CognitiveActivitiesPage />;
      case 'gps-tracking':
        return <GPSTrackingPage onNavigate={setActiveRoute} />;
      case 'safe-zone':
        return <SafeZonePage />;
      case 'emergency':
        return <EmergencyCenterPage />;
      case 'notifications':
        return <NotificationPage onNavigate={setActiveRoute} />;
      case 'settings':
        return <SettingsPage />;
      case 'privacy':
        return <PrivacyConsentPage />;
      case 'profile':
        return <UserProfilePage onNavigate={setActiveRoute} />;
    }
  };

  return (
    <AppShell activeRoute={activeRoute} onNavigate={setActiveRoute}>
      {renderPage()}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <FitLifeProvider>
        <FitLifeRouter />
        <OfflineIndicator />
        <PWAUpdateToast />
      </FitLifeProvider>
    </ErrorBoundary>
  );
}
