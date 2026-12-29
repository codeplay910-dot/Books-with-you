import { BookOpen } from "lucide-react";
import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";

export const buttonClass = {
  primary: "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-green px-5 font-medium text-white transition-colors hover:bg-green-dark disabled:opacity-50",
  secondary: "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-control bg-surface px-5 font-medium text-ink transition-colors hover:border-green disabled:opacity-50",
};
export function Button({ variant = "primary", type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonClass }) {
  return <button type={type} className={buttonClass[variant]} {...props} />;
}

export function TextField({ id, label, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      <input id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
        className="min-h-11 w-full rounded-lg border border-control bg-surface px-3" {...props} />
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}

/** Native <dialog>: focus trapping and Escape come from the browser. */
export function Modal({ open, title, onClose, closeLabel, children }: { open: boolean; title: string; onClose: () => void; closeLabel: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className="m-auto w-[min(32rem,92vw)] rounded-card bg-surface p-6 backdrop:bg-ink/50">
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      {children}
      <div className="mt-4"><Button variant="secondary" onClick={onClose}>{closeLabel}</Button></div>
    </dialog>
  );
}

export const Skeleton = ({ className = "h-4 w-full" }: { className?: string }) =>
  <div aria-hidden="true" className={`animate-pulse rounded bg-line/60 ${className}`} />;

export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line bg-surface p-8 text-center text-muted">
      <BookOpen size={40} aria-hidden className="mx-auto mb-3 text-green" />
      <p>{message}</p>{action && <div className="mt-4">{action}</div>}
    </div>
  );
}
