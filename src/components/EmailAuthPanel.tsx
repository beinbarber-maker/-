import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  evaluatePasswordStrength,
  getRemainingLockoutSeconds,
  isValidEmail,
  normalizeEmail,
} from '../lib/authSecurity';

export type EmailAuthMode = 'login' | 'register' | 'reset';

interface EmailAuthPanelProps {
  authBusy: boolean;
  authError: string | null;
  authNotice: string | null;
  onEmailSignIn: (email: string, password: string, rememberDevice: boolean) => Promise<void>;
  onEmailRegister: (email: string, password: string, rememberDevice: boolean) => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
  onGoogleSignIn: () => void;
  onClearMessages: () => void;
}

export function EmailAuthPanel({
  authBusy,
  authError,
  authNotice,
  onEmailSignIn,
  onEmailRegister,
  onPasswordReset,
  onGoogleSignIn,
  onClearMessages,
}: EmailAuthPanelProps) {
  const [mode, setMode] = useState<EmailAuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);
  const [lockoutSec, setLockoutSec] = useState(() => getRemainingLockoutSeconds());

  useEffect(() => {
    const refreshLockout = () => {
      setLockoutSec(getRemainingLockoutSeconds());
    };
    refreshLockout();
    if (lockoutSec <= 0) return;

    const timer = window.setInterval(refreshLockout, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSec, authError]);

  const strength = useMemo(
    () => evaluatePasswordStrength(password, email),
    [password, email]
  );

  const switchMode = (nextMode: EmailAuthMode) => {
    setMode(nextMode);
    setLocalError(null);
    setPassword('');
    setConfirmPassword('');
    onClearMessages();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearMessages();

    const remaining = getRemainingLockoutSeconds();
    if (remaining > 0 && mode === 'login') {
      setLockoutSec(remaining);
      setLocalError(`تم إيقاف محاولات الدخول مؤقتاً. انتظر ${remaining} ثانية ثم أعد المحاولة.`);
      return;
    }

    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setLocalError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    if (mode === 'reset') {
      await onPasswordReset(cleanEmail);
      return;
    }

    if (!password) {
      setLocalError('يرجى إدخال كلمة المرور.');
      return;
    }

    if (mode === 'register') {
      if (!strength.isValid) {
        setLocalError('كلمة المرور لا تستوفي شروط الأمان المطلوبة.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('تأكيد كلمة المرور غير مطابق.');
        return;
      }
      const submittedPwd = password;
      setPassword('');
      setConfirmPassword('');
      await onEmailRegister(cleanEmail, submittedPwd, rememberDevice);
      return;
    }

    const submittedPwd = password;
    setPassword('');
    await onEmailSignIn(cleanEmail, submittedPwd, rememberDevice);
    setLockoutSec(getRemainingLockoutSeconds());
  };

  const displayedError = localError || authError;

  const strengthColor =
    strength.score >= 5
      ? 'bg-emerald-600'
      : strength.score >= 4
        ? 'bg-amber-500'
        : strength.score >= 2
          ? 'bg-orange-500'
          : 'bg-red-500';

  return (
    <section
      aria-label="تسجيل الدخول الآمن"
      className="bg-[#FCFBF8] border border-[#E5DEC9] rounded-2xl p-3.5 sm:p-5 text-slate-900 space-y-2.5 sm:space-y-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-base sm:text-lg font-extrabold font-display text-slate-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>
              {mode === 'login'
                ? 'تسجيل الدخول الآمن'
                : mode === 'register'
                  ? 'إنشاء حساب محمي'
                  : 'استعادة كلمة المرور'}
            </span>
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500">
            {mode === 'login'
              ? 'حماية من المحاولات المتكررة وبقاء الجلسة محفوظة حتى تسجيل الخروج يدوياً'
              : mode === 'register'
                ? 'يُشترط كلمة مرور قوية وتأكيد البريد الإلكتروني قبل حفظ الأرباح'
                : 'سنرسل لك رابطاً آمناً لإعادة تعيين كلمة المرور'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
        <button
          type="button"
          onClick={() => switchMode('login')}
          className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
            mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          تسجيل الدخول
        </button>
        <button
          type="button"
          onClick={() => switchMode('register')}
          className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
            mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          حساب جديد
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2.5" noValidate>
        <div className="space-y-1">
          <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700">
            البريد الإلكتروني
          </label>
          <div className="relative">
            <Mail
              className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="auth-email"
              type="email"
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="name@example.com"
              className="w-full h-10 pr-9 pl-3 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
              required
            />
          </div>
        </div>

        {mode !== 'reset' ? (
          <div className="space-y-1">
            <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
              كلمة المرور
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (localError) setLocalError(null);
                }}
                placeholder="••••••••••••"
                className="w-full h-10 pr-9 pl-10 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        ) : null}

        {mode === 'register' ? (
          <>
            <div className="space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-600">قوة كلمة المرور:</span>
                <span className={strength.isValid ? 'font-bold text-emerald-700' : 'font-semibold text-slate-700'}>
                  {strength.label}
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${strengthColor}`}
                  style={{ width: `${Math.min(100, (strength.score / 5) * 100)}%` }}
                />
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-0.5 text-[11px]">
                {strength.requirements.map((req) => (
                  <li
                    key={req.id}
                    className={`flex items-center gap-1 ${
                      req.met ? 'text-emerald-700 font-medium' : 'text-slate-500'
                    }`}
                  >
                    {req.met ? (
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{req.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1">
              <label htmlFor="auth-password-confirm" className="block text-xs font-semibold text-slate-700">
                تأكيد كلمة المرور
              </label>
              <input
                id="auth-password-confirm"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (localError) setLocalError(null);
                }}
                placeholder="••••••••••••"
                className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                required
              />
            </div>
          </>
        ) : null}

        {mode !== 'reset' ? (
          <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
            <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <span>حفظ الجلسة على هذا الجهاز فقط</span>
            </label>
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className="font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                نسيت كلمة المرور؟
              </button>
            ) : null}
          </div>
        ) : null}

        {displayedError ? (
          <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {displayedError}
          </p>
        ) : null}

        {authNotice ? (
          <p role="status" className="flex items-start gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{authNotice}</span>
          </p>
        ) : null}

        <button
          type="submit"
          disabled={authBusy || (mode === 'login' && lockoutSec > 0)}
          className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-4 bg-[#0F6445] text-white text-xs sm:text-sm font-bold rounded-lg hover:bg-[#0B4D35] transition-colors cursor-pointer disabled:opacity-60"
        >
          <LogIn className="w-4 h-4" aria-hidden="true" />
          <span>
            {authBusy
              ? 'جاري المعالجة...'
              : mode === 'login'
                ? lockoutSec > 0
                  ? `انتظر ${lockoutSec} ثانية`
                  : 'دخول بالبريد الإلكتروني'
                : mode === 'register'
                  ? 'إنشاء حساب وإرسال رابط التحقق'
                  : 'إرسال رابط إعادة التعيين'}
          </span>
        </button>

        {mode === 'reset' ? (
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="w-full text-center text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer pt-1"
          >
            العودة إلى تسجيل الدخول
          </button>
        ) : null}
      </form>

      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-[#FCFBF8] px-2.5 text-[11px] font-medium text-slate-400">أو</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onGoogleSignIn}
        disabled={authBusy}
        className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 bg-white border border-slate-300 text-slate-800 text-xs sm:text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
      >
        <span>الدخول السريع عبر Google</span>
      </button>
    </section>
  );
}
