import { useEffect, useId, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { searchPatients } from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";

export type PatientOption = {
  id: number;
  file_no: string | null;
  full_name: string;
  full_name_ar?: string | null;
  phone?: string | null;
};

type Props = {
  value: number | null;
  onChange: (id: number | null, patient?: PatientOption | null) => void;
  className?: string;
  placeholder?: string;
};

function labelOf(p: PatientOption) {
  const file = p.file_no ? `${p.file_no} · ` : "";
  const ar = p.full_name_ar ? ` (${p.full_name_ar})` : "";
  return `${file}${p.full_name}${ar}`;
}

/** Debounced searchable patient picker (server-side autocomplete). */
export function PatientSearch({ value, onChange, className = "", placeholder }: Props) {
  const { t } = useI18n();
  const searchFn = useServerFn(searchPatients);
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<PatientOption[]>([]);
  const [selectedLabel, setSelectedLabel] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedIdRef = useRef<number | null>(value);

  useEffect(() => {
    selectedIdRef.current = value;
    if (value === null) {
      setSelectedLabel("");
      setQuery("");
    }
  }, [value]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const runSearch = (q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchFn({ data: { q: q.trim() || null, page: 1, page_size: 20 } });
        setRows((res.rows ?? []) as PatientOption[]);
      } catch {
        setRows([]);
      } finally {
        setLoading(false);
      }
    }, 280);
  };

  const pick = (p: PatientOption) => {
    selectedIdRef.current = p.id;
    setSelectedLabel(labelOf(p));
    setQuery(labelOf(p));
    setOpen(false);
    onChange(p.id, p);
  };

  const clear = () => {
    selectedIdRef.current = null;
    setSelectedLabel("");
    setQuery("");
    setRows([]);
    onChange(null, null);
  };

  return (
    <div className={`relative min-w-[240px] max-w-md flex-1 ${className}`} ref={wrapRef}>
      <div className="flex gap-1">
        <input
          className="w-full h-9 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring"
          value={query}
          placeholder={placeholder ?? t("search_patients")}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          onFocus={() => {
            setOpen(true);
            if (!rows.length) runSearch(query === selectedLabel ? "" : query);
          }}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            if (selectedIdRef.current !== null && v !== selectedLabel) {
              selectedIdRef.current = null;
              setSelectedLabel("");
              onChange(null, null);
            }
            setOpen(true);
            runSearch(v);
          }}
        />
        {value !== null && (
          <button
            type="button"
            className="h-9 px-2 rounded-md border text-xs text-muted-foreground hover:bg-accent"
            onClick={clear}
            title={t("clear")}
          >
            ×
          </button>
        )}
      </div>
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-40 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-card shadow-lg text-sm"
        >
          {loading && (
            <li className="px-3 py-2 text-muted-foreground text-xs">{t("loading")}…</li>
          )}
          {!loading && rows.length === 0 && (
            <li className="px-3 py-2 text-muted-foreground text-xs">{t("no_data")}</li>
          )}
          {!loading &&
            rows.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  role="option"
                  className={`w-full text-start px-3 py-2 hover:bg-accent ${value === p.id ? "bg-accent/60" : ""}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(p)}
                >
                  <div className="font-medium">{p.full_name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {[p.file_no, p.phone, p.full_name_ar].filter(Boolean).join(" · ")}
                  </div>
                </button>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
