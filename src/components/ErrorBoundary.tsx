import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع أثناء الاتصال بقاعدة البيانات.',
    };
  }

  override componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('Application ErrorBoundary caught:', error, errorInfo);
    }
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  override render() {
    if (this.state.hasError) {
      let displayDetail = 'تعذر إتمام العملية في الوقت الحالي. يرجى إعادة تحميل التطبيق.';
      if (import.meta.env.DEV) {
        displayDetail = this.state.message;
        try {
          const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string };
          if (parsed && parsed.error) {
            displayDetail = `تعذر إتمام العملية (${parsed.operationType ?? 'sync'}): ${parsed.error}`;
          }
        } catch {
          // Keep raw message in dev if not JSON
        }
      }

      return (
        <div
          dir="rtl"
          className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-900"
        >
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 space-y-5">
            <div className="flex items-center gap-3 text-red-700">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h1 className="text-xl font-bold font-display">تعذر تحميل بيانات أرباح مشروعي</h1>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              واجه التطبيق مشكلة مؤقتة أثناء المزامنة مع Firebase. يمكنك إعادة المحاولة لتحديث الاتصال.
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs font-mono text-slate-600 break-words">
              {displayDetail}
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              <RotateCw className="w-4 h-4" aria-hidden="true" />
              <span>إعادة تحميل التطبيق</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
