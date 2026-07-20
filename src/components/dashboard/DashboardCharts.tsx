import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Card } from "@/components/ui-kit";
import { useI18n } from "@/lib/i18n";

const revenueConfig = {
  revenue: { label: "Revenue", color: "var(--brand)" },
};

const apptConfig = {
  count: { label: "Appointments", color: "var(--brand)" },
};

function formatDay(day: string, lang: string) {
  const d = new Date(day + "T12:00:00");
  return d.toLocaleDateString(lang === "ar" ? "ar-AE" : "en-GB", { day: "numeric", month: "short" });
}

export function RevenueChart({
  data,
  title,
  loading,
}: {
  data: { day: string; revenue: number }[];
  title: string;
  loading?: boolean;
}) {
  const { lang } = useI18n();
  const chartData = data.map((d) => ({ ...d, label: formatDay(d.day, lang) }));

  return (
    <Card className="!p-0 overflow-hidden">
      <div className="px-5 pt-5 pb-2">
        <h3 className="font-semibold text-sm">{title}</h3>
      </div>
      {loading ? (
        <div className="h-[220px] mx-5 mb-5 rounded-lg bg-muted/50 animate-pulse" />
      ) : chartData.length === 0 ? (
        <div className="h-[220px] grid place-items-center text-sm text-muted-foreground">—</div>
      ) : (
        <ChartContainer config={revenueConfig} className="h-[220px] w-full px-2 pb-4 aspect-auto">
          <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-revenue)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--color-revenue)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} />
            <YAxis tickLine={false} axisLine={false} tickMargin={4} fontSize={11} width={48} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(v) => [`AED ${Number(v).toLocaleString()}`, undefined]}
                />
              }
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="var(--color-revenue)"
              fill="url(#revenueFill)"
              strokeWidth={2}
            />
          </AreaChart>
        </ChartContainer>
      )}
    </Card>
  );
}

export function AppointmentsChart({
  data,
  title,
  loading,
}: {
  data: { day: string; count: number }[];
  title: string;
  loading?: boolean;
}) {
  const { lang } = useI18n();
  const chartData = data.map((d) => ({ ...d, label: formatDay(d.day, lang) }));

  return (
    <Card className="!p-0 overflow-hidden">
      <div className="px-5 pt-5 pb-2">
        <h3 className="font-semibold text-sm">{title}</h3>
      </div>
      {loading ? (
        <div className="h-[220px] mx-5 mb-5 rounded-lg bg-muted/50 animate-pulse" />
      ) : chartData.length === 0 ? (
        <div className="h-[220px] grid place-items-center text-sm text-muted-foreground">—</div>
      ) : (
        <ChartContainer config={apptConfig} className="h-[220px] w-full px-2 pb-4 aspect-auto">
          <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} />
            <YAxis tickLine={false} axisLine={false} tickMargin={4} fontSize={11} width={32} allowDecimals={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="count" fill="var(--color-count)" radius={[6, 6, 0, 0]} maxBarSize={40} />
          </BarChart>
        </ChartContainer>
      )}
    </Card>
  );
}
