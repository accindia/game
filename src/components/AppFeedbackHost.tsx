import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Info,
  XCircle,
  X,
  HelpCircle,
} from 'lucide-react';
import {
  ConfirmRequest,
  ToastItem,
  dismissToast,
  resolveActiveConfirm,
  subscribeConfirm,
  subscribeToasts,
} from '../utils/appFeedback';

export const AppFeedbackHost: React.FC = () => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);

  useEffect(() => {
    const unsubToasts = subscribeToasts(setToasts);
    const unsubConfirm = subscribeConfirm(setConfirmReq);
    return () => {
      unsubToasts();
      unsubConfirm();
    };
  }, []);

  useEffect(() => {
    if (!confirmReq) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        resolveActiveConfirm(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmReq]);

  return (
    <>
      {/* Global Non-Blocking Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-4 right-3 sm:right-5 z-[250] flex flex-col gap-2 max-w-sm w-[calc(100vw-24px)] pointer-events-none"
        >
          {toasts.map((toast) => {
            const styles =
              toast.variant === 'success'
                ? 'bg-emerald-950/95 border-emerald-400/60 text-emerald-50'
                : toast.variant === 'warning'
                ? 'bg-amber-950/95 border-amber-400/60 text-amber-50'
                : toast.variant === 'error'
                ? 'bg-rose-950/95 border-rose-400/60 text-rose-50'
                : 'bg-slate-900/95 border-blue-400/50 text-slate-50';

            const Icon =
              toast.variant === 'success'
                ? CheckCircle2
                : toast.variant === 'warning'
                ? AlertTriangle
                : toast.variant === 'error'
                ? XCircle
                : Info;

            const iconColor =
              toast.variant === 'success'
                ? 'text-emerald-400'
                : toast.variant === 'warning'
                ? 'text-amber-300'
                : toast.variant === 'error'
                ? 'text-rose-400'
                : 'text-sky-400';

            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto rounded-2xl border px-3.5 py-3 shadow-2xl backdrop-blur-md flex items-start gap-2.5 text-xs font-semibold leading-relaxed animate-fadeIn ${styles}`}
              >
                <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
                <span className="flex-1 break-words">{toast.message}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="p-0.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white cursor-pointer shrink-0"
                  aria-label="सूचना बंद करें"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Global Accessible Confirm Dialog */}
      {confirmReq && (
        <div
          className="fixed inset-0 z-[260] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => resolveActiveConfirm(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="acc-confirm-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4 text-slate-900"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1 flex-1">
                <h3 id="acc-confirm-title" className="text-sm font-black text-slate-900">
                  {confirmReq.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                  {confirmReq.message}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => resolveActiveConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition"
              >
                {confirmReq.cancelLabel || 'रद्द करें'}
              </button>
              <button
                type="button"
                onClick={() => resolveActiveConfirm(true)}
                className="px-4 py-2 rounded-xl bg-[#2874f0] hover:bg-blue-700 text-white text-xs font-black cursor-pointer shadow-sm transition"
              >
                {confirmReq.confirmLabel || 'हाँ, जारी रखें'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
