import { useCallback, useEffect, useState } from "react";
import type { SystemRole } from "@/lib/page-access";
import {
  type DashboardWidgetId,
  DEFAULT_WIDGETS_BY_ROLE,
  loadDashboardLayout,
  resetDashboardLayout,
  saveDashboardLayout,
} from "@/lib/dashboard-widgets";

export function useDashboardLayout(userId: number | undefined, role: SystemRole | undefined) {
  const [widgets, setWidgets] = useState<DashboardWidgetId[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!userId || !role) return;
    setWidgets(loadDashboardLayout(userId, role));
    setReady(true);
  }, [userId, role]);

  const persist = useCallback(
    (next: DashboardWidgetId[]) => {
      if (!userId) return;
      setWidgets(next);
      saveDashboardLayout(userId, next);
    },
    [userId],
  );

  const toggleWidget = useCallback(
    (id: DashboardWidgetId) => {
      persist(
        widgets.includes(id) ? widgets.filter((w) => w !== id) : [...widgets, id],
      );
    },
    [widgets, persist],
  );

  const moveWidget = useCallback(
    (id: DashboardWidgetId, dir: -1 | 1) => {
      const idx = widgets.indexOf(id);
      if (idx < 0) return;
      const next = [...widgets];
      const swap = idx + dir;
      if (swap < 0 || swap >= next.length) return;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      persist(next);
    },
    [widgets, persist],
  );

  const reset = useCallback(() => {
    if (!userId || !role) return;
    setWidgets(resetDashboardLayout(userId, role));
  }, [userId, role]);

  const isVisible = useCallback((id: DashboardWidgetId) => widgets.includes(id), [widgets]);

  const defaults = role ? DEFAULT_WIDGETS_BY_ROLE[role] : [];

  return { widgets, ready, toggleWidget, moveWidget, reset, isVisible, defaults };
}
