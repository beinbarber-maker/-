import { useCallback, useEffect, useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { BottomNav } from './components/BottomNav';
import { EarningsDashboard } from './components/EarningsDashboard';
import { EmailVerificationCard } from './components/EmailVerificationCard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TopBar } from './components/TopBar';
import { WelcomeShowcase } from './components/WelcomeShowcase';
import {
  clearAuthSessionStorage,
  clearLoginThrottle,
  getRemainingLockoutSeconds,
  mapAuthErrorToArabic,
  recordFailedLoginAttempt,
} from './lib/authSecurity';
import { auth, googleProvider } from './lib/firebase';
import {
  addEarning,
  deleteEarning,
  ensureUserWorkspace,
  fetchAggregateTotals,
  subscribeToEarnings,
  updateEarning,
} from './services/earningsService';
import { AppTab, EarningRecord } from './types/earnings';

function ProjectEarningsApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [emailVerifiedFlag, setEmailVerifiedFlag] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [records, setRecords] = useState<EarningRecord[]>([]);
  const [loadingEarnings, setLoadingEarnings] = useState(false);
  const [reachedQueryLimit, setReachedQueryLimit] = useState(false);
  const [aggregateFallback, setAggregateFallback] = useState<{
    grandTotal: number;
    totalCount: number;
  } | null>(null);
  const [fatalSyncError, setFatalSyncError] = useState<Error | null>(null);

  if (fatalSyncError) {
    throw fatalSyncError;
  }

  const clearUserState = useCallback(() => {
    setWorkspaceReady(false);
    setRecords([]);
    setLoadingEarnings(false);
    setReachedQueryLimit(false);
    setAggregateFallback(null);
    setActiveTab('home');
    setEmailVerifiedFlag(false);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setEmailVerifiedFlag(Boolean(nextUser?.emailVerified));
      setAuthReady(true);
      if (!nextUser) {
        clearUserState();
      }
    });
    return unsubscribe;
  }, [clearUserState]);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      clearAuthSessionStorage();
      clearUserState();
      setAuthError(null);
      setAuthNotice('تم تسجيل الخروج بأمان وإغلاق الجلسة.');
    } finally {
      setAuthBusy(false);
    }
  }, [clearUserState]);

  const uid = user?.uid ?? null;
  const isVerified = Boolean(user && (emailVerifiedFlag || user.emailVerified));

  useEffect(() => {
    if (!authReady || !user || !uid || !isVerified) {
      return;
    }

    let cancelled = false;
    setWorkspaceReady(false);
    setLoadingEarnings(true);

    ensureUserWorkspace(user)
      .then(() => {
        if (!cancelled) {
          setWorkspaceReady(true);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setFatalSyncError(error instanceof Error ? error : new Error(String(error)));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, uid, isVerified]);

  useEffect(() => {
    if (!authReady || !uid || !isVerified || !workspaceReady) {
      return;
    }

    setLoadingEarnings(true);
    const unsubscribe = subscribeToEarnings(
      uid,
      (nextRecords, reachedLimit) => {
        setRecords(nextRecords);
        setReachedQueryLimit(reachedLimit);
        setLoadingEarnings(false);

        if (reachedLimit) {
          void fetchAggregateTotals(uid)
            .then((agg) => {
              if (agg) setAggregateFallback(agg);
            })
            .catch(() => {
              // Keep client sum if aggregate call fails
            });
        } else {
          setAggregateFallback(null);
        }
      },
      (error) => {
        setFatalSyncError(error instanceof Error ? error : new Error(String(error)));
      }
    );

    return unsubscribe;
  }, [authReady, uid, isVerified, workspaceReady]);

  const applyPersistence = useCallback(async (rememberDevice: boolean) => {
    try {
      await setPersistence(
        auth,
        rememberDevice ? browserLocalPersistence : browserSessionPersistence
      );
    } catch {
      // Fallback silently if browser restricts persistence mode
    }
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      await applyPersistence(true);
      await signInWithPopup(auth, googleProvider);
      clearLoginThrottle();
    } catch (error) {
      setAuthError(mapAuthErrorToArabic(error));
    } finally {
      setAuthBusy(false);
    }
  }, [applyPersistence]);

  const handleEmailSignIn = useCallback(
    async (email: string, password: string, rememberDevice: boolean) => {
      setAuthError(null);
      setAuthNotice(null);

      const remaining = getRemainingLockoutSeconds();
      if (remaining > 0) {
        setAuthError(`تم إيقاف المحاولات مؤقتاً لحماية الحساب. يرجى الانتظار ${remaining} ثانية.`);
        return;
      }

      setAuthBusy(true);
      try {
        await applyPersistence(rememberDevice);
        await signInWithEmailAndPassword(auth, email, password);
        clearLoginThrottle();
      } catch (error) {
        const { lockoutSeconds } = recordFailedLoginAttempt();
        const baseMsg = mapAuthErrorToArabic(error);
        if (lockoutSeconds > 0) {
          setAuthError(
            `${baseMsg} تم إيقاف محاولات الدخول مؤقتاً لمدة ${lockoutSeconds} ثانية لحماية حسابك.`
          );
        } else {
          setAuthError(baseMsg);
        }
      } finally {
        setAuthBusy(false);
      }
    },
    [applyPersistence]
  );

  const handleEmailRegister = useCallback(
    async (email: string, password: string, rememberDevice: boolean) => {
      setAuthError(null);
      setAuthNotice(null);
      setAuthBusy(true);
      try {
        await applyPersistence(rememberDevice);
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await sendEmailVerification(credential.user);
        clearLoginThrottle();
      } catch (error) {
        setAuthError(mapAuthErrorToArabic(error));
      } finally {
        setAuthBusy(false);
      }
    },
    [applyPersistence]
  );

  const handlePasswordReset = useCallback(async (email: string) => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      await sendPasswordResetEmail(auth, email);
      // Generic confirmation prevents email enumeration
      setAuthNotice(
        'إذا كان هذا البريد الإلكتروني مسجّلاً لدينا، فستصلك رسالة تحتوي على رابط آمن لإعادة تعيين كلمة المرور.'
      );
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/user-not-found') {
        setAuthNotice(
          'إذا كان هذا البريد الإلكتروني مسجّلاً لدينا، فستصلك رسالة تحتوي على رابط آمن لإعادة تعيين كلمة المرور.'
        );
      } else {
        setAuthError(mapAuthErrorToArabic(error));
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleVerifiedRefresh = useCallback(async () => {
    if (!auth.currentUser) return;
    setEmailVerifiedFlag(Boolean(auth.currentUser.emailVerified));
    setUser(auth.currentUser);
  }, []);

  const handleAddEarning = useCallback(
    async (amount: number, date: string) => {
      if (!uid || !isVerified) return;
      await addEarning(uid, amount, date);
    },
    [uid, isVerified]
  );

  const handleUpdateEarning = useCallback(
    async (id: string, amount: number, date: string) => {
      if (!uid || !isVerified) return;
      await updateEarning(uid, id, amount, date);
    },
    [uid, isVerified]
  );

  const handleDeleteEarning = useCallback(
    async (id: string) => {
      if (!uid || !isVerified) return;
      await deleteEarning(uid, id);
    },
    [uid, isVerified]
  );

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#031912] text-slate-100">
      <TopBar
        isAuthenticated={Boolean(user)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onSignIn={() => void handleGoogleSignIn()}
        onSignOut={() => void handleSignOut()}
        authBusy={authBusy}
      />

      <div className="flex-1">
        {!authReady ? (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
            <div className="h-44 bg-emerald-950/60 border border-emerald-900/50 rounded-2xl animate-pulse" />
            <div className="h-72 bg-[#FCFBF8]/10 border border-emerald-900/40 rounded-2xl animate-pulse" />
          </div>
        ) : user && !isVerified ? (
          <EmailVerificationCard
            user={user}
            onVerified={handleVerifiedRefresh}
            onSignOut={handleSignOut}
          />
        ) : user && isVerified ? (
          <EarningsDashboard
            user={user}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onSignOut={() => void handleSignOut()}
            records={records}
            loading={!workspaceReady || loadingEarnings}
            reachedQueryLimit={reachedQueryLimit}
            aggregateFallback={aggregateFallback}
            onAddEarning={handleAddEarning}
            onUpdateEarning={handleUpdateEarning}
            onDeleteEarning={handleDeleteEarning}
          />
        ) : (
          <WelcomeShowcase
            onGoogleSignIn={() => void handleGoogleSignIn()}
            onEmailSignIn={handleEmailSignIn}
            onEmailRegister={handleEmailRegister}
            onPasswordReset={handlePasswordReset}
            onClearMessages={() => {
              setAuthError(null);
              setAuthNotice(null);
            }}
            authBusy={authBusy}
            authError={authError}
            authNotice={authNotice}
          />
        )}
      </div>

      {user && isVerified ? <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} /> : null}

      <OfflineIndicator />

      <footer className="hidden md:block border-t border-emerald-900/60 bg-[#02140E] mt-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between text-xs text-emerald-100/60">
          <p className="font-medium text-emerald-100/80">
            أرباح مشروعي · متابعة الأرباح بالدينار العراقي
          </p>
          <p>محفوظ تلقائياً في Firebase ومرتبط ببريدك الإلكتروني الموثّق</p>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ProjectEarningsApp />
    </ErrorBoundary>
  );
}
