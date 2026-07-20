import { TrendingDown, TrendingUp } from "lucide-react";
import type { DashboardComparison } from "@/lib/functions/dashboard.functions";
import { useI18n } from "@/lib/i18n";
import { Card } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

type Item = {
  labelKey: string;
  comparison: DashboardComparison;
  format?: (n: number) => string;
};

export function ComparisonPanel({ items }: { items: Item[] }) {
  const { t } = useI18n();

  return (
    <Card>
      <h3 className="font-semibold mb-4">{t("dash_month_comparison")}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {items.map((item) => {
          const { current, previous, changePct } = item.comparison;
          const fmt = item.format ?? ((n: number) => n.toLocaleString());
          const up = changePct !== null && changePct >= 0;

          return (
            <div key={item.labelKey} className="rounded-xl border bg-muted/20 p-4">
              <div className="text-xs font-medium text-muted-foreground">{t(item.labelKey as "month_revenue")}</div>
              <div className="text-2xl font-bold mt-1 tabular-nums">{fmt(current)}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {t("dash_prev_month")}: {fmt(previous)}
              </div>
              {changePct !== null && (
                <div
                  className={cn(
                    "inline-flex items-center gap-1 mt-2 text-xs font-medium rounded-full px-2 py-0.5",
                    up ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive",
                  )}
                >
                  {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  {Math.abs(changePct)}% {t("vs_last_month")}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
