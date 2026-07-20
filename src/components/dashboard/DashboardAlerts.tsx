import type { ReactNode } from "react";
import {
  AlertTriangle, Bell, Calendar, ChevronRight, Receipt, ShieldX, Users,
} from "lucide-react";
import type { DashboardAlert } from "@/lib/functions/dashboard.functions";
import { useI18n } from "@/lib/i18n";
import { Badge, Card } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

const ICONS: Record<DashboardAlert["type"], ReactNode> = {
  appointment: <Calendar size={18} />,
  stock: <AlertTriangle size={18} />,
  claim: <ShieldX size={18} />,
  leave: <Users size={18} />,
};

const SEVERITY: Record<DashboardAlert["severity"], string> = {
  info: "bg-primary/10 text-primary border-primary/20",
  warning: "bg-warning/15 text-foreground border-warning/30",
  danger: "bg-destructive/10 text-destructive border-destructive/20",
};

export function DashboardAlerts({ alerts }: { alerts: DashboardAlert[] }) {
  const { t } = useI18n();

  if (!alerts.length) {
    return (
      <Card className="border-dashed">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Bell size={20} />
          <span className="text-sm">{t("dash_no_alerts")}</span>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <h3 className="font-semibold flex items-center gap-2 mb-4">
        <Bell size={18} className="text-primary" />
        {t("dash_alerts_title")}
        <Badge tone="info">{alerts.length}</Badge>
      </h3>
      <ul className="space-y-2">
        {alerts.map((a) => (
          <li key={a.id}>
            <a
              href={a.href}
              className={cn(
                "flex items-center gap-3 rounded-lg border p-3 transition-colors hover:opacity-90",
                SEVERITY[a.severity],
              )}
            >
              <div className="shrink-0">{ICONS[a.type]}</div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm">{t(a.titleKey as "dash_alert_today_appts")}</div>
                <div className="text-xs opacity-80 truncate">
                  {a.titleKey === "dash_alert_outstanding" ? a.message : `${a.message} ${t("dash_items")}`}
                </div>
              </div>
              {a.count !== undefined && (
                <span className="text-lg font-bold tabular-nums">{a.count}</span>
              )}
              {a.titleKey === "dash_alert_outstanding" && <Receipt size={16} className="shrink-0" />}
              <ChevronRight size={16} className="shrink-0 opacity-60" />
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}
