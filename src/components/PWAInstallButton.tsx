import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, standaloneUrl, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3 text-xs sm:text-sm text-emerald-950">
          <Smartphone className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
          <p className="font-medium">
            التطبيق مثبّت ويعمل الآن كتطبيق مستقل على هاتفك مع حفظ سحابي آمن ومستمر.
          </p>
        </div>
      );
    }
    return null;
  }

  const handleAction = () => {
    if (isInstallable && !isInIframe) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  const handleCopyUrl = async () => {
    if (!standaloneUrl) return;
    try {
      await navigator.clipboard.writeText(standaloneUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard permission denied
    }
  };

  const shouldRenderHeaderButton = isInstallable || isAndroid || isIOS || isInIframe;

  if (variant === 'header' && !shouldRenderHeaderButton) {
    return null;
  }

  return (
    <>
      {variant === 'card' ? (
        <div className="bg-[#063222] border border-emerald-700/50 rounded-xl p-4 sm:p-5 text-white space-y-3">
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-bold font-display text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
              <span>تثبيت التطبيق على هاتفك (Android)</span>
            </h3>
            <p className="text-xs text-emerald-100/80 leading-relaxed">
              ثبّت التطبيق بأيقونة مستقلة على شاشة هاتفك لفتحه مباشرة وبسرعة مع حفظ أرباحك بأمان.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAction}
            className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 bg-gradient-to-r from-[#19A168] to-[#117A4E] text-white text-xs sm:text-sm font-bold rounded-xl hover:brightness-110 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{isInstallable && !isInIframe ? 'تثبيت التطبيق الآن' : 'تثبيت سريع على الهاتف'}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-emerald-100 bg-emerald-800/60 border border-emerald-500/40 rounded-lg hover:bg-emerald-700/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 text-emerald-200" aria-hidden="true" />
          <span>{isInstallable && !isInIframe ? 'تثبيت الآن' : 'تثبيت التطبيق'}</span>
        </button>
      )}

      {showGuide ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#FCFBF8] border border-[#E5DEC9] p-5 sm:p-6 text-slate-900 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3
                id="pwa-install-guide-title"
                className="text-lg font-extrabold font-display text-slate-900"
              >
                {isIOS ? 'تثبيت التطبيق على iPhone' : 'تثبيت سريع على هاتفك'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {isInIframe ? (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  إذا ظهرت لك رسالة <strong>«الصفحة غير موجودة»</strong> عند الفتح في المتصفح، اضغط أولاً على زر{' '}
                  <strong>Share / Publish (مشاركة / نشر)</strong> أعلى شاشة AI Studio ثم افتح{' '}
                  <strong>الرابط المنشور</strong> في Chrome واضغط <strong>⋮ ← تثبيت التطبيق</strong>.
                </p>

                {(() => {
                  let safeStandaloneUrl = '';
                  try {
                    const parsedUrl = new URL(standaloneUrl);
                    if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
                      safeStandaloneUrl = parsedUrl.href;
                    }
                  } catch {
                    safeStandaloneUrl = '';
                  }
                  return safeStandaloneUrl ? (
                    <div className="space-y-2">
                      <a
                        href={safeStandaloneUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-gradient-to-r from-[#19A168] to-[#117A4E] text-white text-sm font-bold hover:brightness-105 transition-all"
                      >
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        <span>فتح في المتصفح للتثبيت</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => void handleCopyUrl()}
                        className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                            <span>تم نسخ الرابط — الصقه في Chrome</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" aria-hidden="true" />
                            <span>نسخ رابط التطبيق لفتحه في Chrome</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : null;
                })()}
              </div>
            ) : isIOS ? (
              <ol className="space-y-2 text-sm text-slate-700 leading-relaxed list-decimal list-inside">
                <li>اضغط على زر <strong>المشاركة</strong> أسفل متصفح Safari.</li>
                <li>
                  اختر <strong>إضافة إلى الشاشة الرئيسية</strong> ثم <strong>إضافة</strong>.
                </li>
              </ol>
            ) : (
              <div className="space-y-3">
                <ol className="space-y-2 text-sm text-slate-700 leading-relaxed list-decimal list-inside">
                  <li>
                    تأكد من فتح الرابط في متصفح <strong>Google Chrome</strong>.
                  </li>
                  <li>
                    اضغط قائمة (<strong>⋮</strong>) أعلى الشاشة ← اختر{' '}
                    <strong>تثبيت التطبيق</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong>.
                  </li>
                </ol>
                {standaloneUrl ? (
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
                    className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                        <span>تم نسخ الرابط لفتحه في Chrome</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>نسخ رابط التطبيق لفتحه في Chrome</span>
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-10 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
