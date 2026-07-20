import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  createTreatment, currentUser, deleteTreatment, deleteTreatmentFile, getTreatmentFile,
  listClinicalMaterials, listDiagnosesWithProcedures, listEmployees, listToothHistory, listTreatmentFiles, listTreatments,
  reorderTreatments, updateTreatment, updateTreatmentStatus, uploadTreatmentFile,
  setAttachmentCompareRole,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, PageHeader, Select,
  SidePanel, Table, Textarea,
} from "@/components/ui-kit";
import { PatientSearch } from "@/components/PatientSearch";
import {
  TOOTH_SURFACES, TOOTH_REGIONS, cuspPartsFor, rootPartsFor, surfaceKey,
  toothNameKeys, type DentitionMode, type RegionPick, type ToothRegion,
} from "@/components/dental/types";
import {
  AppointmentLinkField,
  AuditTrailPanel,
  ChairsidePanel,
  ConsentBillingPanel,
  filterTreatments,
  MaterialStockMapPanel,
  PatientViewPanel,
  PhaseSelect,
  PrescriptionsPanel,
  PrintPlanDocument,
  ProductivityPanel,
  TemplatesPanel,
  TreatmentAlertsBar,
  TreatmentFilters,
  TreatmentModeToolbar,
  usePhaseStatusMutations,
} from "@/components/treatments/AdvancedPanels";
import { TreatmentPlansPanel } from "@/components/treatments/TreatmentPlansPanel";
import {
  ChevronLeft, ChevronRight, ClipboardList, Download, Eye, FileImage, FileText, GripVertical,
  Image as ImageIcon, Loader2, Paperclip, Pencil, Plus, Stethoscope, Trash2, UserRound, X,
} from "lucide-react";

const DentalArch3D = lazy(() =>
  import("@/components/dental/DentalArch3D").then((m) => ({ default: m.DentalArch3D })),
);

export const Route = createFileRoute("/_app/treatments")({
  validateSearch: (s: Record<string, unknown>) => ({
    patient: typeof s.patient === "string" || typeof s.patient === "number" ? String(s.patient) : "",
    appointment: typeof s.appointment === "string" || typeof s.appointment === "number" ? String(s.appointment) : "",
    plan: typeof s.plan === "string" || typeof s.plan === "number" ? String(s.plan) : "",
  }),
  component: Page,
});

type TFn = (k: string) => string;

function regionLabel(t: TFn, region: string | null | undefined): string {
  if (!region || region === "whole") return t("surface_whole");
  if (region === "crown") return t("region_crown");
  if (region === "root") return t("region_root");
  return t(`surface_${region}`);
}

function partLabel(t: TFn, part: string): string {
  return t(`part_${part}`);
}

