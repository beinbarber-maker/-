export const MIN_PASSWORD_LENGTH = 12;
export const IDLE_SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
export const VERIFICATION_RESEND_COOLDOWN_SEC = 60;

const THROTTLE_STORAGE_KEY = 'arbah_auth_throttle_v1';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const COMMON_WEAK_SUBSTRINGS = [
  '123456',
  'password',
  'qwerty',
  '111111',
  '000000',
  'admin',
  'letmein',
  'welcome',
  'arabic',
  'pass123',
];

export interface PasswordRequirement {
  id: string;
  label: string;
  met: boolean;
}

export interface PasswordEvaluation {
  isValid: boolean;
  score: number; // 0..5
  label: string;
  requirements: PasswordRequirement[];
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return email.length >= 5 && email.length <= 254 && EMAIL_PATTERN.test(email);
}

export function evaluatePasswordStrength(password: string, email = ''): PasswordEvaluation {
  const emailLocal = normalizeEmail(email).split('@')[0] ?? '';
  const lowerPwd = password.toLowerCase();

  const hasLength = password.length >= MIN_PASSWORD_LENGTH;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(password);

  const containsCommonWeak = COMMON_WEAK_SUBSTRINGS.some((word) => lowerPwd.includes(word));
  const containsEmailLocal = emailLocal.length >= 3 && lowerPwd.includes(emailLocal);
  const notWeakPattern = password.length > 0 && !containsCommonWeak && !containsEmailLocal;

  const requirements: PasswordRequirement[] = [
    { id: 'length', label: `${MIN_PASSWORD_LENGTH} حرفاً على الأقل`, met: hasLength },
    { id: 'upper', label: 'حرف كبير (A-Z)', met: hasUpper },
    { id: 'lower', label: 'حرف صغير (a-z)', met: hasLower },
    { id: 'digit', label: 'رقم (0-9)', met: hasDigit },
    { id: 'symbol', label: 'رمز خاص مثل (!@#$%)', met: hasSymbol },
  ];

  const baseScore = [hasLength, hasUpper, hasLower, hasDigit, hasSymbol].filter(Boolean).length;
  const score = notWeakPattern ? baseScore : Math.min(baseScore, 2);
  const isValid = baseScore === 5 && notWeakPattern;

  let label = 'ضعيفة جداً';
  if (isValid) {
    label = password.length >= 16 ? 'قوية جداً' : 'قوية ومقبولة';
  } else if (!notWeakPattern && password.length >= 6) {
    label = 'سهلة التخمين (تجنّب اسم بريدك أو الأنماط الشائعة)';
  } else if (score >= 4) {
    label = 'جيدة لكن تنقصها بعض الشروط';
  } else if (score >= 2) {
    label = 'متوسطة';
  }

  return { isValid, score, label, requirements };
}

interface ThrottleState {
  failedCount: number;
  lockedUntilMs: number;
}

function readThrottleState(): ThrottleState {
  try {
    const raw = window.sessionStorage.getItem(THROTTLE_STORAGE_KEY);
    if (!raw) return { failedCount: 0, lockedUntilMs: 0 };
    const parsed = JSON.parse(raw) as Partial<ThrottleState>;
    const failedCount =
      typeof parsed.failedCount === 'number' && Number.isFinite(parsed.failedCount)
        ? Math.max(0, Math.floor(parsed.failedCount))
        : 0;
    const lockedUntilMs =
      typeof parsed.lockedUntilMs === 'number' && Number.isFinite(parsed.lockedUntilMs)
        ? Math.max(0, parsed.lockedUntilMs)
        : 0;
    return { failedCount, lockedUntilMs };
  } catch {
    return { failedCount: 0, lockedUntilMs: 0 };
  }
}

function writeThrottleState(state: ThrottleState): void {
  try {
    window.sessionStorage.setItem(THROTTLE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage unavailability
  }
}

export function getRemainingLockoutSeconds(): number {
  const state = readThrottleState();
  const remainingMs = state.lockedUntilMs - Date.now();
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

export function recordFailedLoginAttempt(): { failedCount: number; lockoutSeconds: number } {
  const current = readThrottleState();
  const failedCount = current.failedCount + 1;

  let lockoutSeconds = 0;
  if (failedCount >= 8) {
    lockoutSeconds = 300; // 5 minutes
  } else if (failedCount >= 5) {
    lockoutSeconds = 120; // 2 minutes
  } else if (failedCount >= 3) {
    lockoutSeconds = 30; // 30 seconds
  }

  const lockedUntilMs = lockoutSeconds > 0 ? Date.now() + lockoutSeconds * 1000 : 0;
  writeThrottleState({ failedCount, lockedUntilMs });
  return { failedCount, lockoutSeconds };
}

export function clearLoginThrottle(): void {
  try {
    window.sessionStorage.removeItem(THROTTLE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function clearAuthSessionStorage(): void {
  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore
  }
}

/**
 * Maps Firebase Auth error codes to safe, non-enumerating Arabic messages.
 */
export function mapAuthErrorToArabic(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-login-credentials':
      return 'بيانات الدخول غير صحيحة. يرجى التأكد من البريد الإلكتروني وكلمة المرور.';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجّل مسبقاً. يمكنك تسجيل الدخول أو استعادة كلمة المرور.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة جداً. اختر كلمة مرور أقوى تطابق جميع الشروط.';
    case 'auth/too-many-requests':
      return 'تم إيقاف المحاولات مؤقتاً بسبب التكرار. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
    case 'auth/user-disabled':
      return 'تم تعطيل هذا الحساب لأسباب أمنية.';
    case 'auth/operation-not-allowed':
      return 'تسجيل الدخول بالبريد الإلكتروني غير مفعّل حالياً في إعدادات Firebase. فعّل خيار Email/Password من لوحة تحكم Firebase Authentication.';
    case 'auth/unauthorized-domain':
      return 'هذا النطاق غير مضاف في النطاقات المصرّح بها داخل Firebase Authentication (Settings ← Authorized domains).';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'الرابط غير صالح أو انتهت صلاحيته أو تم استخدامه مسبقاً. يرجى طلب رابط تحقق جديد أو تسجيل الدخول بالبريد وكلمة المرور.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'تم إلغاء نافذة تسجيل الدخول. يمكنك المحاولة مرة أخرى.';
    case 'auth/popup-blocked':
      return 'قام المتصفح بحظر نافذة تسجيل الدخول. يرجى السماح بالنوافذ المنبثقة ثم إعادة المحاولة.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالشبكة. تحقق من اتصال الإنترنت وحاول مجدداً.';
    case 'auth/requires-recent-login':
      return 'لأسباب أمنية، يرجى تسجيل الخروج وإعادة الدخول قبل إتمام هذا الإجراء.';
    default:
      return 'تعذر إتمام عملية المصادقة حالياً. يرجى المحاولة مرة أخرى.';
  }
}
