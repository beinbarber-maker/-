import { EmailAuthPanel } from './EmailAuthPanel';
import { SummaryEmeraldCard } from './SummaryEmeraldCard';

interface WelcomeShowcaseProps {
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string, rememberDevice: boolean) => Promise<void>;
  onEmailRegister: (email: string, password: string, rememberDevice: boolean) => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
  onClearMessages: () => void;
  authBusy: boolean;
  authError: string | null;
  authNotice: string | null;
}

export function WelcomeShowcase({
  onGoogleSignIn,
  onEmailSignIn,
  onEmailRegister,
  onPasswordReset,
  onClearMessages,
  authBusy,
  authError,
  authNotice,
}: WelcomeShowcaseProps) {
  return (
    <main
      id="top"
      className="max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-8 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-3.5 sm:space-y-5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-start">
        <div id="showcase" className="lg:col-span-5">
          <SummaryEmeraldCard grandTotal={0} monthlyTotal={0} dailyTotal={0} />
        </div>

        <div id="entry-preview" className="lg:col-span-7">
          <EmailAuthPanel
            authBusy={authBusy}
            authError={authError}
            authNotice={authNotice}
            onEmailSignIn={onEmailSignIn}
            onEmailRegister={onEmailRegister}
            onPasswordReset={onPasswordReset}
            onGoogleSignIn={onGoogleSignIn}
            onClearMessages={onClearMessages}
          />
        </div>
      </div>
    </main>
  );
}
