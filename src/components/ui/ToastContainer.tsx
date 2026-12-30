import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToast } from '../../hooks/useToast';

const styles = {
  info: 'border-neon-cyan/40 bg-stage-card/95 text-zinc-100',
  success: 'border-neon-emerald/40 bg-stage-card/95 text-emerald-100',
  warning: 'border-neon-amber/40 bg-stage-card/95 text-amber-100',
  error: 'border-rose-500/40 bg-stage-card/95 text-rose-100',
};

const icons = {
  info: <Info className="h-4 w-4 shrink-0 text-neon-cyan" />,
  success: <CheckCircle2 className="h-4 w-4 shrink-0 text-neon-emerald" />,
  warning: <AlertTriangle className="h-4 w-4 shrink-0 text-neon-amber" />,
  error: <XCircle className="h-4 w-4 shrink-0 text-rose-400" />,
};

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  return (
    <div className="no-print pointer-events-none fixed right-4 top-4 z-[90] flex w-[min(92vw,360px)] flex-col gap-2">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-2xl backdrop-blur-md ${styles[toast.variant]}`}
          >
            <div className="mt-0.5">{icons[toast.variant]}</div>
            <p className="flex-1 text-sm font-medium leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Fechar aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
