import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, useCallback, useEffect, useRef, type DragEvent } from "react";
import { getOrgStructure, setEmployeeLineManager } from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { Badge, Card, EmptyState, Input } from "@/components/ui-kit";
import { GripVertical, Network, Search, Users } from "lucide-react";
import { toast } from "sonner";

type OrgRow = {
  id: number;
  full_name: string;
  role: string;
  department: string | null;
  status: string;
  reporting_to: number | null;
  employee_no: string | null;
};

type OrgNode = OrgRow & { children: OrgNode[] };

const ROOT_DROP = "__root__";

function buildTree(rows: OrgRow[]): OrgNode[] {
  const map = new Map<number, OrgNode>();
  for (const r of rows) map.set(r.id, { ...r, children: [] });
  const roots: OrgNode[] = [];
  for (const node of map.values()) {
    if (node.reporting_to != null && map.has(node.reporting_to)) {
      map.get(node.reporting_to)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortRec = (nodes: OrgNode[]) => {
    nodes.sort((a, b) => a.full_name.localeCompare(b.full_name));
    for (const n of nodes) sortRec(n.children);
  };
  sortRec(roots);
  return roots;
}

/** True if `candidateId` is `nodeId` or any descendant of it. */
function isDescendantOrSelf(rows: OrgRow[], nodeId: number, candidateId: number): boolean {
  if (nodeId === candidateId) return true;
  const kids = rows.filter((r) => r.reporting_to === nodeId);
  return kids.some((k) => isDescendantOrSelf(rows, k.id, candidateId));
}

function countDescendants(node: OrgNode): number {
  return node.children.reduce((n, c) => n + 1 + countDescendants(c), 0);
}

function TreeRow({
  node,
  depth,
  draggingId,
  overId,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  matchIds,
}: {
  node: OrgNode;
  depth: number;
  draggingId: number | null;
  overId: string | null;
  onDragStart: (e: DragEvent, id: number) => void;
  onDragOver: (target: string) => void;
  onDrop: (e: DragEvent, target: string) => void;
  onDragEnd: () => void;
  matchIds: Set<number> | null;
}) {
  const isDragging = draggingId === node.id;
  const isOver = overId === String(node.id);
  const dimmed = matchIds != null && !matchIds.has(node.id);
  const reports = countDescendants(node);

  return (
    <div className={isDragging ? "opacity-40" : undefined}>
      <div
        onDragOver={(e: DragEvent) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (draggingId !== node.id) onDragOver(String(node.id));
        }}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          onDrop(e, String(node.id));
        }}
        className={[
          "group flex items-center gap-2 rounded-lg border px-2.5 py-2 text-sm select-none transition-colors",
          isOver && !isDragging
            ? "border-primary bg-primary/10 ring-2 ring-primary/30"
            : "border-transparent hover:border-border hover:bg-accent/50",
          dimmed ? "opacity-35" : "",
        ].join(" ")}
        style={{ marginInlineStart: depth * 22 }}
      >
        <button
          type="button"
          draggable
          aria-label="Drag to reassign"
          title="Drag to reassign"
          className="shrink-0 cursor-grab active:cursor-grabbing touch-none p-0.5 rounded text-muted-foreground/70 hover:text-foreground hover:bg-muted"
          onDragStart={(e: DragEvent) => onDragStart(e, node.id)}
          onDragEnd={onDragEnd}
        >
          <GripVertical size={14} aria-hidden />
        </button>
        <div className="size-7 rounded-full bg-muted grid place-items-center text-[11px] font-semibold shrink-0">
          {node.full_name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-medium truncate leading-tight">{node.full_name}</div>
          <div className="text-[11px] text-muted-foreground truncate">
            {node.role}
            {node.department ? ` · ${node.department}` : ""}
            {node.employee_no ? ` · #${node.employee_no}` : ""}
          </div>
        </div>
        {reports > 0 && (
          <Badge tone="info">{reports}</Badge>
        )}
      </div>

      {node.children.length > 0 && (
        <div className="relative">
          <div
            className="absolute start-[11px] top-0 bottom-2 w-px bg-border"
            style={{ marginInlineStart: depth * 22 }}
            aria-hidden
          />
          {node.children.map((c) => (
            <TreeRow
              key={c.id}
              node={c}
              depth={depth + 1}
              draggingId={draggingId}
              overId={overId}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDrop={onDrop}
              onDragEnd={onDragEnd}
              matchIds={matchIds}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function OrgStructureTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const list = useServerFn(getOrgStructure);
  const setMgr = useServerFn(setEmployeeLineManager);
  const [q, setQ] = useState("");
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  /** Sync source of truth during a drag — React state updates can lag or cancel native DnD. */
  const draggingIdRef = useRef<number | null>(null);
  /** Local optimistic copy of reporting links */
  const [localRows, setLocalRows] = useState<OrgRow[] | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["org-structure"],
    queryFn: () => list(),
  });

  const serverRows = (data ?? []) as OrgRow[];
  const rows = localRows ?? serverRows;

  useEffect(() => {
    setLocalRows(null);
  }, [data]);

  const tree = useMemo(() => buildTree(rows), [rows]);

  const matchIds = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return null;
    const matched = new Set<number>();
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const r of rows) {
      const hay = `${r.full_name} ${r.role} ${r.department ?? ""} ${r.employee_no ?? ""}`.toLowerCase();
      if (!hay.includes(term)) continue;
      matched.add(r.id);
      // include ancestors so path stays visible
      let cur = r.reporting_to;
      while (cur != null) {
        matched.add(cur);
        cur = byId.get(cur)?.reporting_to ?? null;
      }
      // include descendants
      const addKids = (id: number) => {
        for (const c of rows.filter((x) => x.reporting_to === id)) {
          matched.add(c.id);
          addKids(c.id);
        }
      };
      addKids(r.id);
    }
    return matched;
  }, [q, rows]);

  const mut = useMutation({
    mutationFn: (d: { employee_id: number; reporting_to: number | null }) => setMgr({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["org-structure"] });
      qc.invalidateQueries({ queryKey: ["employees"] });
      qc.invalidateQueries({ queryKey: ["hr-overview"] });
    },
    onError: (e: Error, vars) => {
      // rollback optimistic
      setLocalRows(serverRows);
      toast.error(e.message);
      void vars;
    },
  });

  const applyMove = useCallback((employeeId: number, newManagerId: number | null) => {
    if (newManagerId === employeeId) return;
    const current = rows.find((r) => r.id === employeeId);
    if (!current) return;
    if ((current.reporting_to ?? null) === newManagerId) return;

    if (newManagerId != null && isDescendantOrSelf(rows, employeeId, newManagerId)) {
      toast.error(t("hr_org_cycle_blocked"));
      return;
    }

    const next = rows.map((r) =>
      r.id === employeeId ? { ...r, reporting_to: newManagerId } : r,
    );
    setLocalRows(next);
    mut.mutate({ employee_id: employeeId, reporting_to: newManagerId });
    const mgrName = newManagerId == null
      ? t("hr_org_top_level")
      : rows.find((r) => r.id === newManagerId)?.full_name ?? "";
    toast.success(`${current.full_name} → ${mgrName}`);
  }, [rows, mut, t]);

  const clearDrag = useCallback(() => {
    draggingIdRef.current = null;
    setDraggingId(null);
    setOverId(null);
  }, []);

  const handleDragStart = useCallback((e: DragEvent, id: number) => {
    e.dataTransfer.setData("text/plain", String(id));
    e.dataTransfer.effectAllowed = "move";
    draggingIdRef.current = id;
    // Defer visual state so the native drag session is not cancelled by a re-render
    requestAnimationFrame(() => {
      if (draggingIdRef.current === id) {
        setDraggingId(id);
        setOverId(null);
      }
    });
  }, []);

  const handleDrop = useCallback((e: DragEvent, target: string) => {
    const raw = e.dataTransfer.getData("text/plain") || String(draggingIdRef.current ?? "");
    const employeeId = Number(raw);
    clearDrag();
    if (!Number.isFinite(employeeId) || employeeId <= 0) return;
    const managerId = target === ROOT_DROP ? null : Number(target);
    if (target !== ROOT_DROP && !Number.isFinite(managerId)) return;
    applyMove(employeeId, managerId);
  }, [applyMove, clearDrag]);

  const onDragOverSafe = useCallback((target: string) => {
    setOverId((cur) => (cur === target ? cur : target));
  }, []);

  if (isLoading) return <Card><EmptyState label={t("loading")} /></Card>;
  if (serverRows.length === 0) return <Card><EmptyState label={t("no_data")} /></Card>;

  const rootOver = overId === ROOT_DROP;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div>
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <Network size={16} />{t("hr_org_tree")}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">{t("hr_org_dnd_hint")}</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="ps-8 h-9"
            placeholder={t("search")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {/* Root drop zone — make employee top-level */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          onDragOverSafe(ROOT_DROP);
        }}
        onDrop={(e) => {
          e.preventDefault();
          handleDrop(e, ROOT_DROP);
        }}
        className={[
          "rounded-lg border-2 border-dashed px-4 py-3 text-sm flex items-center gap-2 transition-colors",
          rootOver
            ? "border-primary bg-primary/10 text-primary"
            : "border-muted-foreground/25 text-muted-foreground",
        ].join(" ")}
      >
        <Users size={16} />
        {t("hr_org_drop_top")}
      </div>

      <Card className="!p-2 sm:!p-3 min-h-[420px] max-h-[min(75vh,720px)] overflow-auto">
        <div className="space-y-0.5">
          {tree.map((n) => (
            <TreeRow
              key={n.id}
              node={n}
              depth={0}
              draggingId={draggingId}
              overId={overId}
              onDragStart={handleDragStart}
              onDragOver={onDragOverSafe}
              onDrop={handleDrop}
              onDragEnd={clearDrag}
              matchIds={matchIds}
            />
          ))}
        </div>
      </Card>

      <p className="text-[11px] text-muted-foreground">
        {t("hr_org_count").replace("{n}", String(rows.length))}
        {mut.isPending ? ` · ${t("saving")}` : ""}
      </p>
    </div>
  );
}