function splitParts(raw: string | null | undefined): string[] {
  return (raw ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

/** "Occlusal — Mesiobuccal Cusp, Distal Cusp" style summary for tables. */
function regionWithParts(t: TFn, row: any): string {
  const region = regionLabel(t, row.tooth_surface);
  const parts = splitParts(row.tooth_parts);
  if (!parts.length) return region;
  return `${region} — ${parts.map((p) => partLabel(t, p)).join(", ")}`;
}

function toothFullName(t: TFn, fdi: string): string {
  const n = Number(fdi);
  if (!Number.isFinite(n) || n < 11 || n > 85) return fdi;
  const { quadKey, typeKey } = toothNameKeys(n);
  return `${t(quadKey)} ${t(typeKey)}`;
}

type Emp = {
  id: number;
  full_name: string;
  role?: string | null;
  status?: string | null;
  user_id?: number | null;
};

/** Match signed-in user to an employee dentist (login link first, then name/role heuristics). */
function resolveSessionDentistId(
  user: { id: number; full_name: string; role: string } | null | undefined,
  employees: Emp[],
): string {
  if (!user) return "";
  const active = employees.filter((e) => !e.status || e.status === "active");
  const pool = active.length ? active : employees;

  // Strongest signal: employee linked to this login account.
  const byLogin = pool.find((e) => e.user_id != null && Number(e.user_id) === Number(user.id));
  if (byLogin) return String(byLogin.id);

  const dentists = pool.filter((e) => /dentist|doctor|طبيب|أسنان/i.test(e.role || ""));
  const candidates = dentists.length > 0 ? dentists : pool;

  const name = user.full_name.trim().toLowerCase();
  if (name) {
    const exact = candidates.find((e) => e.full_name.trim().toLowerCase() === name);
    if (exact) return String(exact.id);

    const fuzzy = candidates.find((e) => {
      const en = e.full_name.trim().toLowerCase();
      return en.includes(name) || name.includes(en);
    });
    if (fuzzy) return String(fuzzy.id);
  }

  if (user.role === "dentist" && dentists.length === 1) return String(dentists[0].id);
  return "";
}

/** Local `YYYY-MM-DDTHH:mm` for `<input type="datetime-local">`. */
function nowDatetimeLocal() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}T${h}:${min}`;
}

/** Normalize DB / form values into datetime-local format. */
function toDatetimeLocal(value: string | null | undefined): string {
  if (!value) return "";
  const s = String(value).trim();
  if (!s) return "";
  // Already datetime-local
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return s.slice(0, 16);
  // MySQL DATETIME / ISO
  const normalized = s.replace(" ", "T").replace(/Z$/, "");
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(normalized)) return normalized.slice(0, 16);
  // Date-only → midday local display default keeps date stable
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s}T00:00`;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "";
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}T${h}:${min}`;
}

/** Convert datetime-local / date string to MySQL `YYYY-MM-DD HH:mm:ss`. */
function toMysqlDatetime(value: string | null | undefined): string | null {
  if (!value) return null;
  const local = toDatetimeLocal(value) || nowDatetimeLocal();
  const [date, time] = local.split("T");
  if (!date) return null;
  const hhmm = (time || "00:00").slice(0, 5);
  return `${date} ${hhmm}:00`;
}

function formatPerformedAt(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(String(value).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) {
    const s = String(value);
    return s.length >= 16 ? s.slice(0, 16).replace("T", " ") : s.slice(0, 10);
  }
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Page() {
  const { t, lang } = useI18n();
  const qc = useQueryClient();

  const listE = useServerFn(listEmployees);
  const listT = useServerFn(listTreatments);
  const createT = useServerFn(createTreatment);
  const updT = useServerFn(updateTreatmentStatus);
  const updateT = useServerFn(updateTreatment);
  const reorderT = useServerFn(reorderTreatments);
  const delT = useServerFn(deleteTreatment);
  const getUser = useServerFn(currentUser);

  const [patientId, setPatientId] = useState<number | null>(null);
  const [pick, setPick] = useState<RegionPick | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [detailsId, setDetailsId] = useState<number | null>(null);
  const [attachmentsId, setAttachmentsId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const [orderedTreatments, setOrderedTreatments] = useState<any[]>([]);
  const [dragId, setDragId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"clinical" | "chairside" | "patient" | "reports">("clinical");
  const [dentition, setDentition] = useState<DentitionMode>("permanent");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPhase, setFilterPhase] = useState("");
  const [filterDentist, setFilterDentist] = useState("");
  const [filterSearch, setFilterSearch] = useState("");
  const [consentSelected, setConsentSelected] = useState<number[]>([]);
  const [sharedAppointmentId, setSharedAppointmentId] = useState("");
  const [activePlanId, setActivePlanId] = useState<number | null>(null);
  const [tablePage, setTablePage] = useState(1);
  const [tablePageSize, setTablePageSize] = useState(30);

  const search = Route.useSearch();

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const pid = search.patient ? Number(search.patient) : NaN;
    if (Number.isFinite(pid) && pid > 0) setPatientId(pid);
    if (search.appointment) setSharedAppointmentId(search.appointment);
    const planId = search.plan ? Number(search.plan) : NaN;
    if (Number.isFinite(planId) && planId > 0) setActivePlanId(planId);
  }, [search.patient, search.appointment, search.plan]);
  useEffect(() => setPick(null), [patientId]);
  useEffect(() => {
    setOrderedTreatments([]);
    setDragId(null);
    setDragOverId(null);
    setConsentSelected([]);
    setSharedAppointmentId("");
    setTablePage(1);
  }, [patientId]);

  useEffect(() => {
    setTablePage(1);
  }, [filterStatus, filterPhase, filterDentist, filterSearch, activePlanId, tablePageSize]);

  const employees = useQuery({ queryKey: ["employees"], queryFn: () => listE() });
  const sessionUser = useQuery({ queryKey: ["currentUser"], queryFn: () => getUser() });
  const treatments = useQuery({
    queryKey: ["treatments", patientId],
    queryFn: () => listT({ data: { patient_id: patientId! } }),
    enabled: patientId !== null,
  });

  const { statusMut: chairStatusMut, phaseMut: chairPhaseMut } = usePhaseStatusMutations(patientId);
  useEffect(() => {
    setOrderedTreatments(treatments.data ? [...treatments.data] : []);
  }, [treatments.data]);

  const dentistEmployees = useMemo(() => {
    const list = (employees.data ?? []) as Emp[];
    const matched = list.filter((e) => /dentist|doctor|طبيب|أسنان/i.test(e.role || ""));
    let rows = (matched.length > 0 ? matched : list)
      .filter((e) => !e.status || e.status === "active")
      .slice();
    const sessionId = resolveSessionDentistId(sessionUser.data ?? null, list);
    if (sessionId && !rows.some((e) => String(e.id) === sessionId)) {
      const linked = list.find((e) => String(e.id) === sessionId);
      if (linked) rows = [...rows, linked];
    }
    return rows.sort((a, b) => a.full_name.localeCompare(b.full_name));
  }, [employees.data, sessionUser.data]);

  const sessionDentistId = useMemo(
    () => resolveSessionDentistId(sessionUser.data ?? null, (employees.data ?? []) as Emp[]),
    [sessionUser.data, employees.data],
  );

  const toothStatus = useMemo(() => {
    const map = new Map<string, string>();
    (treatments.data ?? []).forEach((tr: any) => {
      if (!tr.tooth_no) return;
      if (tr.tooth_surface && tr.tooth_surface !== "whole") return;
      if (!map.has(tr.tooth_no) || tr.status !== "completed") {
        map.set(tr.tooth_no, tr.status);
      }
    });
    return map;
  }, [treatments.data]);

  const regionStatus = useMemo(() => {
    const map = new Map<string, string>();
    const put = (k: string, status: string) => {
      if (!map.has(k) || status !== "completed") map.set(k, status);
    };
    (treatments.data ?? []).forEach((tr: any) => {
      if (!tr.tooth_no || !tr.tooth_surface || tr.tooth_surface === "whole") return;
      const parts = splitParts(tr.tooth_parts);
      if (parts.length) {
        // Sub-region treatment: shade only the named cusps/roots.
        for (const p of parts) put(surfaceKey(tr.tooth_no, p), tr.status);
      } else {
        put(surfaceKey(tr.tooth_no, tr.tooth_surface), tr.status);
      }
    });
    return map;
  }, [treatments.data]);

  const filteredTreatments = useMemo(() => {
    if (!activePlanId) return orderedTreatments;
    return orderedTreatments.filter((tr: any) => tr.plan_id === activePlanId);
  }, [orderedTreatments, activePlanId]);

  const createMut = useMutation({
    mutationFn: async (items: any[]) => {
      for (const d of items) {
        await createT({
          data: {
            ...d,
            plan_id: activePlanId ?? d.plan_id ?? null,
            appointment_id: d.appointment_id ?? (sharedAppointmentId ? Number(sharedAppointmentId) : null),
          },
        });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["treatments", patientId] });
      setFormOpen(false);
    },
  });
  const updMut = useMutation({
    mutationFn: (d: { id: number; status: any }) => updT({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["treatments", patientId] }),
  });
  const editMut = useMutation({
    mutationFn: (d: any) => updateT({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["treatments", patientId] });
      setEditId(null);
    },
  });
  const delMut = useMutation({
    mutationFn: (id: number) => delT({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["treatments", patientId] }),
  });
  const reorderMut = useMutation({
    mutationFn: (ordered_ids: number[]) =>
      reorderT({ data: { patient_id: patientId!, ordered_ids } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["treatments", patientId] }),
    onError: () => qc.invalidateQueries({ queryKey: ["treatments", patientId] }),
  });

  const moveTreatment = (fromId: number, toId: number) => {
    if (fromId === toId) return;
    setOrderedTreatments((list) => {
      const next = [...list];
      const fromIdx = next.findIndex((r) => Number(r.id) === fromId);
      const toIdx = next.findIndex((r) => Number(r.id) === toId);
      if (fromIdx < 0 || toIdx < 0) return list;
      const [item] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, item);
      reorderMut.mutate(next.map((r) => Number(r.id)));
      return next;
    });
  };

  const filteredOrdered = useMemo(
    () =>
      filterTreatments(filteredTreatments, {
        status: filterStatus,
        phase: filterPhase,
        dentistId: filterDentist,
        search: filterSearch,
      }),
    [filteredTreatments, filterStatus, filterPhase, filterDentist, filterSearch],
  );

  const tableTotal = filteredOrdered.length;
  const tableTotalPages = Math.max(1, Math.ceil(tableTotal / tablePageSize));
  const tableFrom = tableTotal === 0 ? 0 : (tablePage - 1) * tablePageSize + 1;
  const tableTo = Math.min(tablePage * tablePageSize, tableTotal);
  const pagedOrdered = useMemo(() => {
    const start = (tablePage - 1) * tablePageSize;
    return filteredOrdered.slice(start, start + tablePageSize);
  }, [filteredOrdered, tablePage, tablePageSize]);

  useEffect(() => {
    if (tablePage > tableTotalPages) setTablePage(tableTotalPages);
  }, [tablePage, tableTotalPages]);

  const detailsRow = detailsId != null
    ? orderedTreatments.find((tr: any) => tr.id === detailsId)
      ?? (treatments.data ?? []).find((tr: any) => tr.id === detailsId)
    : null;
  const attachmentsRow = attachmentsId != null
    ? orderedTreatments.find((tr: any) => tr.id === attachmentsId)
      ?? (treatments.data ?? []).find((tr: any) => tr.id === attachmentsId)
    : null;
  const editRow = editId != null
    ? orderedTreatments.find((tr: any) => tr.id === editId)
      ?? (treatments.data ?? []).find((tr: any) => tr.id === editId)
    : null;

  const viewerLabels = useMemo(() => ({
    front: t("view_front"),
    right: t("view_right"),
    left: t("view_left"),
    lingual: t("view_lingual"),
    occlusalUpper: t("view_occlusal_upper"),
    occlusalLower: t("view_occlusal_lower"),
    both: t("jaw_both"),
    upper: t("jaw_upper"),
    lower: t("jaw_lower"),
    openBite: t("open_bite"),
    labels: t("show_labels"),
    views: t("views"),
    jaw: t("jaw"),
    gums: t("show_gums"),
    resetView: t("reset_view"),
    lighting: t("lighting"),
    straightArch: t("straight_arch"),
  }), [t]);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("treatment_plan")}
        action={
          <Button disabled={!patientId} onClick={() => setFormOpen(true)}>
            <Plus size={16} /> {t("add_treatment")}
          </Button>
        }
      />

      <Card>
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-sm font-medium">{t("patient")}:</span>
          <PatientSearch value={patientId} onChange={(id) => setPatientId(id)} />
          <div className="ms-auto flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
            <LegendDot color="bg-primary/70" label={t("planned")} />
            <LegendDot color="bg-warning" label={t("in_progress")} />
            <LegendDot color="bg-destructive/80" label={t("completed")} />
            <LegendDot color="bg-muted-foreground/40" label={t("cancelled")} />
          </div>
        </div>
      </Card>

      {patientId ? (
        <>
          <TreatmentModeToolbar
            t={t}
            mode={viewMode}
            onMode={setViewMode}
            onPrint={() => window.print()}
            dentition={dentition}
            onDentition={setDentition}
          />
          <TreatmentAlertsBar t={t} patientId={patientId} />
          <PrintPlanDocument
            t={t}
            patientName={`${t("patient")} #${patientId}`}
            treatments={orderedTreatments}
          />
        </>
      ) : null}

      {patientId && viewMode === "chairside" ? (
        <ChairsidePanel
          t={t}
          treatments={orderedTreatments}
          onStatus={(id, status) => chairStatusMut.mutate({ id, status })}
          onPhase={(id, phase) => chairPhaseMut.mutate({ id, phase })}
        />
      ) : null}

      {patientId && viewMode === "patient" ? (
        <PatientViewPanel t={t} treatments={orderedTreatments} />
      ) : null}

      {patientId && viewMode === "reports" ? (
        <div className="space-y-4 print:hidden">
          <ProductivityPanel t={t} patientId={patientId} />
          <AuditTrailPanel t={t} patientId={patientId} />
        </div>
      ) : null}

      {patientId && viewMode === "clinical" ? (
        <div className="grid gap-4 xl:grid-cols-[1fr_340px] print:hidden">
          <Card>
            <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
              <div>
                <div className="text-sm font-medium">{t("tooth_chart_3d")}</div>
                <p className="text-xs text-muted-foreground mt-0.5">{t("tooth_chart_3d_hint")}</p>
              </div>
            </div>
            {mounted ? (
              <Suspense
                fallback={
                  <div className="h-[560px] grid place-items-center text-sm text-muted-foreground border rounded-lg bg-muted/30">
                    {t("loading_3d")}
                  </div>
                }
              >
                <DentalArch3D
                  toothStatuses={toothStatus}
                  regionStatuses={regionStatus}
                  selected={pick}
                  dentition={dentition}
                  onPick={(toothNo, region, part) =>
                    setPick({ toothNo, region, parts: part ? [part] : [] })
                  }
                  hint={t("dental_3d_controls")}
                  labels={viewerLabels}
                />
              </Suspense>
            ) : (
              <div className="h-[560px] grid place-items-center text-sm text-muted-foreground border rounded-lg bg-muted/30">
                {t("loading_3d")}
              </div>
            )}
          </Card>

          <ToothPanel
            t={t}
            patientId={patientId!}
            pick={pick}
            onChangeRegion={(region) => pick && setPick({ ...pick, region, parts: [] })}
            onChangeParts={(parts) => pick && setPick({ ...pick, parts })}
            onClear={() => setPick(null)}
            onAdd={() => setFormOpen(true)}
            onOpenDetails={(id) => setDetailsId(id)}
            onEdit={(id) => setEditId(id)}
          />
        </div>
      ) : !patientId ? (
        <Card><EmptyState label={t("select_patient")} /></Card>
      ) : null}

      {patientId && viewMode === "clinical" && (
        <div className="space-y-4 print:hidden">
          <TreatmentPlansPanel
            t={t}
            patientId={patientId}
            dentistId={sessionDentistId ? Number(sessionDentistId) : null}
            treatments={orderedTreatments}
            activePlanId={activePlanId}
            onSelectPlan={setActivePlanId}
          />
          <TemplatesPanel
            t={t}
            patientId={patientId}
            dentistId={sessionDentistId ? Number(sessionDentistId) : null}
            toothNo={pick?.toothNo ?? null}
            appointmentId={sharedAppointmentId ? Number(sharedAppointmentId) : null}
            lang={lang}
          />
          <ConsentBillingPanel
            t={t}
            patientId={patientId}
            treatments={orderedTreatments}
            selectedIds={consentSelected}
            onToggle={(id) =>
              setConsentSelected((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
              )
            }
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <PrescriptionsPanel
              t={t}
              patientId={patientId}
              treatmentId={detailsId}
              dentistId={sessionDentistId ? Number(sessionDentistId) : null}
            />
            <Card>
              <div className="text-sm font-medium mb-2">{t("linked_appointment")}</div>
              <AppointmentLinkField
                t={t}
                patientId={patientId}
                value={sharedAppointmentId}
                onChange={setSharedAppointmentId}
              />
              <p className="text-xs text-muted-foreground mt-2">{t("appointment_link_hint")}</p>
            </Card>
          </div>
          <MaterialStockMapPanel t={t} lang={lang} />
        </div>
      )}

      {patientId && viewMode === "clinical" && (
        <>
          <Card className="print:hidden">
            <TreatmentFilters
              t={t}
              status={filterStatus}
              phase={filterPhase}
              dentistId={filterDentist}
              search={filterSearch}
              dentists={dentistEmployees}
              onStatus={setFilterStatus}
              onPhase={setFilterPhase}
              onDentist={setFilterDentist}
              onSearch={setFilterSearch}
            />
          </Card>
          {(!treatments.data || treatments.data.length === 0) ? (
            <Card><EmptyState label={t("no_data")} /></Card>
          ) : (
            <div className="space-y-2 print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">{t("drag_to_reorder")}</p>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground whitespace-nowrap">{t("per_page")}</span>
                  <Select
                    value={String(tablePageSize)}
                    onChange={(e) => setTablePageSize(Number(e.target.value))}
                    className="w-24 h-8 text-xs"
                  >
                    <option value="30">30</option>
                    <option value="50">50</option>
                    <option value="100">100</option>
                  </Select>
                </div>
              </div>
              <Table
                head={[
                  "",
                  t("tooth"),
                  t("region"),
                  t("procedure"),
                  t("phase"),
                  t("diagnosis"),
                  t("materials"),
                  t("dentist"),
                  t("performed_on"),
                  t("price"),
                  t("status"),
                  t("actions"),
                ]}
              >
                {pagedOrdered.map((tr: any) => {
                  const id = Number(tr.id);
                  const isDragging = dragId === id;
                  const isOver = dragOverId === id && dragId !== id;
                  return (
                    <tr
                      key={tr.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (dragOverId !== id) setDragOverId(id);
                      }}
                      onDragLeave={() => setDragOverId((cur) => (cur === id ? null : cur))}
                      onDrop={(e) => {
                        e.preventDefault();
                        const from = Number(e.dataTransfer.getData("text/plain") || dragId);
                        setDragId(null);
                        setDragOverId(null);
                        if (Number.isFinite(from)) moveTreatment(from, id);
                      }}
                      className={[
                        pick && tr.tooth_no === pick.toothNo ? "bg-primary/5" : "",
                        isDragging ? "opacity-50" : "",
                        isOver ? "bg-primary/10 ring-1 ring-inset ring-primary/30" : "",
                      ].filter(Boolean).join(" ") || undefined}
                    >
                      <td className="px-2 py-2.5 w-8 text-muted-foreground">
                        <button
                          type="button"
                          draggable
                          aria-label={t("drag_to_reorder")}
                          title={t("drag_to_reorder")}
                          className="cursor-grab active:cursor-grabbing touch-none p-1 rounded hover:bg-muted"
                          onDragStart={(e) => {
                            setDragId(id);
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", String(id));
                          }}
                          onDragEnd={() => {
                            setDragId(null);
                            setDragOverId(null);
                          }}
                        >
                          <GripVertical size={14} aria-hidden />
                        </button>
                      </td>
                      <td className="px-4 py-2.5 font-mono">{tr.tooth_no ?? "—"}</td>
                      <td className="px-4 py-2.5 text-xs max-w-[180px]">
                        {tr.tooth_no ? regionWithParts(t, tr) : "—"}
                      </td>
                      <td className="px-4 py-2.5 font-medium">{tr.procedure_name}</td>
                      <td className="px-4 py-2.5 text-xs">{t(`phase_${tr.phase || "execution"}`)}</td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs max-w-[160px] truncate">{tr.diagnosis ?? "—"}</td>
                      <td className="px-4 py-2.5 text-xs max-w-[120px] truncate">{tr.materials ?? "—"}</td>
                      <td className="px-4 py-2.5">{tr.dentist_name ?? "—"}</td>
                      <td className="px-4 py-2.5 text-xs whitespace-nowrap">{formatPerformedAt(tr.performed_on)}</td>
                      <td className="px-4 py-2.5">
                        {Number(tr.price).toFixed(2)}
                        {Number(tr.is_invoiced) ? (
                          <span className="ms-1 text-[10px] text-muted-foreground">✓</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5">
                        <Select
                          className="h-8 text-xs"
                          value={tr.status}
                          onChange={(e) => updMut.mutate({ id: tr.id, status: e.target.value })}
                        >
                          <option value="planned">{t("planned")}</option>
                          <option value="in_progress">{t("in_progress")}</option>
                          <option value="completed">{t("completed")}</option>
                          <option value="cancelled">{t("cancelled")}</option>
                        </Select>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1">
                          {Number(tr.attachment_count) > 0 ? (
                            <Button
                              variant="ghost"
                              className="text-primary"
                              title={`${t("attachments")}${Number(tr.attachment_count) > 1 ? ` (${tr.attachment_count})` : ""}`}
                              onClick={() => setAttachmentsId(tr.id)}
                            >
                              <Paperclip size={14} />
                            </Button>
                          ) : null}
                          <Button variant="ghost" onClick={() => setDetailsId(tr.id)} title={t("view_details")}>
                            <Eye size={14} />
                          </Button>
                          <Button variant="ghost" onClick={() => setEditId(tr.id)} title={t("edit")}>
                            <Pencil size={14} />
                          </Button>
                          <Button variant="ghost" onClick={() => setDeleteId(tr.id)} title={t("delete")}>
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </Table>
              {tableTotal > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm pt-1">
                  <span className="text-muted-foreground">
                    {t("showing")} {tableFrom}–{tableTo} {t("of")} {tableTotal}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      disabled={tablePage <= 1}
                      onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft size={16} />{t("prev")}
                    </Button>
                    <span className="tabular-nums px-2">
                      {tablePage} / {tableTotalPages}
                    </span>
                    <Button
                      variant="secondary"
                      disabled={tablePage >= tableTotalPages}
                      onClick={() => setTablePage((p) => p + 1)}
                    >
                      {t("next")}<ChevronRight size={16} />
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </>
      )}

      <SidePanel
        open={formOpen}
        onClose={() => setFormOpen(false)}
        widthClass="max-w-xl"
        flush
        title={t("clinical_charting")}
        subtitle={
          pick
            ? `${t("tooth")} ${pick.toothNo} · ${toothFullName(t, pick.toothNo)} · ${regionLabel(t, pick.region)}`
            : t("add_treatment")
        }
      >
        <TreatmentForm
          patientId={patientId!}
          planId={activePlanId}
          initialPick={pick}
          dentists={dentistEmployees}
          sessionDentistId={sessionDentistId}
          sessionUserName={sessionUser.data?.full_name ?? null}
          appointmentId={sharedAppointmentId}
          dentition={dentition}
          onCancel={() => setFormOpen(false)}
          onSubmit={(items) => createMut.mutate(items)}
          submitting={createMut.isPending}
          errorMessage={createMut.error ? (createMut.error as Error).message : null}
          t={t}
        />
      </SidePanel>

      {detailsRow && (
        <TreatmentDetailsModal
          t={t}
          row={detailsRow}
          onClose={() => setDetailsId(null)}
          onEdit={() => {
            setDetailsId(null);
            setEditId(detailsRow.id);
          }}
        />
      )}

      {attachmentsRow && (
        <TreatmentAttachmentsSidebar
          t={t}
          row={attachmentsRow}
          onClose={() => setAttachmentsId(null)}
        />
      )}

      {editRow && (
        <EditTreatmentModal
          t={t}
          row={editRow}
          dentists={dentistEmployees}
          onClose={() => setEditId(null)}
          onSubmit={(data) => editMut.mutate(data)}
          submitting={editMut.isPending}
          errorMessage={editMut.error ? (editMut.error as Error).message : null}
        />
      )}

      <ConfirmDialog
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title={t("confirm_delete")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        confirming={delMut.isPending}
        onConfirm={() => {
          if (deleteId == null) return;
          delMut.mutate(deleteId, { onSettled: () => setDeleteId(null) });
        }}
      />
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className={`inline-block size-2.5 rounded-full ${color}`} />{label}</span>;
}

const STATUS_TONE: Record<string, "info" | "warning" | "success" | "danger" | "default"> = {
  planned: "info",
  in_progress: "warning",
  completed: "danger",
  cancelled: "default",
};

/**
 * Side panel: selected tooth identity, region switcher, sub-region anatomy
 * (named roots — single pick; cusps — multi pick) and per-tooth history.
 */
function ToothPanel({
  t, patientId, pick, onChangeRegion, onChangeParts, onClear, onAdd, onOpenDetails, onEdit,
}: {
  t: TFn;
  patientId: number;
  pick: RegionPick | null;
  onChangeRegion: (r: ToothRegion) => void;
  onChangeParts: (parts: string[]) => void;
  onClear: () => void;
  onAdd: () => void;
  onOpenDetails: (id: number) => void;
  onEdit?: (id: number) => void;
}) {
  const listHistory = useServerFn(listToothHistory);
  const { data: history = [], isLoading } = useQuery({
    queryKey: ["tooth-history", patientId, pick?.toothNo],
    queryFn: () => listHistory({ data: { patient_id: patientId, tooth_no: pick!.toothNo } }),
    enabled: !!pick?.toothNo,
  });
  const treatments = history as any[];
  if (!pick) {
    return (
      <Card className="h-fit">
        <EmptyState label={t("no_tooth_selected")} />
      </Card>
    );
  }

  const fdi = Number(pick.toothNo);
  const rootParts = Number.isFinite(fdi) ? rootPartsFor(fdi) : [];
  const cuspParts = Number.isFinite(fdi) ? cuspPartsFor(fdi) : [];
  const parts = pick.parts ?? [];

  const toggleCusp = (p: string) =>
    onChangeParts(parts.includes(p) ? parts.filter((x) => x !== p) : [...parts, p]);
  const pickRoot = (p: string) => onChangeParts(parts.includes(p) ? [] : [p]);

  const partChip = (p: string, active: boolean, onClick: () => void) => (
    <button
      key={p}
      type="button"
      onClick={onClick}
      className={`rounded-full px-2.5 py-1 text-xs border transition-colors ${
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-background hover:bg-accent border-border"
      }`}
    >
      {partLabel(t, p)}
    </button>
  );

  return (
    <Card className="h-fit space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono">{pick.toothNo}</span>
            <Badge tone="info">{t("fdi_label")}</Badge>
          </div>
          <div className="text-sm text-muted-foreground mt-0.5">
            {toothFullName(t, pick.toothNo)}
          </div>
        </div>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground"
          onClick={onClear}
          title={t("clear_selection")}
        >
          <X size={16} />
        </button>
      </div>

      <div>
        <div className="text-xs font-medium text-muted-foreground mb-1.5">{t("selected_region")}</div>
        <div className="flex flex-wrap gap-1.5">
          {TOOTH_REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onChangeRegion(r)}
              className={`rounded-full px-2.5 py-1 text-xs border transition-colors ${
                pick.region === r
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background hover:bg-accent border-border"
              }`}
            >
              {regionLabel(t, r)}
            </button>
          ))}
        </div>
      </div>

      {pick.region === "root" && rootParts.length > 0 && (
        <div>
          <div className="text-xs font-medium text-muted-foreground mb-1.5">
            {t("select_root_prompt")}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rootParts.map((p) => partChip(p, parts.includes(p), () => pickRoot(p)))}
          </div>
        </div>
      )}

      {pick.region === "occlusal" && cuspParts.length > 0 && (
        <div>
          <div className="text-xs font-medium text-muted-foreground mb-1.5">
            {t("select_cusps_prompt")}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {cuspParts.map((p) => partChip(p, parts.includes(p), () => toggleCusp(p)))}
          </div>
        </div>
      )}

      <Button className="w-full" onClick={onAdd}>
        <Plus size={15} /> {t("add_treatment_for_selection")}
      </Button>

      <div>
        <div className="text-xs font-medium text-muted-foreground mb-2">{t("tooth_history")}</div>
        {isLoading ? (
          <p className="text-xs text-muted-foreground">{t("loading")}</p>
        ) : treatments.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("no_tooth_history")}</p>
        ) : (
          <ul className="space-y-2">
            {treatments.map((tr: any) => (
              <li key={tr.id} className="rounded-lg border p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDetails(tr.id)}
                    className="flex-1 min-w-0 text-start hover:opacity-80"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{tr.procedure_name}</span>
                      <Badge tone={STATUS_TONE[tr.status] ?? "default"}>{t(tr.status)}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                      <span>{regionWithParts(t, tr)}</span>
                      {tr.diagnosis ? <span className="truncate">· {tr.diagnosis}</span> : null}
                    </div>
                  </button>
                  <div className="flex shrink-0 gap-0.5">
                    <Button variant="ghost" title={t("view_details")} onClick={() => onOpenDetails(tr.id)}>
                      <Eye size={13} />
                    </Button>
                    {onEdit ? (
                      <Button variant="ghost" title={t("edit")} onClick={() => onEdit(tr.id)}>
                        <Pencil size={13} />
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

type DiagnosisRow = {
  id: number;
  code: string;
  details: string;
  details_ar: string | null;
  price: number;
  active: number;
};

type ProcedureRow = {
  id: number;
  diagnosis_id: number;
  code: string;
  name: string;
  name_ar: string | null;
  price: number;
  active: number;
};

type DiagnosisWithProcs = DiagnosisRow & {
  procedures: ProcedureRow[];
};

function diagnosisLabel(d: Pick<DiagnosisRow, "details" | "details_ar">, lang: string) {
  if (lang === "ar" && d.details_ar?.trim()) return d.details_ar.trim();
  return d.details;
}

function procedureLabel(p: Pick<ProcedureRow, "name" | "name_ar">, lang: string) {
  if (lang === "ar" && p.name_ar?.trim()) return p.name_ar.trim();
  return p.name;
}

/** Multi-select diagnosis codes with autocomplete from the diagnoses lookup table. */
function DiagnosisCodePicker({
  diagnoses,
  selectedCodes,
  onChange,
  t,
  lang,
  autoFocus,
}: {
  diagnoses: DiagnosisRow[];
  selectedCodes: string[];
  onChange: (codes: string[]) => void;
  t: TFn;
  lang: string;
  autoFocus?: boolean;
}) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const byCode = useMemo(() => {
    const m = new Map<string, DiagnosisRow>();
    for (const d of diagnoses) m.set(d.code, d);
    return m;
  }, [diagnoses]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const unused = diagnoses.filter((d) => !selectedCodes.includes(d.code));
    if (!q) return unused.slice(0, 60);
    return unused
      .filter(
        (d) =>
          d.code.toLowerCase().includes(q) ||
          d.details.toLowerCase().includes(q) ||
          (d.details_ar ?? "").toLowerCase().includes(q),
      )
      .slice(0, 60);
  }, [diagnoses, query, selectedCodes]);

  const addCode = (code: string) => {
    const row = byCode.get(code);
    if (!row || selectedCodes.includes(code)) return;
    onChange([...selectedCodes, code]);
    setQuery("");
    setOpen(false);
  };

  const tryAddFromQuery = () => {
    const q = query.trim();
    if (!q) return;
    const exact = diagnoses.find((d) => d.code.toLowerCase() === q.toLowerCase());
    if (exact && !selectedCodes.includes(exact.code)) {
      addCode(exact.code);
      return;
    }
    if (filtered.length === 1) addCode(filtered[0].code);
  };

  return (
    <div className="space-y-2">
      {selectedCodes.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedCodes.map((code) => {
            const row = byCode.get(code);
            const label = row ? diagnosisLabel(row, lang) : "";
            return (
              <span
                key={code}
                className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-1 text-xs"
              >
                <span className="font-mono font-semibold tabular-nums">{code}</span>
                {row ? (
                  <span
                    className="max-w-[10rem] truncate text-muted-foreground"
                    dir={lang === "ar" && row.details_ar?.trim() ? "rtl" : undefined}
                    title={label}
                  >
                    {label}
                  </span>
                ) : null}
                <button
                  type="button"
                  className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label={t("remove_diagnosis_code")}
                  onClick={() => onChange(selectedCodes.filter((c) => c !== code))}
                >
                  <X size={12} />
                </button>
              </span>
            );
          })}
        </div>
      ) : null}

      <div className="relative" ref={wrapRef}>
        <Input
          value={query}
          autoFocus={autoFocus}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          placeholder={t("diagnosis_code_search")}
          className="font-mono"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              tryAddFromQuery();
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        {open && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-40 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-card shadow-lg text-sm"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-muted-foreground text-xs">
                {t("diagnosis_no_matches")}
              </li>
            ) : (
              filtered.map((opt) => {
                const label = diagnosisLabel(opt, lang);
                return (
                  <li key={opt.id}>
                    <button
                      type="button"
                      role="option"
                      className="w-full text-start px-3 py-2 hover:bg-accent"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => addCode(opt.code)}
                    >
                      <span className="font-mono font-semibold tabular-nums">{opt.code}</span>
                      <span className="mx-1.5 text-muted-foreground">—</span>
                      <span
                        className="text-muted-foreground"
                        dir={lang === "ar" && opt.details_ar?.trim() ? "rtl" : undefined}
                      >
                        {label}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">{t("diagnosis_code_hint")}</p>
    </div>
  );
}

/** Multi-select procedures linked to a specific diagnosis. */
function ProcedureCodePicker({
  procedures,
  selectedIds,
  onChange,
  t,
  lang,
}: {
  procedures: ProcedureRow[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  t: TFn;
  lang: string;
}) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const byId = useMemo(() => {
    const m = new Map<number, ProcedureRow>();
    for (const p of procedures) m.set(Number(p.id), { ...p, id: Number(p.id) });
    return m;
  }, [procedures]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const unused = procedures.filter((p) => !selectedIds.includes(Number(p.id)));
    if (!q) return unused.slice(0, 60);
    return unused
      .filter(
        (p) =>
          p.code.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.name_ar ?? "").toLowerCase().includes(q),
      )
      .slice(0, 60);
  }, [procedures, query, selectedIds]);

  const addId = (id: number) => {
    const nid = Number(id);
    if (!byId.has(nid) || selectedIds.includes(nid)) return;
    onChange([...selectedIds, nid]);
    setQuery("");
    setOpen(false);
  };

  const tryAddFromQuery = () => {
    const q = query.trim();
    if (!q) return;
    const exact = procedures.find((p) => p.code.toLowerCase() === q.toLowerCase());
    if (exact && !selectedIds.includes(Number(exact.id))) {
      addId(Number(exact.id));
      return;
    }
    if (filtered.length === 1) addId(Number(filtered[0].id));
  };

  if (procedures.length === 0) {
    return <p className="text-xs text-muted-foreground">{t("configure_procedures_hint")}</p>;
  }

  return (
    <div className="space-y-2">
      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedIds.map((id) => {
            const row = byId.get(id);
            if (!row) return null;
            const label = procedureLabel(row, lang);
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-1 text-xs"
              >
                <span className="font-mono font-semibold tabular-nums">{row.code}</span>
                <span
                  className="max-w-[10rem] truncate text-muted-foreground"
                  dir={lang === "ar" && row.name_ar?.trim() ? "rtl" : undefined}
                  title={label}
                >
                  {label}
                </span>
                <button
                  type="button"
                  className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label={t("remove_procedure")}
                  onClick={() => onChange(selectedIds.filter((x) => x !== id))}
                >
                  <X size={12} />
                </button>
              </span>
            );
          })}
        </div>
      ) : null}

      <div className="relative" ref={wrapRef}>
        <Input
          value={query}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          placeholder={t("procedure_code_search")}
          className="font-mono"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              tryAddFromQuery();
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        {open && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-40 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-card shadow-lg text-sm"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-muted-foreground text-xs">
                {t("procedure_no_matches")}
              </li>
            ) : (
              filtered.map((opt) => {
                const label = procedureLabel(opt, lang);
                return (
                  <li key={opt.id}>
                    <button
                      type="button"
                      role="option"
                      className="w-full text-start px-3 py-2 hover:bg-accent"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => addId(opt.id)}
                    >
                      <span className="font-mono font-semibold tabular-nums">{opt.code}</span>
                      <span className="mx-1.5 text-muted-foreground">—</span>
                      <span
                        className="text-muted-foreground"
                        dir={lang === "ar" && opt.name_ar?.trim() ? "rtl" : undefined}
                      >
                        {label}
                      </span>
                      <span className="ms-2 text-[11px] tabular-nums text-muted-foreground">
                        AED {Number(opt.price || 0).toFixed(2)}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">{t("procedure_code_hint")}</p>
    </div>
  );
}

type VisitEntry = {
  key: string;
  diagnosisCode: string;
  procedureId: number;
  procedureCode: string;
  procedureName: string;
  dentist_id: string;
  status: string;
  performed_on: string;
  price: string;
};

function defaultVisit(partial: Partial<VisitEntry> & Pick<VisitEntry, "key" | "diagnosisCode" | "procedureId" | "procedureCode" | "procedureName">): VisitEntry {
  return {
    dentist_id: "",
    status: "in_progress",
    performed_on: nowDatetimeLocal(),
    price: "",
    ...partial,
  };
}

type MaterialRow = { id: number; name: string; name_ar: string | null };

function materialLabel(m: MaterialRow, lang: string) {
  if (lang === "ar" && m.name_ar?.trim()) return m.name_ar.trim();
  return m.name;
}

/** Multi-select clinical materials from System Setup catalog. */
function MaterialsPicker({
  materials,
  selectedIds,
  onChange,
  t,
  lang,
}: {
  materials: MaterialRow[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  t: TFn;
  lang: string;
}) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const byId = useMemo(() => {
    const m = new Map<number, MaterialRow>();
    for (const row of materials) m.set(Number(row.id), row);
    return m;
  }, [materials]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const unused = materials.filter((row) => !selectedIds.includes(Number(row.id)));
    if (!q) return unused.slice(0, 60);
    return unused
      .filter(
        (row) =>
          row.name.toLowerCase().includes(q) ||
          (row.name_ar ?? "").toLowerCase().includes(q),
      )
      .slice(0, 60);
  }, [materials, query, selectedIds]);

  const addId = (id: number) => {
    if (!byId.has(id) || selectedIds.includes(id)) return;
    onChange([...selectedIds, id]);
    setQuery("");
    setOpen(false);
  };

  if (materials.length === 0) {
    return <p className="text-xs text-muted-foreground">{t("no_materials")}</p>;
  }

  return (
    <div className="space-y-2">
      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedIds.map((id) => {
            const row = byId.get(id);
            if (!row) return null;
            const label = materialLabel(row, lang);
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-1 text-xs"
              >
                <span
                  className="max-w-[12rem] truncate"
                  dir={lang === "ar" && row.name_ar?.trim() ? "rtl" : undefined}
                  title={label}
                >
                  {label}
                </span>
                <button
                  type="button"
                  className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label={t("remove_material")}
                  onClick={() => onChange(selectedIds.filter((x) => x !== id))}
                >
                  <X size={12} />
                </button>
              </span>
            );
          })}
        </div>
      ) : null}

      <div className="relative" ref={wrapRef}>
        <Input
          value={query}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          placeholder={t("material_search")}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (filtered.length === 1) addId(Number(filtered[0].id));
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        {open && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-40 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-card shadow-lg text-sm"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-muted-foreground text-xs">{t("no_materials")}</li>
            ) : (
              filtered.map((opt) => (
                <li key={opt.id}>
                  <button
                    type="button"
                    role="option"
                    className="w-full text-start px-3 py-2 hover:bg-accent"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => addId(Number(opt.id))}
                  >
                    <span dir={lang === "ar" && opt.name_ar?.trim() ? "rtl" : undefined}>
                      {materialLabel(opt, lang)}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">{t("material_hint")}</p>
    </div>
  );
}

function TreatmentForm({
  patientId, planId, initialPick, dentists, sessionDentistId, sessionUserName,
  appointmentId, dentition,
  onCancel, onSubmit, submitting, errorMessage, t,
}: {
  patientId: number;
  planId?: number | null;
  initialPick: RegionPick | null;
  dentists: Emp[];
  sessionDentistId: string;
  sessionUserName: string | null;
  appointmentId?: string;
  dentition?: DentitionMode;
  onCancel: () => void;
  onSubmit: (items: any[]) => void;
  submitting: boolean;
  errorMessage?: string | null;
  t: TFn;
}) {
  const { lang } = useI18n();
  const listDxFn = useServerFn(listDiagnosesWithProcedures);
  const listMatFn = useServerFn(listClinicalMaterials);
  const { data: diagnoses = [] } = useQuery({
    queryKey: ["diagnoses-with-procedures"],
    queryFn: () => listDxFn() as Promise<DiagnosisWithProcs[]>,
  });
  const { data: materials = [] } = useQuery({
    queryKey: ["clinical-materials"],
    queryFn: () => listMatFn() as Promise<MaterialRow[]>,
  });
  const [phase, setPhase] = useState("execution");
  const [durationMin, setDurationMin] = useState("");
  const [linkAppt, setLinkAppt] = useState(appointmentId || "");
  useEffect(() => { setLinkAppt(appointmentId || ""); }, [appointmentId]);

  const [selectedDxCodes, setSelectedDxCodes] = useState<string[]>([]);
  const [procsByDx, setProcsByDx] = useState<Record<string, number[]>>({});
  const [visits, setVisits] = useState<VisitEntry[]>([]);
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<number[]>([]);
  const [f, setF] = useState({
    tooth_no: initialPick?.toothNo ?? "",
    tooth_surface: (initialPick?.region ?? "") as string,
    tooth_parts: (initialPick?.parts ?? []).join(","),
    treatment_notes: "",
    follow_up_plan: "",
  });
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  const dxByCode = useMemo(() => {
    const m = new Map<string, DiagnosisWithProcs>();
    for (const d of diagnoses) {
      m.set(d.code, {
        ...d,
        procedures: (d.procedures ?? []).map((p) => ({ ...p, id: Number(p.id) })),
      });
    }
    return m;
  }, [diagnoses]);

  const setVisit = (key: string, field: keyof VisitEntry, value: string) => {
    setVisits((list) => list.map((v) => (v.key === key ? { ...v, [field]: value } : v)));
  };

  /** Rebuild visit rows from selected procedures, preserving filled Provider & visit fields. */
  const rebuildVisits = (
    dxCodes: string[],
    procMap: Record<string, number[]>,
    prev: VisitEntry[],
  ): VisitEntry[] => {
    const result: VisitEntry[] = [];
    const template = prev[0];
    for (const dxCode of dxCodes) {
      const dx = dxByCode.get(dxCode);
      const ids = (procMap[dxCode] ?? []).map(Number);
      for (const pid of ids) {
        const key = `${dxCode}:${pid}`;
        const existing = prev.find((v) => v.key === key);
        if (existing) {
          result.push(existing);
          continue;
        }
        const proc = dx?.procedures.find((p) => Number(p.id) === pid);
        result.push(
          defaultVisit({
            key,
            diagnosisCode: dxCode,
            procedureId: pid,
            procedureCode: proc?.code ?? "",
            procedureName: proc ? procedureLabel(proc, lang) : "",
            dentist_id: template?.dentist_id || sessionDentistId || "",
            status: template?.status || "in_progress",
            performed_on: template?.performed_on || nowDatetimeLocal(),
            price: String(proc?.price ?? 0),
          }),
        );
      }
    }
    return result;
  };

  const applyDxCodes = (codes: string[]) => {
    setSelectedDxCodes(codes);
    setProcsByDx((prev) => {
      const next: Record<string, number[]> = {};
      for (const c of codes) next[c] = (prev[c] ?? []).map(Number);
      setVisits((prevVisits) => rebuildVisits(codes, next, prevVisits));
      return next;
    });
  };

  const applyProcsForDx = (dxCode: string, ids: number[]) => {
    const normalized = ids.map(Number);
    setProcsByDx((prev) => {
      const next = { ...prev, [dxCode]: normalized };
      setVisits((prevVisits) => {
        const codes = selectedDxCodes.includes(dxCode)
          ? selectedDxCodes
          : [...selectedDxCodes, dxCode];
        return rebuildVisits(codes, next, prevVisits);
      });
      return next;
    });
  };

  useEffect(() => {
    if (!sessionDentistId) return;
    setVisits((list) =>
      list.map((v) => (v.dentist_id ? v : { ...v, dentist_id: sessionDentistId })),
    );
  }, [sessionDentistId]);

  // Keep procedure labels/prices in sync when catalog/lang loads (do not wipe user edits).
  useEffect(() => {
    if (!diagnoses.length) return;
    setVisits((list) => {
      let changed = false;
      const next = list.map((v) => {
        const dx = dxByCode.get(v.diagnosisCode);
        const proc = dx?.procedures.find((p) => Number(p.id) === Number(v.procedureId));
        if (!proc) return v;
        const name = procedureLabel(proc, lang);
        const catalogPrice = String(proc.price ?? 0);
        if (v.procedureCode === proc.code && v.procedureName === name) {
          if (v.price === "") {
            changed = true;
            return { ...v, price: catalogPrice };
          }
          return v;
        }
        changed = true;
        return {
          ...v,
          procedureCode: proc.code,
          procedureName: name,
          price: v.price === "" ? catalogPrice : v.price,
        };
      });
      return changed ? next : list;
    });
  }, [diagnoses, lang, dxByCode]);

  const hasSite = Boolean(f.tooth_no);
  const canSave = selectedDxCodes.length > 0 && visits.length > 0;

  const materialsText = selectedMaterialIds
    .map((id) => {
      const row = materials.find((m) => Number(m.id) === id);
      return row ? materialLabel(row, lang) : "";
    })
    .filter(Boolean)
    .join(", ");

  return (
    <form
      className="flex flex-col flex-1 min-h-0"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canSave) return;
        const shared = {
          patient_id: patientId,
          plan_id: planId ?? null,
          tooth_no: f.tooth_no || null,
          tooth_surface: f.tooth_surface || null,
          tooth_parts: f.tooth_parts || null,
          materials: materialsText || null,
          treatment_notes: f.treatment_notes || null,
          follow_up_plan: f.follow_up_plan || null,
          appointment_id: linkAppt ? Number(linkAppt) : null,
          phase,
          duration_min: durationMin ? Number(durationMin) : null,
          dentition: dentition || "permanent",
        };
        const items = visits.map((v) => {
          const dx = dxByCode.get(v.diagnosisCode);
          const diagnosisText = dx
            ? `${v.diagnosisCode} — ${diagnosisLabel(dx, lang)}`
            : v.diagnosisCode;
          const procedureName = v.procedureCode
            ? `${v.procedureCode} — ${v.procedureName}`
            : (v.procedureName || "Procedure");
          const price = Number(v.price || 0);
          return {
            ...shared,
            procedure_name: procedureName,
            diagnosis: diagnosisText,
            diagnosis_id: dx?.id ?? null,
            procedure_id: v.procedureId || null,
            price,
            estimated_price: price,
            status: v.status || "in_progress",
            dentist_id: v.dentist_id ? Number(v.dentist_id) : null,
            performed_on: toMysqlDatetime(v.performed_on || nowDatetimeLocal()),
          };
        });
        onSubmit(items);
      }}
    >
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* 1. Clinical site */}
        <section className="rounded-lg border bg-muted/30 p-3.5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Stethoscope size={14} />
            {t("clinical_site")}
          </div>
          {hasSite ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xl font-bold tabular-nums">{f.tooth_no}</span>
              <Badge tone="info">{t("fdi_label")}</Badge>
              <span className="text-sm text-muted-foreground">
                {toothFullName(t, f.tooth_no)}
              </span>
              {f.tooth_surface ? (
                <Badge tone="default">{regionLabel(t, f.tooth_surface)}</Badge>
              ) : null}
              {splitParts(f.tooth_parts).map((p) => (
                <Badge key={p} tone="info">{partLabel(t, p)}</Badge>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{t("no_site_selected")}</p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("tooth")}>
              <Input
                value={f.tooth_no}
                onChange={(e) => set("tooth_no", e.target.value)}
                placeholder="16"
                className="font-mono"
              />
            </Field>
            <Field label={t("region")}>
              <Select
                value={f.tooth_surface}
                onChange={(e) => {
                  set("tooth_surface", e.target.value);
                  set("tooth_parts", "");
                }}
              >
                <option value="">— {t("surface_whole")} —</option>
                {TOOTH_SURFACES.map((s) => (
                  <option key={s} value={s}>{t(`surface_${s}`)}</option>
                ))}
                <option value="crown">{t("region_crown")}</option>
                <option value="root">{t("region_root")}</option>
              </Select>
            </Field>
          </div>
        </section>

        {/* 2. Diagnosis codes */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <ClipboardList size={14} />
            {t("clinical_assessment")}
          </div>
          <div>
            <div className="text-xs font-medium text-muted-foreground mb-1">{t("diagnosis_code")}</div>
            <DiagnosisCodePicker
              diagnoses={diagnoses}
              selectedCodes={selectedDxCodes}
              onChange={applyDxCodes}
              t={t}
              lang={lang}
              autoFocus
            />
          </div>
          <Field label={t("clinical_notes")}>
            <Textarea
              rows={2}
              value={f.treatment_notes}
              onChange={(e) => set("treatment_notes", e.target.value)}
              placeholder={t("clinical_notes_placeholder")}
            />
          </Field>
        </section>

        {/* 3. Per diagnosis → procedures → Provider & visit */}
        {selectedDxCodes.map((dxCode) => {
          const dx = dxByCode.get(dxCode);
          const procs = dx?.procedures ?? [];
          const selectedProcIds = (procsByDx[dxCode] ?? []).map(Number);
          const dxVisits = visits.filter((v) => v.diagnosisCode === dxCode);
          return (
            <section key={dxCode} className="space-y-3 rounded-lg border p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold tabular-nums">{dxCode}</span>
                    <Badge tone="info">{t("diagnosis_code")}</Badge>
                  </div>
                  {dx ? (
                    <p
                      className="text-sm text-muted-foreground"
                      dir={lang === "ar" && dx.details_ar?.trim() ? "rtl" : undefined}
                    >
                      {diagnosisLabel(dx, lang)}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  aria-label={t("remove_diagnosis_code")}
                  title={t("remove_diagnosis_code")}
                  onClick={() => applyDxCodes(selectedDxCodes.filter((c) => c !== dxCode))}
                >
                  <X size={16} />
                </button>
              </div>

              <div>
                <div className="text-xs font-medium text-muted-foreground mb-1">{t("procedure_code")}</div>
                <ProcedureCodePicker
                  procedures={procs}
                  selectedIds={selectedProcIds}
                  onChange={(ids) => applyProcsForDx(dxCode, ids)}
                  t={t}
                  lang={lang}
                />
              </div>

              {dxVisits.length === 0 && selectedProcIds.length === 0 && procs.length > 0 ? (
                <p className="text-xs text-muted-foreground">{t("procedure_code_hint")}</p>
              ) : null}

              {dxVisits.map((visit, index) => {
                const dentistFromSession = Boolean(
                  sessionDentistId && visit.dentist_id === sessionDentistId,
                );
                return (
                  <div
                    key={visit.key}
                    className="space-y-3 rounded-md border bg-muted/20 p-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <UserRound size={14} />
                      {t("provider_visit")}
                      {dxVisits.length > 1 ? (
                        <span className="normal-case font-normal tabular-nums">
                          ({index + 1}/{dxVisits.length})
                        </span>
                      ) : null}
                    </div>

                    <div className="rounded-md bg-background/80 px-3 py-2 text-sm space-y-0.5 border">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold tabular-nums">{visit.procedureCode}</span>
                        <Badge tone="default">{t("procedure_code")}</Badge>
                      </div>
                      {visit.procedureName ? (
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          {visit.procedureName}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-medium text-muted-foreground">{t("dentist")}</span>
                        {dentistFromSession ? (
                          <Badge tone="success">{t("dentist_from_session")}</Badge>
                        ) : null}
                      </div>
                      <Select
                        value={visit.dentist_id}
                        onChange={(e) => setVisit(visit.key, "dentist_id", e.target.value)}
                      >
                        <option value="">—</option>
                        {dentists.map((e) => (
                          <option key={e.id} value={String(e.id)}>{e.full_name}</option>
                        ))}
                      </Select>
                      {sessionUserName && index === 0 && dxCode === selectedDxCodes[0] ? (
                        <p className="text-[11px] text-muted-foreground mt-1">{t("dentist_session_hint")}</p>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <Field label={t("status")}>
                        <Select
                          value={visit.status}
                          onChange={(e) => setVisit(visit.key, "status", e.target.value)}
                        >
                          <option value="planned">{t("planned")}</option>
                          <option value="in_progress">{t("in_progress")}</option>
                          <option value="completed">{t("completed")}</option>
                          <option value="cancelled">{t("cancelled")}</option>
                        </Select>
                      </Field>
                      <Field label={t("performed_on")}>
                        <Input
                          type="datetime-local"
                          value={visit.performed_on}
                          onChange={(e) => setVisit(visit.key, "performed_on", e.target.value)}
                        />
                      </Field>
                      <Field label={t("price")}>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={visit.price}
                          onChange={(e) => setVisit(visit.key, "price", e.target.value)}
                        />
                      </Field>
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}

        {/* 4. Materials + follow-up */}
        {selectedDxCodes.length > 0 ? (
          <section className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("treatment_plan_section")}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <PhaseSelect t={t} value={phase} onChange={setPhase} />
              <Field label={t("duration_min")}>
                <Input
                  type="number"
                  min="0"
                  value={durationMin}
                  onChange={(e) => setDurationMin(e.target.value)}
                  placeholder="45"
                />
              </Field>
            </div>
            <AppointmentLinkField
              t={t}
              patientId={patientId}
              value={linkAppt}
              onChange={setLinkAppt}
            />
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-1">{t("materials")}</div>
              <MaterialsPicker
                materials={materials}
                selectedIds={selectedMaterialIds}
                onChange={setSelectedMaterialIds}
                t={t}
                lang={lang}
              />
            </div>
            <Field label={t("follow_up_plan")}>
              <Textarea
                rows={2}
                value={f.follow_up_plan}
                onChange={(e) => set("follow_up_plan", e.target.value)}
                placeholder={t("follow_up_placeholder")}
              />
            </Field>
          </section>
        ) : null}

        {errorMessage ? (
          <p className="text-sm text-destructive">{errorMessage}</p>
        ) : null}
      </div>

      <div className="shrink-0 border-t px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 bg-card">
        <p className="text-xs text-muted-foreground">
          {visits.length > 0
            ? `${visits.length} × ${t("provider_visit")}`
            : t("procedure_code_hint")}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>{t("cancel")}</Button>
          <Button type="submit" disabled={submitting || !canSave}>
            {submitting ? t("loading") : t("save_treatment")}
          </Button>
        </div>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Treatment details: full record + image/X-ray/document attachments.
// ---------------------------------------------------------------------------

const MAX_UPLOAD = 8 * 1024 * 1024;

function isImageAttachment(f: { mime?: string | null; kind?: string | null; filename?: string | null }) {
  if (f.mime?.startsWith("image/")) return true;
  if (f.kind === "photo" || f.kind === "xray") return true;
  return /\.(jpe?g|png|gif|webp|bmp|tif?f)$/i.test(f.filename ?? "");
}

function attachmentKindIcon(k: string) {
  return k === "xray" ? <FileImage size={14} /> : k === "document" ? <FileText size={14} /> : <ImageIcon size={14} />;
}

function ImageLightbox({
  preview,
  onClose,
  t,
}: {
  preview: { src: string; name: string };
  onClose: () => void;
  t: TFn;
}) {
  return (
    <div
      className="fixed inset-0 z-[80] flex flex-col bg-black/85"
      role="dialog"
      aria-modal="true"
      aria-label={preview.name}
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white/90 shrink-0">
        <p className="text-sm font-medium truncate min-w-0">{preview.name}</p>
        <Button
          type="button"
          variant="ghost"
          className="text-white hover:bg-white/10 shrink-0"
          title={t("close")}
          onClick={onClose}
        >
          <X size={18} />
        </Button>
      </div>
      <div className="flex-1 min-h-0 grid place-items-center p-4 sm:p-8">
        <img
          src={preview.src}
          alt={preview.name}
          className="max-h-full max-w-full object-contain rounded-md shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    </div>
  );
}

function TreatmentAttachmentsTable({
  files,
  t,
  previewLoadingId,
  onView,
  onDownload,
  onDelete,
  onCompareRole,
}: {
  files: any[];
  t: TFn;
  previewLoadingId: number | null;
  onView: (id: number) => void;
  onDownload: (id: number) => void;
  onDelete?: (id: number) => void;
  onCompareRole?: (id: number, role: "none" | "before" | "after") => void;
}) {
  if (files.length === 0) {
    return <p className="text-xs text-muted-foreground">{t("no_attachments")}</p>;
  }
  const before = files.find((f) => f.compare_role === "before");
  const after = files.find((f) => f.compare_role === "after");
  return (
    <div className="space-y-3">
      {(before || after) && onView ? (
        <div className="rounded-lg border p-3">
          <div className="text-xs font-medium mb-2">{t("before_after")}</div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button type="button" className="rounded border p-2 text-start hover:bg-muted/40" disabled={!before} onClick={() => before && onView(Number(before.id))}>
              {t("compare_before")}: {before?.filename || "—"}
            </button>
            <button type="button" className="rounded border p-2 text-start hover:bg-muted/40" disabled={!after} onClick={() => after && onView(Number(after.id))}>
              {t("compare_after")}: {after?.filename || "—"}
            </button>
          </div>
        </div>
      ) : null}
      <Table
        head={[
          t("attachment_kind"),
          t("file_name"),
          t("file_size"),
          t("attachment_note"),
          t("actions"),
        ]}
      >
        {files.map((f: any) => {
          const canPreview = isImageAttachment(f);
          const loading = previewLoadingId === f.id;
          return (
            <tr key={f.id}>
              <td className="px-4 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs">
                  <span className="text-muted-foreground">{attachmentKindIcon(f.kind)}</span>
                  {t(`kind_${f.kind}`)}
                  {f.compare_role && f.compare_role !== "none" ? (
                    <Badge tone="info">{t(`compare_${f.compare_role}`)}</Badge>
                  ) : null}
                </span>
              </td>
              <td className="px-4 py-2.5 text-xs font-medium max-w-[160px] truncate" title={f.filename}>
                {f.filename}
              </td>
              <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                {(f.size_bytes / 1024).toFixed(0)} KB
              </td>
              <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-[120px] truncate">
                {f.note || "—"}
              </td>
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-0.5 flex-wrap">
                  {canPreview ? (
                    <Button
                      variant="ghost"
                      title={t("view_image")}
                      disabled={loading}
                      onClick={() => onView(f.id)}
                    >
                      {loading ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
                    </Button>
                  ) : null}
                  <Button variant="ghost" title={t("download")} onClick={() => onDownload(f.id)}>
                    <Download size={13} />
                  </Button>
                  {onCompareRole ? (
                    <>
                      <Button variant="ghost" title={t("compare_before")} onClick={() => onCompareRole(f.id, "before")}>B</Button>
                      <Button variant="ghost" title={t("compare_after")} onClick={() => onCompareRole(f.id, "after")}>A</Button>
                    </>
                  ) : null}
                  {onDelete ? (
                    <Button variant="ghost" title={t("delete")} onClick={() => onDelete(f.id)}>
                      <Trash2 size={13} />
                    </Button>
                  ) : null}
                </div>
              </td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}

function useTreatmentFileActions() {
  const getF = useServerFn(getTreatmentFile);
  const [preview, setPreview] = useState<{ mime: string; src: string; name: string } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<number | null>(null);

  const openFile = async (id: number, download: boolean) => {
    if (!download) setPreviewLoadingId(id);
    try {
      const f = await getF({ data: { id } });
      if (!f) return;
      if (!download && f.mime.startsWith("image/")) {
        setPreview({ mime: f.mime, src: `data:${f.mime};base64,${f.data_base64}`, name: f.filename });
        return;
      }
      const bin = atob(f.data_base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: f.mime }));
      const a = document.createElement("a");
      a.href = url;
      a.download = f.filename;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setPreviewLoadingId(null);
    }
  };

  return { preview, setPreview, previewLoadingId, openFile };
}

/** Sidebar opened from the paperclip icon — attachments table with image preview. */
function TreatmentAttachmentsSidebar({
  t, row, onClose,
}: {
  t: TFn;
  row: any;
  onClose: () => void;
}) {
  const listF = useServerFn(listTreatmentFiles);
  const { preview, setPreview, previewLoadingId, openFile } = useTreatmentFileActions();
  const files = useQuery({
    queryKey: ["treatment_files", row.id],
    queryFn: () => listF({ data: { treatment_id: row.id } }),
  });

  const subtitle = [
    row.tooth_no ? `${t("tooth")} ${row.tooth_no}` : null,
    row.procedure_name,
  ].filter(Boolean).join(" · ");

  return (
    <SidePanel
      open
      onClose={onClose}
      widthClass="max-w-xl"
      title={t("attachments")}
      subtitle={subtitle || undefined}
    >
      <div className="space-y-3">
        {files.isLoading ? (
          <p className="text-xs text-muted-foreground flex items-center gap-2">
            <Loader2 size={14} className="animate-spin" /> {t("loading")}
          </p>
        ) : (
          <TreatmentAttachmentsTable
            files={files.data ?? []}
            t={t}
            previewLoadingId={previewLoadingId}
            onView={(id) => openFile(id, false)}
            onDownload={(id) => openFile(id, true)}
          />
        )}
      </div>

      {preview ? <ImageLightbox preview={preview} onClose={() => setPreview(null)} t={t} /> : null}
    </SidePanel>
  );
}

function TreatmentDetailsModal({
  t, row, onClose, onEdit,
}: {
  t: TFn;
  row: any;
  onClose: () => void;
  onEdit?: () => void;
}) {
  const qc = useQueryClient();
  const listF = useServerFn(listTreatmentFiles);
  const upF = useServerFn(uploadTreatmentFile);
  const delF = useServerFn(deleteTreatmentFile);
  const setCompare = useServerFn(setAttachmentCompareRole);
  const fileInput = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<"photo" | "xray" | "document" | "dicom">("photo");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleteFileId, setDeleteFileId] = useState<number | null>(null);
  const { preview, setPreview, previewLoadingId, openFile } = useTreatmentFileActions();

  const files = useQuery({
    queryKey: ["treatment_files", row.id],
    queryFn: () => listF({ data: { treatment_id: row.id } }),
  });

  const uploadMut = useMutation({
    mutationFn: (d: any) => upF({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["treatment_files", row.id] });
      qc.invalidateQueries({ queryKey: ["treatments", row.patient_id] });
      setNote("");
      if (fileInput.current) fileInput.current.value = "";
    },
    onError: (e: Error) => setError(e.message),
  });
  const delFileMut = useMutation({
    mutationFn: (id: number) => delF({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["treatment_files", row.id] });
      qc.invalidateQueries({ queryKey: ["treatments", row.patient_id] });
    },
  });
  const compareMut = useMutation({
    mutationFn: (d: { id: number; compare_role: "none" | "before" | "after" }) =>
      setCompare({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["treatment_files", row.id] }),
  });

  const handleUpload = () => {
    const file = fileInput.current?.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > MAX_UPLOAD) {
      setError(t("file_too_large"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      uploadMut.mutate({
        treatment_id: row.id,
        kind,
        filename: file.name,
        mime: file.type || "application/octet-stream",
        note: note || null,
        data_base64: base64,
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <SidePanel
      open
      onClose={onClose}
      widthClass="max-w-xl"
      title={t("treatment_details")}
      subtitle={row.procedure_name}
    >
      <div className="space-y-4">
        <div className="flex justify-end">
          {onEdit ? (
            <Button type="button" variant="secondary" onClick={onEdit}>
              <Pencil size={14} /> {t("edit")}
            </Button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <DetailItem label={t("tooth")} value={row.tooth_no ? `${row.tooth_no} · ${toothFullName(t, row.tooth_no)}` : "—"} />
          <DetailItem label={t("region")} value={row.tooth_no ? regionWithParts(t, row) : "—"} />
          <DetailItem label={t("status")} value={t(row.status)} />
          <DetailItem label={t("dentist")} value={row.dentist_name ?? "—"} />
          <DetailItem label={t("price")} value={Number(row.price).toFixed(2)} />
          <DetailItem label={t("performed_on")} value={formatPerformedAt(row.performed_on)} />
          <DetailItem label={t("phase")} value={t(`phase_${row.phase || "execution"}`)} />
          <DetailItem label={t("patient_consent")} value={t(`consent_${row.consent_status || "pending"}`)} />
          {row.appointment_at ? (
            <DetailItem label={t("linked_appointment")} value={formatPerformedAt(row.appointment_at)} />
          ) : null}
          {row.duration_min ? (
            <DetailItem label={t("duration_min")} value={String(row.duration_min)} />
          ) : null}
        </div>
        {row.diagnosis && <DetailItem label={t("diagnosis")} value={row.diagnosis} block />}
        {row.materials && <DetailItem label={t("materials")} value={row.materials} block />}
        {row.treatment_notes && <DetailItem label={t("clinical_notes")} value={row.treatment_notes} block />}
        {row.follow_up_plan && <DetailItem label={t("follow_up_plan")} value={row.follow_up_plan} block />}

        <div className="border-t pt-4">
          <div className="text-sm font-medium mb-3 flex items-center gap-2">
            <Paperclip size={15} /> {t("attachments")}
          </div>

          <div className="flex flex-wrap items-end gap-2 mb-3">
            <Field label={t("add_attachment")}>
              <input
                ref={fileInput}
                type="file"
                accept="image/*,.pdf,.dcm"
                className="text-xs file:me-2 file:rounded-md file:border-0 file:bg-primary file:text-primary-foreground file:px-2.5 file:py-1.5"
              />
            </Field>
            <Field label={t("attachment_kind")}>
              <Select className="w-36" value={kind} onChange={(e) => setKind(e.target.value as any)}>
                <option value="photo">{t("kind_photo")}</option>
                <option value="xray">{t("kind_xray")}</option>
                <option value="document">{t("kind_document")}</option>
                <option value="dicom">{t("kind_dicom")}</option>
              </Select>
            </Field>
            <Field label={t("attachment_note")}>
              <Input className="w-44" value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <Button type="button" onClick={handleUpload} disabled={uploadMut.isPending}>
              {uploadMut.isPending ? t("uploading") : t("upload")}
            </Button>
          </div>
          {error && <p className="text-xs text-destructive mb-2">{error}</p>}

          <TreatmentAttachmentsTable
            files={files.data ?? []}
            t={t}
            previewLoadingId={previewLoadingId}
            onView={(id) => openFile(id, false)}
            onDownload={(id) => openFile(id, true)}
            onDelete={(id) => setDeleteFileId(id)}
            onCompareRole={(id, role) => compareMut.mutate({ id, compare_role: role })}
          />
        </div>
      </div>

      {preview ? <ImageLightbox preview={preview} onClose={() => setPreview(null)} t={t} /> : null}

      <ConfirmDialog
        open={deleteFileId !== null}
        onClose={() => setDeleteFileId(null)}
        title={t("confirm_delete")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        confirming={delFileMut.isPending}
        onConfirm={() => {
          if (deleteFileId == null) return;
          delFileMut.mutate(deleteFileId, { onSettled: () => setDeleteFileId(null) });
        }}
      />
    </SidePanel>
  );
}

function EditTreatmentModal({
  t, row, dentists, onClose, onSubmit, submitting, errorMessage,
}: {
  t: TFn;
  row: any;
  dentists: Emp[];
  onClose: () => void;
  onSubmit: (data: any) => void;
  submitting: boolean;
  errorMessage?: string | null;
}) {
  const [f, setF] = useState({
    tooth_no: row.tooth_no ?? "",
    tooth_surface: (row.tooth_surface ?? "") as string,
    tooth_parts: row.tooth_parts ?? "",
    procedure_name: row.procedure_name ?? "",
    diagnosis: row.diagnosis ?? "",
    materials: row.materials ?? "",
    treatment_notes: row.treatment_notes ?? "",
    follow_up_plan: row.follow_up_plan ?? "",
    price: String(row.price ?? 0),
    status: row.status ?? "planned",
    dentist_id: row.dentist_id != null ? String(row.dentist_id) : "",
    performed_on: toDatetimeLocal(row.performed_on) || nowDatetimeLocal(),
    phase: row.phase || "execution",
    duration_min: row.duration_min != null ? String(row.duration_min) : "",
    appointment_id: row.appointment_id != null ? String(row.appointment_id) : "",
    dentition: row.dentition || "permanent",
  });
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  return (
    <SidePanel
      open
      onClose={onClose}
      widthClass="max-w-xl"
      flush
      title={t("edit_treatment")}
      subtitle={row.procedure_name}
    >
      <form
        className="flex flex-col flex-1 min-h-0"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.procedure_name.trim()) return;
          onSubmit({
            id: row.id,
            tooth_no: f.tooth_no || null,
            tooth_surface: f.tooth_surface || null,
            tooth_parts: f.tooth_parts || null,
            procedure_name: f.procedure_name.trim(),
            diagnosis: f.diagnosis || null,
            materials: f.materials || null,
            treatment_notes: f.treatment_notes || null,
            follow_up_plan: f.follow_up_plan || null,
            price: Number(f.price || 0),
            estimated_price: Number(f.price || 0),
            status: f.status,
            dentist_id: f.dentist_id ? Number(f.dentist_id) : null,
            performed_on: toMysqlDatetime(f.performed_on || nowDatetimeLocal()),
            phase: f.phase || "execution",
            duration_min: f.duration_min ? Number(f.duration_min) : null,
            appointment_id: f.appointment_id ? Number(f.appointment_id) : null,
            dentition: f.dentition || "permanent",
            diagnosis_id: row.diagnosis_id ?? null,
            procedure_id: row.procedure_id ?? null,
          });
        }}
      >
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("tooth")}>
              <Input
                value={f.tooth_no}
                onChange={(e) => set("tooth_no", e.target.value)}
                placeholder="16"
                className="font-mono"
              />
            </Field>
            <Field label={t("region")}>
              <Select
                value={f.tooth_surface}
                onChange={(e) => {
                  set("tooth_surface", e.target.value);
                  if (!e.target.value || e.target.value === "whole") set("tooth_parts", "");
                }}
              >
                <option value="">—</option>
                {TOOTH_REGIONS.map((s) => (
                  <option key={s} value={s}>{regionLabel(t, s)}</option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label={t("anatomical_parts")}>
            <Input
              value={f.tooth_parts}
              onChange={(e) => set("tooth_parts", e.target.value)}
              placeholder="cusp_mesiobuccal, cusp_distal"
              className="font-mono text-xs"
            />
          </Field>

          <Field label={t("procedure")}>
            <Input
              value={f.procedure_name}
              onChange={(e) => set("procedure_name", e.target.value)}
              required
            />
          </Field>

          <Field label={t("diagnosis")}>
            <Textarea
              rows={2}
              value={f.diagnosis}
              onChange={(e) => set("diagnosis", e.target.value)}
            />
          </Field>

          <Field label={t("materials")}>
            <Input
              value={f.materials}
              onChange={(e) => set("materials", e.target.value)}
            />
          </Field>

          <Field label={t("clinical_notes")}>
            <Textarea
              rows={3}
              value={f.treatment_notes}
              onChange={(e) => set("treatment_notes", e.target.value)}
            />
          </Field>

          <Field label={t("follow_up_plan")}>
            <Textarea
              rows={2}
              value={f.follow_up_plan}
              onChange={(e) => set("follow_up_plan", e.target.value)}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label={t("dentist")}>
              <Select
                value={f.dentist_id}
                onChange={(e) => set("dentist_id", e.target.value)}
              >
                <option value="">—</option>
                {dentists.map((e) => (
                  <option key={e.id} value={String(e.id)}>{e.full_name}</option>
                ))}
              </Select>
            </Field>
            <Field label={t("status")}>
              <Select value={f.status} onChange={(e) => set("status", e.target.value)}>
                <option value="planned">{t("planned")}</option>
                <option value="in_progress">{t("in_progress")}</option>
                <option value="completed">{t("completed")}</option>
                <option value="cancelled">{t("cancelled")}</option>
              </Select>
            </Field>
            <PhaseSelect t={t} value={f.phase} onChange={(v) => set("phase", v)} />
            <Field label={t("duration_min")}>
              <Input
                type="number"
                min="0"
                value={f.duration_min}
                onChange={(e) => set("duration_min", e.target.value)}
              />
            </Field>
            <AppointmentLinkField
              t={t}
              patientId={Number(row.patient_id)}
              value={f.appointment_id}
              onChange={(v) => set("appointment_id", v)}
            />
            <Field label={t("dentition")}>
              <Select value={f.dentition} onChange={(e) => set("dentition", e.target.value)}>
                <option value="permanent">{t("dentition_permanent")}</option>
                <option value="primary">{t("dentition_primary")}</option>
              </Select>
            </Field>
            <Field label={t("performed_on")}>
              <Input
                type="datetime-local"
                value={f.performed_on}
                onChange={(e) => set("performed_on", e.target.value)}
              />
            </Field>
            <Field label={t("price")}>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={f.price}
                onChange={(e) => set("price", e.target.value)}
              />
            </Field>
          </div>

          {errorMessage ? (
            <p className="text-sm text-destructive">{errorMessage}</p>
          ) : null}
        </div>

        <div className="shrink-0 border-t px-5 py-3.5 flex justify-end gap-2 bg-card">
          <Button type="button" variant="ghost" onClick={onClose}>{t("cancel")}</Button>
          <Button type="submit" disabled={submitting || !f.procedure_name.trim()}>
            {submitting ? t("loading") : t("save")}
          </Button>
        </div>
      </form>
    </SidePanel>
  );
}

function DetailItem({ label, value, block }: { label: string; value: string; block?: boolean }) {
  return (
    <div className={block ? "col-span-full" : undefined}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-sm ${block ? "whitespace-pre-wrap" : ""}`}>{value}</div>
    </div>
  );
}
