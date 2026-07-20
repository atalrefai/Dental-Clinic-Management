import { type ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone: string;
  loading?: boolean;
  href?: LinkProps["to"];
  trend?: { value: number; label: string };
  subtitle?: string;
};

export function StatCard({ label, value, icon, tone, loading, href, trend, subtitle }: StatCardProps) {
  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className={cn("size-12 rounded-xl grid place-items-center shrink-0", tone)}>
          {icon}
        </div>
        {trend && !loading && (
          <div
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
              trend.value >= 0 ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive",
            )}
          >
            {trend.value >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {Math.abs(trend.value)}%
          </div>
        )}
      </div>
      <div className="mt-4">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        <div className="text-2xl font-bold tracking-tight mt-1 tabular-nums">
          {loading ? <span className="inline-block h-7 w-20 rounded bg-muted animate-pulse" /> : value}
        </div>
        {(subtitle || trend?.label) && !loading && (
          <div className="text-[11px] text-muted-foreground mt-1">{subtitle ?? trend?.label}</div>
        )}
      </div>
    </>
  );

  const className =
    "card-surface p-5 transition-all hover:shadow-lg hover:border-primary/20 " +
    (href ? "cursor-pointer group" : "");

  if (href) {
    return (
      <Link to={href} className={className}>
        {inner}
      </Link>
    );
  }
  return <div className={className}>{inner}</div>;
}
