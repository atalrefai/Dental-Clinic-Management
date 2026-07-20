import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Calendar, CreditCard, FileText, Pill, Shield, Stethoscope, UserPlus,
} from "lucide-react";
import type { PatientTimelineItem, TimelineKind } from "@/lib/patient-timeline";
import { useI18n } from "@/lib/i18n";
import { Badge, Card, EmptyState } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

const KIND_ICON: Record<TimelineKind, React.ReactNode> = {
  appointment: <Calendar size={14} />,
  treatment: <Stethoscope size={14} />,
  invoice: <CreditCard size={14} />,
  claim: <Shield size={14} />,
  prescription: <Pill size={14} />,
  registered: <UserPlus size={14} />,
};

const KIND_LABEL: Record<TimelineKind, string> = {
  appointment: "history_event_appointment",
  treatment: "history_event_treatment",
  invoice: "history_event_invoice",
  claim: "history_event_claim",
  prescription: "prescriptions",
  registered: "registered_on",
};

function statusTone(s: string): "default" | "success" | "warning" | "danger" | "info" {
  if (["completed", "paid", "approved"].includes(s)) return "success";
  if (["scheduled", "confirmed", "issued", "submitted", "in_progress"].includes(s)) return "info";
  if (["partial", "under_review", "draft"].includes(s)) return "warning";
  if (["cancelled", "void", "rejected", "no_show"].includes(s)) return "danger";
  return "default";
}

function fmtDateTime(v: string, locale: string) {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleString(locale);
}

type Props = {
  items: PatientTimelineItem[];
  limit?: number;
  showFilters?: boolean;
  title?: string;
  compact?: boolean;
};

export function PatientTimeline({ items, limit, showFilters = false, title, compact }: Props) {
  const { t, lang } = useI18n();
  const locale = lang === "ar" ? "ar-AE" : "en-GB";
  const [filter, setFilter] = useState<TimelineKind | "all">("all");

  const filtered = useMemo(() => {
    const list = filter === "all" ? items : items.filter((i) => i.kind === filter);
    return limit ? list.slice(0, limit) : list;
  }, [items, filter, limit]);

  const kinds: (TimelineKind | "all")[] = [
    "all", "appointment", "treatment", "invoice", "claim", "prescription",
  ];

  if (!items.length) {
    return (
      <Card>
        <EmptyState label={t("no_timeline")} />
      </Card>
    );
  }

  return (
    <Card className={compact ? "!p-4" : undefined}>
      {title && <h3 className="font-semibold mb-4">{title}</h3>}

      {showFilters && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {kinds.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium border transition-colors",
                filter === k
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/30 text-muted-foreground hover:bg-muted/60",
              )}
            >
              {k === "all" ? t("all") : t(KIND_LABEL[k] as "timeline")}
            </button>
          ))}
        </div>
      )}

      <ol className="relative space-y-0 border-s-2 border-muted ms-2">
        {filtered.map((item) => {
          const inner = (
            <>
              <span className="absolute -start-[7px] top-1.5 h-3 w-3 rounded-full bg-primary ring-4 ring-background" />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {fmtDateTime(new Date(item.at).toISOString(), locale)}
                </span>
                <Badge tone="info">
                  <span className="inline-flex items-center gap-1">
                    {KIND_ICON[item.kind]}
                    {t(KIND_LABEL[item.kind] as "timeline")}
                  </span>
                </Badge>
                {item.status && (
                  <Badge tone={statusTone(item.status)}>{item.status.replace(/_/g, " ")}</Badge>
                )}
              </div>
              <div className="mt-1 text-sm font-medium">{item.title}</div>
              {item.detail && (
                <div className="text-sm text-muted-foreground mt-0.5">{item.detail}</div>
              )}
            </>
          );

          return (
            <li key={item.key} className="relative ps-6 pb-5 last:pb-0">
              {item.href ? (
                <Link
                  to={item.href as "/appointments"}
                  className="block rounded-lg -mx-2 px-2 py-1 hover:bg-muted/40 transition-colors"
                >
                  {inner}
                </Link>
              ) : (
                <div className="py-1">{inner}</div>
              )}
            </li>
          );
        })}
      </ol>

      {limit && items.length > limit && (
        <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1">
          <FileText size={12} />
          {t("dash_showing_recent").replace("{n}", String(limit))}
        </p>
      )}
    </Card>
  );
}
