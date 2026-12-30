import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useUIStore } from '../store/uiStore';
import { cn } from '../utils';

export function ToastContainer() {
  const toasts = useUIStore((s) => s.toasts);
  const dismissToast = useUIStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-24 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-md',
            toast.type === 'success' &&
              'border-emerald-500/30 bg-zinc-900/95 text-emerald-200',
            toast.type === 'error' && 'border-rose-500/30 bg-zinc-900/95 text-rose-200',
            toast.type === 'info' && 'border-zinc-700/80 bg-zinc-900/95 text-zinc-200'
          )}
        >
          {toast.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          )}
          {toast.type === 'error' && (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          )}
          {toast.type === 'info' && <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />}
          <span className="flex-1 leading-relaxed">{toast.text}</span>
          <button
            onClick={() => dismissToast(toast.id)}
            className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
