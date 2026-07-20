import {
  type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes,
  type ButtonHTMLAttributes, forwardRef, useEffect, useId, useMemo, useRef, useState,
} from "react";
import { createPortal } from "react-dom";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={"card-surface p-5 " + className}>{children}</div>;
}

export function PageHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-5">
      <h2 className="text-xl font-semibold">{title}</h2>
      {action}
    </div>
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "success" }>(
  function Button({ variant = "primary", className = "", ...p }, ref) {
    const styles = {
      primary: "bg-primary text-primary-foreground hover:opacity-90",
      secondary: "bg-secondary text-secondary-foreground hover:bg-accent",
      ghost: "hover:bg-accent text-foreground",
      danger: "bg-destructive text-destructive-foreground hover:opacity-90",
      success: "bg-success text-success-foreground hover:opacity-90",
    }[variant];
    return (
      <button
        ref={ref}
        className={`inline-flex items-center justify-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${styles} ${className}`}
        {...p}
      />
    );
  },
);

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className = "", ...p }, ref) {
    return <input ref={ref} className={`w-full h-9 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring ${className}`} {...p} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className = "", children, ...p }, ref) {
    return <select ref={ref} className={`w-full h-9 rounded-md border bg-background px-2 text-sm outline-none focus:ring-2 focus:ring-ring/40 ${className}`} {...p}>{children}</select>;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className = "", ...p }, ref) {
    return <textarea ref={ref} className={`w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/40 ${className}`} {...p} />;
  },
);

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted-foreground mb-1 block">{label}</span>
      {children}
    </label>
  );
}

/** Right-side panel for forms — same API as former centered Modal. */
export function Modal({
  open, onClose, title, children, wide, widthClass,
}: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; widthClass?: string;
}) {
  const resolvedWidth = widthClass ?? (wide ? "max-w-3xl" : "max-w-lg");
  return (
    <SidePanel open={open} onClose={onClose} title={title} widthClass={resolvedWidth}>
      {children}
    </SidePanel>
  );
}

/** Stack of open side panels so Escape closes only the topmost one. */
const sidePanelStack: Array<() => void> = [];
let sidePanelScrollLocks = 0;

/** Right-side slide-over panel for forms, details, and confirmations. */
export function SidePanel({
  open, onClose, title, subtitle, children, widthClass = "max-w-lg", flush = false, zClass = "z-50",
}: {
  open: boolean; onClose: () => void; title: string; subtitle?: ReactNode; children: ReactNode; widthClass?: string;
  /** When true, no padding on the body — child owns layout (e.g. sticky form footer). */
  flush?: boolean;
  /** Stacking layer — raise for nested panels (e.g. confirm over a form panel). */
  zClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    sidePanelStack.push(onClose);
    sidePanelScrollLocks += 1;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (sidePanelStack[sidePanelStack.length - 1] === onClose) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const idx = sidePanelStack.lastIndexOf(onClose);
      if (idx >= 0) sidePanelStack.splice(idx, 1);
      sidePanelScrollLocks = Math.max(0, sidePanelScrollLocks - 1);
      if (sidePanelScrollLocks === 0) document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className={`fixed inset-0 ${zClass} flex justify-end`}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
      <div
        className={`relative z-10 h-full w-full ${widthClass} bg-card border-s shadow-xl flex flex-col animate-in slide-in-from-right duration-200`}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-semibold leading-tight">{title}</h3>
              {subtitle ? <div className="text-xs text-muted-foreground mt-1 leading-snug">{subtitle}</div> : null}
            </div>
            <button type="button" className="text-muted-foreground hover:text-foreground text-xl leading-none shrink-0" onClick={onClose} aria-label="Close">×</button>
          </div>
        </div>
        <div className={`overflow-y-auto flex-1 flex flex-col min-h-0 ${flush ? "" : "p-5"}`}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export type ComboboxOption = { value: string; label: string };

/** Searchable autocomplete input that writes the selected value into a hidden field (for form submit). */
export function Combobox({
  name,
  options,
  defaultValue = "",
  placeholder,
  allowCustom = true,
}: {
  name: string;
  options: ComboboxOption[];
  defaultValue?: string;
  placeholder?: string;
  /** When true, free-text values not in the list are allowed. */
  allowCustom?: boolean;
}) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(defaultValue);
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(defaultValue);
    setValue(defaultValue);
  }, [defaultValue]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 80);
    return options.filter((o) =>
      o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q),
    ).slice(0, 80);
  }, [options, query]);

  const pick = (opt: ComboboxOption) => {
    setValue(opt.value);
    setQuery(opt.label);
    setOpen(false);
  };

  return (
    <div className="relative" ref={wrapRef}>
      <input type="hidden" name={name} value={value} />
      <input
        className="w-full h-9 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring"
        value={query}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          const v = e.target.value;
          setQuery(v);
          setValue(allowCustom ? v : "");
          setOpen(true);
        }}
        onBlur={() => {
          if (!allowCustom) {
            const match = options.find(
              (o) => o.value === value || o.label.toLowerCase() === query.trim().toLowerCase(),
            );
            if (match) {
              setValue(match.value);
              setQuery(match.label);
            } else {
              setValue("");
              setQuery("");
            }
          } else if (query.trim() && !value) {
            setValue(query.trim());
          }
        }}
      />
      {open && filtered.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-40 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-card shadow-lg text-sm"
        >
          {filtered.map((opt) => (
            <li key={opt.value}>
              <button
                type="button"
                role="option"
                className="w-full text-start px-3 py-2 hover:bg-accent"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(opt)}
              >
                {opt.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="card-surface overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-muted-foreground">
          <tr>{head.map((h, i) => <th key={i} className="text-start font-medium px-4 py-2.5">{h}</th>)}</tr>
        </thead>
        <tbody className="[&>tr]:border-t">{children}</tbody>
      </table>
    </div>
  );
}

export function Badge({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "success" | "warning" | "danger" | "info" }) {
  const s = {
    default: "bg-muted text-muted-foreground",
    success: "bg-success/15 text-success",
    warning: "bg-warning/20 text-foreground",
    danger: "bg-destructive/15 text-destructive",
    info: "bg-primary/10 text-primary",
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${s}`}>{children}</span>;
}

export function EmptyState({ label }: { label: string }) {
  return <div className="text-center text-muted-foreground py-10 text-sm">{label}</div>;
}

/** Right-side confirmation panel (replaces centered AlertDialog / browser `confirm()` / `alert()`). */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  confirming = false,
  danger = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  confirming?: boolean;
  danger?: boolean;
}) {
  return (
    <SidePanel open={open} onClose={onClose} title={title} widthClass="max-w-md" zClass="z-[60]">
      <div className="flex flex-col gap-5 flex-1">
        {description ? (
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        ) : null}
        <div className="mt-auto flex flex-wrap gap-2 justify-end pt-2">
          <Button type="button" variant="secondary" disabled={confirming} onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={danger ? "danger" : "primary"}
            disabled={confirming}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </SidePanel>
  );
}
