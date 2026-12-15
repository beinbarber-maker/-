import { useEffect, useState } from 'react';
import { User, sendEmailVerification } from 'firebase/auth';
import { CheckCircle2, LogOut, MailCheck, RefreshCw, Send } from 'lucide-react';
import { mapAuthErrorToArabic, VERIFICATION_RESEND_COOLDOWN_SEC } from '../lib/authSecurity';

interface EmailVerificationCardProps {
  user: User;
  onVerified: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function EmailVerificationCard({
  user,
  onVerified,
  onSignOut,
}: EmailVerificationCardProps) {
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    if (cooldown > 0 || busy) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      await sendEmailVerification(user);
      setCooldown(VERIFICATION_RESEND_COOLDOWN_SEC);
      setStatusMessage('تم إرسال رابط التحقق إلى بريدك الإلكتروني. تفقّد الوارد أو مجلد الرسائل غير المرغوب فيها.');
    } catch (error) {
      setErrorMessage(mapAuthErrorToArabic(error));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    if (busy) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      await user.reload();
      await user.getIdToken(true);
      if (user.emailVerified) {
        await onVerified();
      } else {
        setErrorMessage('لم يتم التحقق من البريد بعد. يرجى فتح الرابط المرسل إلى بريدك ثم المحاولة مجدداً.');
      }
    } catch (error) {
      setErrorMessage(mapAuthErrorToArabic(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="max-w-lg mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <section className="bg-[#FCFBF8] border border-[#E5DEC9] rounded-2xl p-6 sm:p-7 text-slate-900 space-y-5">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center shrink-0">
            <MailCheck className="w-6 h-6 text-emerald-800" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h1 className="text-lg sm:text-xl font-extrabold font-display text-slate-900">
              التحقق من البريد الإلكتروني مطلوب
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              لحماية أرباحك ومنع الوصول غير المصرح به، لا يمكن فتح البيانات أو حفظها قبل تأكيد بريدك:
            </p>
            <p className="font-mono text-xs sm:text-sm font-semibold text-emerald-800 break-all">
              {user.email}
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => void handleCheckVerified()}
            disabled={busy}
            className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 bg-gradient-to-r from-[#19A168] to-[#117A4E] text-white text-sm font-bold rounded-xl hover:brightness-105 transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>{busy ? 'جاري التحقق...' : 'لقد تحققت من بريدي — فتح التطبيق'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleResend()}
            disabled={busy || cooldown > 0}
            className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 bg-slate-100 border border-slate-200 text-slate-800 text-xs sm:text-sm font-semibold rounded-xl hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>
              {cooldown > 0
                ? `إعادة الإرسال بعد ${cooldown} ثانية`
                : 'إعادة إرسال رابط التحقق'}
            </span>
          </button>
        </div>

        {statusMessage ? (
          <p role="status" className="flex items-start gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{statusMessage}</span>
          </p>
        ) : null}

        {errorMessage ? (
          <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {errorMessage}
          </p>
        ) : null}

        <div className="border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={() => void onSignOut()}
            disabled={busy}
            className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 bg-slate-900 text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>تسجيل الخروج الآمن</span>
          </button>
        </div>
      </section>
    </main>
  );
}
