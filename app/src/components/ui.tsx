import { createContext, useCallback, useContext, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Loader2, X } from "lucide-react";
import { useBack } from "../lib/back";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "dark" | "ghost" | "danger" | "soft"; loading?: boolean; block?: boolean;
};
export function Btn({ variant = "primary", loading, block, className, children, disabled, ...p }: BtnProps) {
  const v = {
    primary: "bg-primary text-ink", dark: "bg-ink text-white", ghost: "bg-white text-ink border border-line",
    danger: "bg-bad text-white", soft: "bg-primary/15 text-ink",
  }[variant];
  return (
    <button type="button" {...p} disabled={disabled || loading}
      className={cx("inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition-transform duration-150 active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100", v, block && "w-full", className)}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function IconBtn({ label, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...p}
      className={cx("inline-flex size-11 items-center justify-center rounded-xl text-ink transition-transform duration-150 active:scale-90 disabled:opacity-40", className)}>
      {children}
    </button>
  );
}

export const Card = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cx("rounded-card border border-line bg-white p-4", className)}>{children}</div>
);

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useBack(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="animate-fade absolute inset-0 bg-ink/55" onClick={onClose} />
      <div className="animate-rise relative max-h-[90dvh] w-full overflow-y-auto rounded-t-[22px] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <IconBtn label="Tutup" onClick={onClose} className="-mr-2"><X className="size-5" /></IconBtn>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Confirm({ open, title, text, action, danger, loading, onClose, onConfirm, extra }: {
  open: boolean; title: string; text: ReactNode; action: string; danger?: boolean; loading?: boolean;
  onClose: () => void; onConfirm: () => void; extra?: ReactNode;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-[15px] leading-relaxed text-mute">{text}</p>
      {extra}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Btn variant="ghost" onClick={onClose}>Batal</Btn>
        <Btn variant={danger ? "danger" : "dark"} loading={loading} onClick={onConfirm}>{action}</Btn>
      </div>
    </Sheet>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-mute">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className="flex min-h-12 w-full items-center justify-between rounded-xl border border-line px-3.5 text-left">
      <span className="text-[15px] font-semibold">{label}</span>
      <span className={cx("relative h-7 w-12 rounded-full transition-colors", checked ? "bg-ok" : "bg-line")}>
        <span className={cx("absolute top-1 size-5 rounded-full bg-white transition-transform", checked ? "translate-x-6" : "translate-x-1")} />
      </span>
    </button>
  );
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary/15 text-ink">{icon}</div>
      <p className="font-display text-lg font-bold">{title}</p>
      {text && <p className="mt-1 max-w-[28ch] text-sm text-mute">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cx("skeleton", className)} />;

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="m-4 rounded-card border border-bad/30 bg-white p-4" role="alert">
      <p className="flex items-center gap-2 font-semibold text-bad"><AlertCircle className="size-5" /> Data belum bisa dimuat</p>
      <p className="mt-1 text-sm text-mute">{error instanceof Error ? error.message : "Coba lagi."}</p>
      <Btn variant="dark" className="mt-3" onClick={onRetry}>Coba lagi</Btn>
    </div>
  );
}

export function PageHeader({ title, sub, right, onBack }: { title: string; sub?: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <header className="flex items-center gap-1 px-4 pb-3 pt-[calc(1rem+env(safe-area-inset-top))]">
      {onBack && <IconBtn label="Kembali" onClick={onBack} className="-ml-2"><span className="text-2xl leading-none">‹</span></IconBtn>}
      <div className="min-w-0 flex-1">
        {sub && <p className="truncate text-sm text-mute">{sub}</p>}
        <h1 className="font-display text-2xl font-bold leading-tight">{title}</h1>
      </div>
      {right}
    </header>
  );
}

// ---------- notifikasi ----------
type ToastKind = "ok" | "error";
const ToastCtx = createContext<(msg: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ id: number; msg: string; kind: ToastKind } | null>(null);
  const show = useCallback((msg: string, kind: ToastKind = "ok") => setT({ id: Date.now(), msg, kind }), []);
  useEffect(() => { if (!t) return; const h = setTimeout(() => setT(null), 3200); return () => clearTimeout(h); }, [t]);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-[60] flex justify-center px-4">
        {t && (
          <div key={t.id} className="animate-rise flex max-w-sm items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white shadow-lift">
            {t.kind === "ok" ? <CheckCircle2 className="size-5 shrink-0 text-gold" /> : <AlertCircle className="size-5 shrink-0 text-[#FF8A78]" />}
            {t.msg}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  );
}
