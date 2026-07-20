import { ChevronDown, ChevronUp, LayoutGrid, RotateCcw } from "lucide-react";
import {
  ALL_DASHBOARD_WIDGETS,
  DEFAULT_WIDGETS_BY_ROLE,
  WIDGET_LABEL_KEYS,
  type DashboardWidgetId,
} from "@/lib/dashboard-widgets";
import type { SystemRole } from "@/lib/page-access";
import { useI18n } from "@/lib/i18n";
import { Button, Card } from "@/components/ui-kit";

type Props = {
  role: SystemRole;
  widgets: DashboardWidgetId[];
  onToggle: (id: DashboardWidgetId) => void;
  onMove: (id: DashboardWidgetId, dir: -1 | 1) => void;
  onReset: () => void;
};

export function WidgetCustomizer({ role, widgets, onToggle, onMove, onReset }: Props) {
  const { t } = useI18n();
  const roleAllowed = new Set(DEFAULT_WIDGETS_BY_ROLE[role]);
  const options = ALL_DASHBOARD_WIDGETS.filter((w) => roleAllowed.has(w));

  return (
    <Card>
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <LayoutGrid size={18} className="text-primary" />
          {t("dash_customize_widgets")}
        </h3>
        <Button variant="secondary" onClick={onReset}>
          <RotateCcw size={14} /> {t("dash_reset_layout")}
        </Button>
      </div>
      <ul className="space-y-2">
        {options.map((id) => {
          const visible = widgets.includes(id);
          const idx = widgets.indexOf(id);
          return (
            <li
              key={id}
              className="flex items-center gap-2 rounded-lg border px-3 py-2 bg-muted/10"
            >
              <input
                type="checkbox"
                checked={visible}
                onChange={() => onToggle(id)}
                className="rounded border-input"
              />
              <span className="flex-1 text-sm">{t(WIDGET_LABEL_KEYS[id] as "dash_widget_alerts")}</span>
              {visible && (
                <div className="flex gap-0.5">
                  <button
                    type="button"
                    disabled={idx <= 0}
                    onClick={() => onMove(id, -1)}
                    className="p-1 rounded hover:bg-muted disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={idx < 0 || idx >= widgets.length - 1}
                    onClick={() => onMove(id, 1)}
                    className="p-1 rounded hover:bg-muted disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ChevronDown size={14} />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
