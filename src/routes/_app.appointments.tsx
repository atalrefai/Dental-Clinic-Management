import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from "react";
import {
  createAppointment,
  deleteAppointment,
  getDentistsAvailability,
  listAppointments,
  listEmployees,
  listPatients,
  listTreatmentChairs,
  processAppointmentReminders,
  updateAppointment,
  updateAppointmentStatus,
} from "@/lib/dcms.functions";
import { WaitlistPanel } from "@/components/appointments/WaitlistPanel";
import {
  blockReasonLabel,
  getSlotBlockReason,
  isDentistDayBlocked,
  type AvailabilityBundle,
} from "@/lib/dentist-availability";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, ConfirmDialog, Field, Input, PageHeader, Select, SidePanel, Textarea } from "@/components/ui-kit";
import {
  CalendarDays, ChevronLeft, ChevronRight, Clock, Copy, GripVertical,
  LayoutGrid, ListOrdered, Plus, Search, Trash2, User, Bell, Stethoscope,
} from "lucide-react";
import {
  addDays,
  addMinutes,
  eachDayOfInterval,
  endOfDay,
  endOfWeek,
  format,
  isSameDay,
  isToday,
  setHours,
  setMinutes,
  setSeconds,
  startOfDay,
  startOfWeek,
} from "date-fns";
import { ar, enGB } from "date-fns/locale";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/appointments")({ component: Page });

const SLOT_MIN = 30;
const DAY_START_H = 8;
const DAY_END_H = 20;
const DEFAULT_DURATION = 30;
const DURATION_OPTIONS = [30, 45, 60, 90, 120];
type ViewMode = "day" | "week";
type PageTab = "calendar" | "waitlist";
type RecurringFreq = "" | "weekly" | "biweekly" | "monthly";

const DENTIST_COLORS = [
  "bg-sky-500/15 border-sky-500/35 text-foreground",
  "bg-emerald-500/15 border-emerald-500/35 text-foreground",
  "bg-amber-500/15 border-amber-500/35 text-foreground",
  "bg-violet-500/15 border-violet-500/35 text-foreground",
  "bg-rose-500/15 border-rose-500/35 text-foreground",
  "bg-cyan-500/15 border-cyan-500/35 text-foreground",
  "bg-orange-500/15 border-orange-500/35 text-foreground",
  "bg-teal-500/15 border-teal-500/35 text-foreground",
];

const STATUS_TONES: Record<string, "info" | "success" | "default" | "danger" | "warning"> = {
  scheduled: "info",
  confirmed: "success",
  completed: "default",
  cancelled: "danger",
  no_show: "warning",
};

const SERVICE_PRESETS = [
  { key: "svc_checkup", duration: 30 },
  { key: "svc_cleaning", duration: 45 },
  { key: "svc_filling", duration: 60 },
  { key: "svc_extraction", duration: 45 },
  { key: "svc_root_canal", duration: 90 },
  { key: "svc_crown", duration: 60 },
  { key: "svc_whitening", duration: 60 },
  { key: "svc_consultation", duration: 30 },
  { key: "svc_emergency", duration: 30 },
  { key: "svc_orthodontics", duration: 45 },
  { key: "svc_implant", duration: 120 },
] as const;

type Patient = {
  id: number;
  full_name: string;
  full_name_ar?: string | null;
  file_no?: string | null;
  phone?: string | null;
};

type Dentist = {
  id: number;
  full_name: string;
  role: string;
  system_role?: string | null;
  status?: string;
};

function isDentalStaff(e: Dentist) {
  if (e.status === "terminated") return false;
  if (e.system_role === "admin") return false;
  if (/admin|administrator|مدير/i.test(e.role || "")) return false;
  return /dentist|doctor|dental|طبيب|أسنان/i.test(e.role || "");
}

type Appt = {
  id: number;
  patient_id: number;
  dentist_id: number | null;
  chair_id: number | null;
  scheduled_at: string;
  duration_min: number;
  status: string;
  reason: string | null;
  notes: string | null;
  patient_name: string;
  dentist_name: string | null;
  chair_name: string | null;
  chair_name_ar: string | null;
  recurring_group_id: string | null;
};

type DragPayload =
  | { kind: "patient"; patientId: number; durationMin: number; reason?: string }
  | { kind: "appointment"; appointmentId: number };

function toMysqlDatetime(d: Date) {
  return format(d, "yyyy-MM-dd HH:mm:ss");
}

function buildSlots() {
  const slots: Date[] = [];
  const base = setSeconds(setMinutes(setHours(new Date(), DAY_START_H), 0), 0);
  const end = setSeconds(setMinutes(setHours(new Date(), DAY_END_H), 0), 0);
  for (let t = base; t < end; t = addMinutes(t, SLOT_MIN)) {
    slots.push(t);
  }
  return slots;
}

function cellKey(dentistId: number, slot: Date) {
  return `${dentistId}|${format(slot, "HH:mm")}`;
}

function parseDrag(e: DragEvent): DragPayload | null {
  try {
    const raw = e.dataTransfer.getData("application/json") || e.dataTransfer.getData("text/plain");
    if (!raw) return null;
    return JSON.parse(raw) as DragPayload;
  } catch {
    return null;
  }
}

function parseError(msg: string, t: (k: string) => string) {
  if (msg.includes("APPT_CONFLICT")) return t("conflict_error");
  if (msg.includes("PATIENT_CONFLICT")) return t("patient_conflict_error");
  if (msg.includes("DENTIST_ON_LEAVE")) return t("dentist_on_leave");
  if (msg.includes("DENTIST_NO_SCHEDULE")) return t("dentist_no_schedule");
  if (msg.includes("DENTIST_OUTSIDE_HOURS")) return t("dentist_outside_hours");
  if (msg.includes("DENTIST_INACTIVE")) return t("dentist_inactive");
  if (msg.includes("CHAIR_CONFLICT")) return t("chair_conflict_error");
  return msg;
}

function PatientAutocomplete({
  patients,
  value,
  onChange,
  placeholder,
}: {
  patients: Patient[];
  value: string;
  onChange: (id: string) => void;
  placeholder: string;
}) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const selected = patients.find((p) => String(p.id) === value);
  const [query, setQuery] = useState(selected ? selected.full_name : "");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!value) {
      setQuery("");
      return;
    }
    const p = patients.find((x) => String(x.id) === value);
    if (p) setQuery(p.full_name);
  }, [value, patients]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients.slice(0, 40);
    return patients
      .filter((p) => {
        const hay = [p.full_name, p.full_name_ar, p.file_no, p.phone]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 40);
  }, [patients, query]);

  return (
    <div className="relative" ref={wrapRef}>
      <div className="relative">
        <Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <input
          className="w-full h-9 rounded-md border bg-background ps-8 pe-3 text-sm outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring"
          value={query}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange("");
            setOpen(true);
          }}
          onBlur={() => {
            if (!value) {
              const match = patients.find(
                (p) => p.full_name.toLowerCase() === query.trim().toLowerCase(),
              );
              if (match) {
                onChange(String(match.id));
                setQuery(match.full_name);
              } else {
                setQuery("");
              }
            } else if (selected) {
              setQuery(selected.full_name);
            }
          }}
        />
      </div>
      {open && filtered.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-40 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-card shadow-lg text-sm"
        >
          {filtered.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                role="option"
                className="w-full text-start px-3 py-2 hover:bg-accent"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(String(p.id));
                  setQuery(p.full_name);
                  setOpen(false);
                }}
              >
                <div className="font-medium">{p.full_name}</div>
                {(p.file_no || p.phone) && (
                  <div className="text-xs text-muted-foreground">
                    {[p.file_no, p.phone].filter(Boolean).join(" · ")}
                  </div>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Page() {
  const { t, lang } = useI18n();
  const locale = lang === "ar" ? ar : enGB;
  const qc = useQueryClient();
  const list = useServerFn(listAppointments);
  const listP = useServerFn(listPatients);
  const listE = useServerFn(listEmployees);
  const create = useServerFn(createAppointment);
  const reschedule = useServerFn(updateAppointment);
  const setStatus = useServerFn(updateAppointmentStatus);
  const remove = useServerFn(deleteAppointment);
  const fetchAvailability = useServerFn(getDentistsAvailability);
  const fetchChairs = useServerFn(listTreatmentChairs);
  const runReminders = useServerFn(processAppointmentReminders);

  const [pageTab, setPageTab] = useState<PageTab>("calendar");

  const [viewMode, setViewMode] = useState<ViewMode>("day");
  const [dayAnchor, setDayAnchor] = useState(() => new Date());
  const [patientId, setPatientId] = useState("");
  const [dentistFilter, setDentistFilter] = useState("");
  const [durationMin, setDurationMin] = useState(DEFAULT_DURATION);
  const [serviceKey, setServiceKey] = useState("");
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Appt | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editDuration, setEditDuration] = useState(DEFAULT_DURATION);
  const [editDentistId, setEditDentistId] = useState("");
  const [editReason, setEditReason] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCancelled, setShowCancelled] = useState(false);
  const [showQuickBook, setShowQuickBook] = useState(false);
  const [bookDate, setBookDate] = useState("");
  const [bookTime, setBookTime] = useState("09:00");
  const [bookDentistId, setBookDentistId] = useState("");
  const [bookPatientId, setBookPatientId] = useState("");
  const [bookDuration, setBookDuration] = useState(DEFAULT_DURATION);
  const [bookReason, setBookReason] = useState("");
  const [bookNotes, setBookNotes] = useState("");
  const [bookServiceKey, setBookServiceKey] = useState("");
  const [bookChairId, setBookChairId] = useState("");
  const [bookRecurring, setBookRecurring] = useState<RecurringFreq>("");
  const [bookRecurringCount, setBookRecurringCount] = useState(4);
  const [editChairId, setEditChairId] = useState("");

  const { data } = useQuery({ queryKey: ["appointments"], queryFn: () => list() });
  const { data: patients } = useQuery({ queryKey: ["patients"], queryFn: () => listP() });
  const { data: employees } = useQuery({ queryKey: ["employees"], queryFn: () => listE() });
  const { data: chairs = [] } = useQuery({ queryKey: ["treatment-chairs"], queryFn: () => fetchChairs() });

  useEffect(() => {
    runReminders().catch(() => {});
  }, [runReminders]);

  const availabilityRange = useMemo(() => {
    if (viewMode === "week") {
      const ws = startOfWeek(dayAnchor, { weekStartsOn: 1 });
      const we = endOfWeek(dayAnchor, { weekStartsOn: 1 });
      return { from: format(ws, "yyyy-MM-dd"), to: format(we, "yyyy-MM-dd") };
    }
    return {
      from: format(startOfDay(dayAnchor), "yyyy-MM-dd"),
      to: format(startOfDay(dayAnchor), "yyyy-MM-dd"),
    };
  }, [viewMode, dayAnchor]);

  const { data: availabilityRaw } = useQuery({
    queryKey: ["dentists-availability", availabilityRange.from, availabilityRange.to],
    queryFn: () => fetchAvailability({ data: availabilityRange }),
  });
  const availability = availabilityRaw as AvailabilityBundle | undefined;

  const dentists = useMemo(() => {
    const list = (employees ?? []) as Dentist[];
    return list.filter(isDentalStaff).slice().sort((a, b) =>
      a.full_name.localeCompare(b.full_name),
    );
  }, [employees]);

  const visibleDentists = useMemo(() => {
    if (!dentistFilter) return dentists;
    return dentists.filter((d) => String(d.id) === dentistFilter);
  }, [dentists, dentistFilter]);

  const dentistColor = useMemo(() => {
    const map = new Map<number, string>();
    dentists.forEach((d, i) => map.set(d.id, DENTIST_COLORS[i % DENTIST_COLORS.length]));
    return map;
  }, [dentists]);

  const patientList = (patients ?? []) as Patient[];
  const chairLabel = (id: number | null, name?: string | null, nameAr?: string | null) => {
    if (name) return lang === "ar" && nameAr ? nameAr : name;
    if (!id) return null;
    const c = (chairs as Array<{ id: number; name: string; name_ar: string | null }>).find((x) => x.id === id);
    if (!c) return null;
    return lang === "ar" && c.name_ar ? c.name_ar : c.name;
  };
  const selectedPatient = useMemo(
    () => patientList.find((p) => String(p.id) === patientId),
    [patientList, patientId],
  );

  const day = startOfDay(dayAnchor);
  const weekStart = startOfWeek(day, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(day, { weekStartsOn: 1 });
  const weekDays = useMemo(
    () => eachDayOfInterval({ start: weekStart, end: weekEnd }),
    [weekStart, weekEnd],
  );
  const slots = useMemo(() => buildSlots(), []);

  const appointments = (data ?? []) as Appt[];

  function appointmentsForDay(targetDay: Date) {
    const start = startOfDay(targetDay);
    const end = endOfDay(targetDay);
    return appointments.filter((a) => {
      if (!showCancelled && a.status === "cancelled") return false;
      const d = new Date(a.scheduled_at);
      return d >= start && d <= end;
    });
  }

  const dayAppointments = useMemo(() => {
    let list = appointmentsForDay(day);
    if (statusFilter) list = list.filter((a) => a.status === statusFilter);
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((a) =>
        [a.patient_name, a.dentist_name, a.reason, a.notes]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }
    return list;
  }, [appointments, day, statusFilter, searchQuery, showCancelled]);

  const dayStats = useMemo(() => {
    const base = appointmentsForDay(day);
    return {
      total: base.length,
      scheduled: base.filter((a) => a.status === "scheduled").length,
      confirmed: base.filter((a) => a.status === "confirmed").length,
      completed: base.filter((a) => a.status === "completed").length,
      noShow: base.filter((a) => a.status === "no_show").length,
    };
  }, [appointments, day, showCancelled]);

  const appointmentsByCell = useMemo(() => {
    const map = new Map<string, Appt[]>();
    for (const a of dayAppointments) {
      if (!a.dentist_id) continue;
      if (dentistFilter && String(a.dentist_id) !== dentistFilter) continue;
      const d = new Date(a.scheduled_at);
      const mins = d.getHours() * 60 + d.getMinutes();
      const slotMins = Math.floor(mins / SLOT_MIN) * SLOT_MIN;
      const h = Math.floor(slotMins / 60);
      const m = slotMins % 60;
      const key = `${a.dentist_id}|${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      const list = map.get(key) ?? [];
      list.push(a);
      map.set(key, list);
    }
    return map;
  }, [dayAppointments, dentistFilter]);

  const unassigned = useMemo(
    () => dayAppointments.filter((a) => !a.dentist_id),
    [dayAppointments],
  );

  const patientHistory = useMemo(() => {
    if (!selected) return [];
    return appointments
      .filter((a) => a.patient_id === selected.patient_id && a.id !== selected.id)
      .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime())
      .slice(0, 6);
  }, [appointments, selected]);

  const selectedPatientInfo = useMemo(() => {
    if (!selected) return null;
    return patientList.find((p) => p.id === selected.patient_id) ?? null;
  }, [selected, patientList]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["appointments"] });

  const onMutError = (err: Error) => {
    const msg = parseError(err.message, t);
    setError(msg);
    toast.error(msg);
  };

  const createMut = useMutation({
    mutationFn: (d: {
      patient_id: number;
      dentist_id: number | null;
      chair_id?: number | null;
      scheduled_at: string;
      duration_min: number;
      reason?: string | null;
      notes?: string | null;
      status?: string;
      recurring?: { frequency: "weekly" | "biweekly" | "monthly"; occurrences: number };
    }) => create({ data: d as any }),
    onSuccess: (res) => {
      invalidate();
      setError(null);
      if (res?.ids && res.ids.length > 1) {
        toast.success(t("recurring_created"));
      } else {
        toast.success(t("appointment_saved"));
      }
      setShowQuickBook(false);
    },
    onError: onMutError,
  });

  const moveMut = useMutation({
    mutationFn: (d: { id: number; scheduled_at: string; dentist_id?: number | null }) =>
      reschedule({ data: d }),
    onSuccess: () => {
      invalidate();
      setError(null);
      toast.success(t("appointment_moved"));
    },
    onError: onMutError,
  });

  const updateMut = useMutation({
    mutationFn: (d: {
      id: number;
      duration_min?: number;
      dentist_id?: number | null;
      chair_id?: number | null;
      reason?: string | null;
      notes?: string | null;
    }) => reschedule({ data: d }),
    onSuccess: (_r, vars) => {
      invalidate();
      setError(null);
      toast.success(t("appointment_updated"));
      setSelected((s) => {
        if (!s || s.id !== vars.id) return s;
        const dentist = vars.dentist_id != null
          ? dentists.find((x) => x.id === vars.dentist_id)
          : null;
        const chairId = vars.chair_id !== undefined ? vars.chair_id : s.chair_id;
        return {
          ...s,
          duration_min: vars.duration_min ?? s.duration_min,
          dentist_id: vars.dentist_id !== undefined ? vars.dentist_id : s.dentist_id,
          dentist_name: vars.dentist_id !== undefined
            ? (dentist?.full_name ?? null)
            : s.dentist_name,
          chair_id: chairId,
          chair_name: chairId ? (chairLabel(chairId) ?? s.chair_name) : null,
          reason: vars.reason !== undefined ? vars.reason : s.reason,
          notes: vars.notes !== undefined ? vars.notes : s.notes,
        };
      });
    },
    onError: onMutError,
  });

  const statusMut = useMutation({
    mutationFn: (v: { id: number; status: string }) => setStatus({ data: v as any }),
    onSuccess: () => {
      invalidate();
      setSelected(null);
      toast.success(t("appointment_updated"));
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => remove({ data: { id } }),
    onSuccess: () => {
      invalidate();
      setSelected(null);
      setError(null);
      toast.success(t("appointment_deleted"));
    },
    onError: onMutError,
  });

  function applyService(key: string, setDur: (n: number) => void, setReason: (s: string) => void) {
    const preset = SERVICE_PRESETS.find((s) => s.key === key);
    if (!preset) return;
    setDur(preset.duration);
    setReason(t(preset.key));
  }

  function openQuickBook(opts?: { dentistId?: number; time?: Date; date?: Date; patientId?: string }) {
    const targetDay = opts?.date ?? day;
    setBookDate(format(targetDay, "yyyy-MM-dd"));
    setBookTime(opts?.time ? format(opts.time, "HH:mm") : "09:00");
    setBookDentistId(opts?.dentistId ? String(opts.dentistId) : dentistFilter || (dentists[0] ? String(dentists[0].id) : ""));
    setBookPatientId(opts?.patientId ?? patientId);
    setBookDuration(durationMin);
    setBookReason(serviceKey ? t(serviceKey) : "");
    setBookNotes("");
    setBookServiceKey(serviceKey);
    setBookChairId("");
    setBookRecurring("");
    setBookRecurringCount(4);
    setShowQuickBook(true);
    setError(null);
  }

  function submitQuickBook() {
    if (!bookPatientId) {
      setError(t("no_patient_selected"));
      return;
    }
    if (!bookDate || !bookTime) return;
    const scheduled = new Date(`${bookDate}T${bookTime}:00`);
    if (bookDentistId) {
      const block = getSlotBlockReason(
        Number(bookDentistId),
        scheduled,
        bookDuration,
        availability,
      );
      if (block) {
        setError(blockReasonLabel(block, t));
        return;
      }
    }
    createMut.mutate({
      patient_id: Number(bookPatientId),
      dentist_id: bookDentistId ? Number(bookDentistId) : null,
      chair_id: bookChairId ? Number(bookChairId) : null,
      scheduled_at: toMysqlDatetime(scheduled),
      duration_min: bookDuration,
      reason: bookReason || null,
      notes: bookNotes || null,
      status: "scheduled",
      ...(bookRecurring
        ? { recurring: { frequency: bookRecurring, occurrences: bookRecurringCount } }
        : {}),
    });
  }

  async function handleSendReminders() {
    try {
      const r = await runReminders();
      const total = (r?.sent24 ?? 0) + (r?.sent2 ?? 0);
      if (total > 0) toast.success(t("reminders_sent"));
      else toast.message(t("reminders_none"));
    } catch {
      toast.error(t("reminders_none"));
    }
  }

  function onDropCell(dentist: Dentist, slot: Date, e: DragEvent) {
    e.preventDefault();
    setDragOverKey(null);
    const payload = parseDrag(e);
    if (!payload) return;

    const scheduled = setSeconds(
      setMinutes(setHours(day, slot.getHours()), slot.getMinutes()),
      0,
    );
    const duration = payload.kind === "patient"
      ? (payload.durationMin || durationMin || DEFAULT_DURATION)
      : DEFAULT_DURATION;
    const block = getSlotBlockReason(dentist.id, scheduled, duration, availability);
    if (block) {
      setError(blockReasonLabel(block, t));
      toast.error(blockReasonLabel(block, t));
      return;
    }

    const scheduledAt = toMysqlDatetime(scheduled);

    if (payload.kind === "patient") {
      createMut.mutate({
        patient_id: payload.patientId,
        dentist_id: dentist.id,
        scheduled_at: scheduledAt,
        duration_min: payload.durationMin || durationMin || DEFAULT_DURATION,
        reason: payload.reason || (serviceKey ? t(serviceKey) : null),
      });
      return;
    }

    if (payload.kind === "appointment") {
      moveMut.mutate({
        id: payload.appointmentId,
        scheduled_at: scheduledAt,
        dentist_id: dentist.id,
      });
    }
  }

  function startPatientDrag(e: DragEvent) {
    if (!patientId) {
      e.preventDefault();
      setError(t("no_patient_selected"));
      return;
    }
    setError(null);
    const payload: DragPayload = {
      kind: "patient",
      patientId: Number(patientId),
      durationMin,
      reason: serviceKey ? t(serviceKey) : undefined,
    };
    e.dataTransfer.setData("application/json", JSON.stringify(payload));
    e.dataTransfer.setData("text/plain", JSON.stringify(payload));
    e.dataTransfer.effectAllowed = "copy";
  }

  function startApptDrag(a: Appt, e: DragEvent) {
    const payload: DragPayload = { kind: "appointment", appointmentId: a.id };
    e.dataTransfer.setData("application/json", JSON.stringify(payload));
    e.dataTransfer.setData("text/plain", JSON.stringify(payload));
    e.dataTransfer.effectAllowed = "move";
  }

  function openAppt(a: Appt) {
    setSelected(a);
    setEditDuration(a.duration_min || DEFAULT_DURATION);
    setEditDentistId(a.dentist_id ? String(a.dentist_id) : "");
    setEditChairId(a.chair_id ? String(a.chair_id) : "");
    setEditReason(a.reason ?? "");
    setEditNotes(a.notes ?? "");
    setError(null);
  }

  function duplicateAppt(a: Appt) {
    setSelected(null);
    setPatientId(String(a.patient_id));
    const preset = SERVICE_PRESETS.find((s) => t(s.key) === a.reason);
    setServiceKey(preset?.key ?? "");
    setDurationMin(a.duration_min || DEFAULT_DURATION);
    openQuickBook({
      patientId: String(a.patient_id),
      dentistId: a.dentist_id ?? undefined,
      date: addDays(day, 1),
    });
    setBookDuration(a.duration_min || DEFAULT_DURATION);
    setBookReason(a.reason ?? "");
    setBookNotes(a.notes ?? "");
    setBookServiceKey(preset?.key ?? "");
  }

  const busy = createMut.isPending || moveMut.isPending || deleteMut.isPending || updateMut.isPending;
  const weekStrip = eachDayOfInterval({ start: addDays(day, -3), end: addDays(day, 3) });

  const hasEditChanges = selected && (
    editDuration !== (selected.duration_min || DEFAULT_DURATION) ||
    editDentistId !== (selected.dentist_id ? String(selected.dentist_id) : "") ||
    editChairId !== (selected.chair_id ? String(selected.chair_id) : "") ||
    editReason !== (selected.reason ?? "") ||
    editNotes !== (selected.notes ?? "")
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("appointments")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border overflow-hidden text-sm">
              <button
                type="button"
                onClick={() => setPageTab("calendar")}
                className={`flex items-center gap-1.5 px-3 py-1.5 ${pageTab === "calendar" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
              >
                <LayoutGrid size={14} />
                {t("calendar_tab")}
              </button>
              <button
                type="button"
                onClick={() => setPageTab("waitlist")}
                className={`flex items-center gap-1.5 px-3 py-1.5 ${pageTab === "waitlist" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
              >
                <ListOrdered size={14} />
                {t("waitlist_tab")}
              </button>
            </div>
            <Button type="button" variant="secondary" onClick={handleSendReminders}>
              <Bell size={16} />
              {t("send_reminders")}
            </Button>
            <Button type="button" onClick={() => openQuickBook()}>
              <Plus size={16} />
              {t("quick_book")}
            </Button>
          </div>
        }
      />

      {pageTab === "waitlist" ? (
        <WaitlistPanel patients={patientList} dentists={dentists} />
      ) : (
      <>

      {/* Day stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {[
          { label: t("day_total"), value: dayStats.total, tone: "text-foreground" },
          { label: t("scheduled"), value: dayStats.scheduled, tone: "text-sky-600" },
          { label: t("confirmed"), value: dayStats.confirmed, tone: "text-emerald-600" },
          { label: t("completed"), value: dayStats.completed, tone: "text-muted-foreground" },
          { label: t("no_show"), value: dayStats.noShow, tone: "text-amber-600" },
        ].map((s) => (
          <Card key={s.label} className="!p-3 text-center">
            <div className={`text-2xl font-bold ${s.tone}`}>{s.value}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </Card>
        ))}
      </div>

      <Card className="!p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{t("drag_patient_hint")}</p>
          <div className="flex rounded-md border overflow-hidden text-sm">
            <button
              type="button"
              onClick={() => setViewMode("day")}
              className={`flex items-center gap-1.5 px-3 py-1.5 ${viewMode === "day" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
            >
              <LayoutGrid size={14} />
              {t("day_view")}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`flex items-center gap-1.5 px-3 py-1.5 ${viewMode === "week" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
            >
              <CalendarDays size={14} />
              {t("week_view")}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
          <Field label={t("patient")}>
            <PatientAutocomplete
              patients={patientList}
              value={patientId}
              onChange={setPatientId}
              placeholder={t("search_patients")}
            />
          </Field>
          <Field label={t("dentist")}>
            <Select value={dentistFilter} onChange={(e) => setDentistFilter(e.target.value)}>
              <option value="">{t("all_dentists")}</option>
              {dentists.map((d) => (
                <option key={d.id} value={d.id}>{d.full_name}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("service_type")}>
            <Select
              value={serviceKey}
              onChange={(e) => {
                const key = e.target.value;
                setServiceKey(key);
                if (key) applyService(key, setDurationMin, () => {});
              }}
            >
              <option value="">{t("custom_reason")}</option>
              {SERVICE_PRESETS.map((s) => (
                <option key={s.key} value={s.key}>{t(s.key)} ({s.duration} {t("mins")})</option>
              ))}
            </Select>
          </Field>
          <Field label={t("visit_duration")}>
            <Select
              value={String(durationMin)}
              onChange={(e) => setDurationMin(Number(e.target.value))}
            >
              {DURATION_OPTIONS.map((d) => (
                <option key={d} value={d}>{d} {t("mins")}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <Field label={t("search_appointments")}>
            <div className="relative">
              <Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="ps-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("search_appointments")}
              />
            </div>
          </Field>
          <Field label={t("filter_status")}>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">{t("all")}</option>
              {["scheduled", "confirmed", "completed", "cancelled", "no_show"].map((s) => (
                <option key={s} value={s}>{t(s as any)}</option>
              ))}
            </Select>
          </Field>
          <label className="flex items-center gap-2 h-9 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={showCancelled}
              onChange={(e) => setShowCancelled(e.target.checked)}
              className="rounded border"
            />
            {t("show_cancelled")}
          </label>
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          {selectedPatient ? (
            <div
              draggable
              onDragStart={startPatientDrag}
              className="flex items-center gap-2 h-9 px-3 rounded-md border border-primary/40 bg-primary-soft text-sm font-medium cursor-grab active:cursor-grabbing select-none"
              title={t("drag_to_schedule")}
            >
              <GripVertical size={16} className="text-primary shrink-0" />
              <span className="truncate">{selectedPatient.full_name}</span>
              <span className="ms-auto text-xs text-muted-foreground whitespace-nowrap">
                {durationMin} {t("mins")}
                {serviceKey && ` · ${t(serviceKey)}`}
              </span>
            </div>
          ) : (
            <div className="flex items-center h-9 px-3 rounded-md border border-dashed text-sm text-muted-foreground">
              {t("no_patient_selected")}
            </div>
          )}
          <span className="text-xs text-muted-foreground hidden sm:inline">{t("click_to_book")}</span>
        </div>

        {error && !selected && !showQuickBook && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 text-destructive text-sm px-3 py-2">
            {error}
          </div>
        )}
      </Card>

      <Card className="!p-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b bg-muted/40">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              className="!px-2"
              onClick={() => setDayAnchor((d) => addDays(d, viewMode === "week" ? -7 : -1))}
              aria-label={viewMode === "week" ? t("previous_week") : t("previous_day")}
            >
              <ChevronLeft size={18} className="rtl:rotate-180" />
            </Button>
            <Button type="button" variant="secondary" className="!h-8" onClick={() => setDayAnchor(new Date())}>
              {t("today")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="!px-2"
              onClick={() => setDayAnchor((d) => addDays(d, viewMode === "week" ? 7 : 1))}
              aria-label={viewMode === "week" ? t("next_week") : t("next_day")}
            >
              <ChevronRight size={18} className="rtl:rotate-180" />
            </Button>
          </div>
          <div className="text-sm font-semibold">
            {viewMode === "week"
              ? `${t("week_of")} ${format(weekStart, "d MMM", { locale })} – ${format(weekEnd, "d MMM yyyy", { locale })}`
              : format(day, "EEEE, d MMMM yyyy", { locale })}
          </div>
          {busy && <span className="text-xs text-muted-foreground animate-pulse">{t("save")}…</span>}
        </div>

        {viewMode === "day" && (
          <div className="flex gap-1 overflow-x-auto px-3 py-2 border-b bg-background">
            {weekStrip.map((d) => {
              const active = isSameDay(d, day);
              const count = appointmentsForDay(d).length;
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  onClick={() => setDayAnchor(d)}
                  className={`min-w-[3.25rem] rounded-md px-2 py-1.5 text-center transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : isToday(d)
                        ? "bg-primary-soft text-primary"
                        : "hover:bg-accent"
                  }`}
                >
                  <div className="text-[10px] uppercase opacity-80">{format(d, "EEE", { locale })}</div>
                  <div className="text-sm font-semibold leading-none">{format(d, "d")}</div>
                  {count > 0 && (
                    <div className={`text-[10px] mt-0.5 ${active ? "opacity-90" : "text-muted-foreground"}`}>
                      {count}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {viewMode === "week" ? (
          visibleDentists.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">{t("no_dentists")}</div>
          ) : (
            <div className="overflow-auto max-h-[calc(100vh-22rem)]">
              <div className="grid grid-cols-7 min-w-[840px]">
                {weekDays.map((wd) => {
                  const dayAppts = appointmentsForDay(wd).filter((a) => {
                    if (statusFilter && a.status !== statusFilter) return false;
                    if (searchQuery.trim()) {
                      const q = searchQuery.trim().toLowerCase();
                      return [a.patient_name, a.dentist_name, a.reason]
                        .filter(Boolean).join(" ").toLowerCase().includes(q);
                    }
                    return true;
                  }).sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

                  return (
                    <div
                      key={wd.toISOString()}
                      className={`border-e last:border-e-0 min-h-[200px] ${isSameDay(wd, day) ? "bg-primary/5" : ""}`}
                    >
                      <button
                        type="button"
                        onClick={() => { setDayAnchor(wd); setViewMode("day"); }}
                        className={`w-full px-2 py-2 border-b text-center hover:bg-accent/50 ${
                          isToday(wd) ? "bg-primary-soft" : "bg-muted/30"
                        }`}
                      >
                        <div className="text-[10px] uppercase text-muted-foreground">{format(wd, "EEE", { locale })}</div>
                        <div className={`text-sm font-bold ${isSameDay(wd, day) ? "text-primary" : ""}`}>
                          {format(wd, "d")}
                        </div>
                        <div className="text-[10px] text-muted-foreground">{dayAppts.length}</div>
                      </button>
                      <div className="p-1 space-y-1">
                        {dayAppts.length === 0 ? (
                          <div className="text-[10px] text-center text-muted-foreground py-4">{t("no_appointments_day")}</div>
                        ) : (
                          dayAppts.map((a) => {
                            const color = a.dentist_id
                              ? (dentistColor.get(a.dentist_id) ?? DENTIST_COLORS[0])
                              : "bg-muted border-border";
                            return (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() => openAppt(a)}
                                className={`w-full text-start rounded px-1.5 py-1 text-[10px] leading-tight border ${color}`}
                              >
                                <div className="font-semibold truncate">{format(new Date(a.scheduled_at), "HH:mm")} · {a.patient_name}</div>
                                {a.dentist_name && (
                                  <div className="truncate opacity-75">{t("dr_prefix")} {a.dentist_name}</div>
                                )}
                                {a.reason && <div className="truncate opacity-65">{a.reason}</div>}
                                <span className="inline-block mt-0.5">
                                  <Badge tone={STATUS_TONES[a.status]}>{t(a.status as any)}</Badge>
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )
        ) : visibleDentists.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">{t("no_dentists")}</div>
        ) : (
          <div className="overflow-auto max-h-[calc(100vh-22rem)]">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead className="sticky top-0 z-10 bg-card">
                <tr>
                  <th className="w-16 px-2 py-2.5 text-xs font-medium text-muted-foreground border-b border-e bg-muted/50" />
                  {visibleDentists.map((dentist) => {
                    const dayBlock = isDentistDayBlocked(dentist.id, day, availability);
                    return (
                    <th
                      key={dentist.id}
                      className={`px-2 py-2.5 text-center border-b border-e font-semibold bg-muted/50 min-w-[140px] ${
                        dayBlock ? "opacity-70" : ""
                      }`}
                    >
                      <div className="text-[11px] font-medium uppercase tracking-wide opacity-70">
                        {t("dentist")}
                      </div>
                      <div className="text-sm leading-tight">
                        {t("dr_prefix")} {dentist.full_name}
                      </div>
                      {dayBlock && (
                        <div className="mt-1">
                          <Badge tone={dayBlock === "on_leave" ? "warning" : "default"}>
                            {dayBlock === "on_leave" ? t("on_leave") : t("day_off")}
                          </Badge>
                        </div>
                      )}
                    </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {slots.map((slot) => (
                  <tr key={format(slot, "HH:mm")}>
                    <td className="px-2 py-0 text-[11px] text-muted-foreground text-end align-top border-b border-e bg-muted/20 whitespace-nowrap pt-1">
                      {format(slot, "HH:mm")}
                    </td>
                    {visibleDentists.map((dentist) => {
                      const key = cellKey(dentist.id, slot);
                      const cellAppts = appointmentsByCell.get(key) ?? [];
                      const isOver = dragOverKey === key;
                      const color = dentistColor.get(dentist.id) ?? DENTIST_COLORS[0];
                      const slotWhen = setSeconds(
                        setMinutes(setHours(day, slot.getHours()), slot.getMinutes()),
                        0,
                      );
                      const block = getSlotBlockReason(dentist.id, slotWhen, durationMin || DEFAULT_DURATION, availability);
                      const blocked = !!block && cellAppts.length === 0;
                      return (
                        <td
                          key={key}
                          className={`relative h-12 border-b border-e align-top p-0.5 transition-colors ${
                            blocked
                              ? "bg-muted/50 cursor-not-allowed"
                              : isOver
                                ? "bg-primary/15 ring-2 ring-inset ring-primary/40 cursor-pointer"
                                : "hover:bg-accent/40 cursor-pointer"
                          }`}
                          title={blocked ? blockReasonLabel(block, t) : undefined}
                          onClick={() => {
                            if (blocked || busy) return;
                            if (cellAppts.length === 0) {
                              openQuickBook({ dentistId: dentist.id, time: slot });
                            }
                          }}
                          onDragOver={(e) => {
                            if (blocked) {
                              e.dataTransfer.dropEffect = "none";
                              return;
                            }
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "copy";
                            setDragOverKey(key);
                          }}
                          onDragLeave={() => setDragOverKey((k) => (k === key ? null : k))}
                          onDrop={(e) => {
                            if (blocked) {
                              e.preventDefault();
                              return;
                            }
                            onDropCell(dentist, slot, e);
                          }}
                        >
                          {blocked && (
                            <div className="absolute inset-0 grid place-items-center text-[9px] text-muted-foreground pointer-events-none px-1 text-center leading-tight">
                              {block === "on_leave" ? t("on_leave") : t("slot_unavailable")}
                            </div>
                          )}
                          {!blocked && isOver && cellAppts.length === 0 && (
                            <div className="absolute inset-0 grid place-items-center text-[10px] text-primary font-medium pointer-events-none">
                              {t("drop_to_book")}
                            </div>
                          )}
                          {!blocked && cellAppts.length === 0 && !isOver && (
                            <div className="absolute inset-0 opacity-0 hover:opacity-100 grid place-items-center text-[9px] text-muted-foreground pointer-events-none">
                              {t("free_slot")}
                            </div>
                          )}
                          <div className="flex flex-col gap-0.5">
                            {cellAppts.map((a) => {
                              const dur = a.duration_min ?? DEFAULT_DURATION;
                              const rows = Math.max(1, Math.ceil(dur / SLOT_MIN));
                              const dentistName = a.dentist_name || dentist.full_name;
                              return (
                                <button
                                  key={a.id}
                                  type="button"
                                  draggable
                                  onDragStart={(e) => startApptDrag(a, e)}
                                  onClick={(e) => { e.stopPropagation(); openAppt(a); }}
                                  style={{ minHeight: `${rows * 2.5}rem` }}
                                  className={`w-full text-start rounded px-1.5 py-1 text-[11px] leading-tight border cursor-grab active:cursor-grabbing shadow-sm ${color}`}
                                  title={`${a.patient_name} · ${t("dr_prefix")} ${dentistName} · ${dur} ${t("mins")}`}
                                >
                                  <div className="flex items-center gap-1">
                                    <span className="font-semibold truncate flex-1">{a.patient_name}</span>
                                    <span className="shrink-0 scale-90 origin-end">
                                      <Badge tone={STATUS_TONES[a.status]}>
                                        {t(a.status as any)}
                                      </Badge>
                                    </span>
                                  </div>
                                  {a.reason && (
                                    <div className="truncate opacity-80 text-[10px]">{a.reason}</div>
                                  )}
                                  <div className="opacity-65 truncate">
                                    {format(new Date(a.scheduled_at), "HH:mm")} · {dur}{t("mins")}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {viewMode === "day" && unassigned.length > 0 && (
          <div className="border-t px-4 py-3 space-y-2 bg-muted/20">
            <div className="text-xs font-medium text-muted-foreground">
              {t("dentist")}: —
            </div>
            <div className="flex flex-wrap gap-2">
              {unassigned.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  draggable
                  onDragStart={(e) => startApptDrag(a, e)}
                  onClick={() => openAppt(a)}
                  className="rounded-md border border-dashed bg-background px-2.5 py-1.5 text-xs text-start cursor-grab active:cursor-grabbing"
                >
                  <div className="font-semibold">{a.patient_name}</div>
                  <div className="text-muted-foreground">
                    {format(new Date(a.scheduled_at), "HH:mm")} · {a.duration_min ?? DEFAULT_DURATION}{t("mins")}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>
      </>
      )}

      {/* Detail side panel */}
      <SidePanel open={!!selected} onClose={() => { setSelected(null); setConfirmDelete(false); }} title={selected?.patient_name ?? ""} widthClass="max-w-xl">
        {selected && (
          <div className="space-y-4">
            {selectedPatientInfo && (
              <div className="flex flex-wrap gap-3 p-3 rounded-lg bg-muted/40 text-sm">
                <span className="flex items-center gap-1.5"><User size={14} />{selectedPatientInfo.full_name}</span>
                {selectedPatientInfo.file_no && <span className="text-muted-foreground">{t("file_no")}: {selectedPatientInfo.file_no}</span>}
                {selectedPatientInfo.phone && <span className="text-muted-foreground">{t("phone")}: {selectedPatientInfo.phone}</span>}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-muted-foreground block text-xs">{t("date_time")}</span>
                <span className="font-medium flex items-center gap-1">
                  <Clock size={14} />
                  {new Date(selected.scheduled_at).toLocaleString(lang === "ar" ? "ar-AE" : "en-GB")}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block text-xs">{t("status")}</span>
                <Badge tone={STATUS_TONES[selected.status]}>{t(selected.status as any)}</Badge>
              </div>
              {selected.chair_id && (
                <div className="col-span-2">
                  <span className="text-muted-foreground block text-xs">{t("treatment_chair")}</span>
                  <span className="font-medium">{chairLabel(selected.chair_id, selected.chair_name, selected.chair_name_ar)}</span>
                </div>
              )}
              {selected.recurring_group_id && (
                <div className="col-span-2 text-xs text-muted-foreground">{t("recurring_appointment")}</div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {selected.status !== "confirmed" && selected.status !== "completed" && selected.status !== "cancelled" && (
                <Button type="button" variant="success" className="!h-8 !text-xs" onClick={() => statusMut.mutate({ id: selected.id, status: "confirmed" })}>
                  {t("mark_confirmed")}
                </Button>
              )}
              {selected.status !== "completed" && selected.status !== "cancelled" && (
                <Button type="button" variant="secondary" className="!h-8 !text-xs" onClick={() => statusMut.mutate({ id: selected.id, status: "completed" })}>
                  {t("mark_completed")}
                </Button>
              )}
              <Button type="button" variant="ghost" className="!h-8 !text-xs" onClick={() => duplicateAppt(selected)}>
                <Copy size={12} />
                {t("duplicate_appointment")}
              </Button>
              {selected.status !== "cancelled" && (
                <Link
                  to="/treatments"
                  search={{ patient: String(selected.patient_id), appointment: String(selected.id) }}
                >
                  <Button type="button" variant="secondary" className="!h-8 !text-xs">
                    <Stethoscope size={12} />
                    {t("document_treatment")}
                  </Button>
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t("dentist")}>
                <Select value={editDentistId} onChange={(e) => setEditDentistId(e.target.value)}>
                  <option value="">—</option>
                  {dentists.map((d) => (
                    <option key={d.id} value={d.id}>{t("dr_prefix")} {d.full_name}</option>
                  ))}
                </Select>
              </Field>
              <Field label={t("treatment_chair")}>
                <Select value={editChairId} onChange={(e) => setEditChairId(e.target.value)}>
                  <option value="">—</option>
                  {(chairs as Array<{ id: number; name: string; name_ar: string | null }>).map((c) => (
                    <option key={c.id} value={c.id}>{lang === "ar" && c.name_ar ? c.name_ar : c.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label={t("visit_duration")}>
                <Select value={String(editDuration)} onChange={(e) => setEditDuration(Number(e.target.value))}>
                  {DURATION_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d} {t("mins")}</option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label={t("service_type")}>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {SERVICE_PRESETS.slice(0, 6).map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => { setEditReason(t(s.key)); setEditDuration(s.duration); }}
                    className={`text-xs px-2 py-1 rounded-full border hover:bg-accent ${editReason === t(s.key) ? "bg-primary text-primary-foreground border-primary" : ""}`}
                  >
                    {t(s.key)}
                  </button>
                ))}
              </div>
              <Input value={editReason} onChange={(e) => setEditReason(e.target.value)} placeholder={t("reason")} />
            </Field>

            <Field label={t("appt_notes")}>
              <Textarea rows={3} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder={t("appt_notes")} />
            </Field>

            <Field label={t("status")}>
              <Select
                value={selected.status}
                onChange={(e) => statusMut.mutate({ id: selected.id, status: e.target.value })}
              >
                {["scheduled", "confirmed", "completed", "cancelled", "no_show"].map((s) => (
                  <option key={s} value={s}>{t(s as any)}</option>
                ))}
              </Select>
            </Field>

            {patientHistory.length > 0 && (
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-2">
                  {t("patient_history")} ({patientHistory.length} {t("past_visits")})
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {patientHistory.map((h) => (
                    <div key={h.id} className="flex justify-between text-xs p-2 rounded bg-muted/30">
                      <span>{format(new Date(h.scheduled_at), "d MMM yyyy HH:mm", { locale })}</span>
                      <span className="text-muted-foreground truncate ms-2">{h.reason || t(h.status as any)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 text-destructive text-sm px-3 py-2">
                {error}
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-2 pt-1 border-t">
              <Button
                type="button"
                variant="danger"
                disabled={deleteMut.isPending}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={14} />
                {t("delete_appointment")}
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setSelected(null)}>
                  {t("cancel")}
                </Button>
                <Button
                  type="button"
                  disabled={updateMut.isPending || !hasEditChanges}
                  onClick={() =>
                    updateMut.mutate({
                      id: selected.id,
                      duration_min: editDuration,
                      dentist_id: editDentistId ? Number(editDentistId) : null,
                      chair_id: editChairId ? Number(editChairId) : null,
                      reason: editReason || null,
                      notes: editNotes || null,
                    })
                  }
                >
                  {t("save")}
                </Button>
              </div>
            </div>
          </div>
        )}
      </SidePanel>

      {/* Quick book panel */}
      <SidePanel open={showQuickBook} onClose={() => setShowQuickBook(false)} title={t("book_appointment")}>
        <div className="space-y-4">
          <Field label={t("patient")}>
            <PatientAutocomplete
              patients={patientList}
              value={bookPatientId}
              onChange={setBookPatientId}
              placeholder={t("search_patients")}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label={t("select_date")}>
              <Input type="date" value={bookDate} onChange={(e) => setBookDate(e.target.value)} />
            </Field>
            <Field label={t("select_time")}>
              <Input type="time" value={bookTime} onChange={(e) => setBookTime(e.target.value)} step={1800} />
            </Field>
          </div>

          <Field label={t("dentist")}>
            <Select value={bookDentistId} onChange={(e) => setBookDentistId(e.target.value)}>
              <option value="">—</option>
              {dentists.map((d) => (
                <option key={d.id} value={d.id}>{t("dr_prefix")} {d.full_name}</option>
              ))}
            </Select>
          </Field>

          <Field label={t("treatment_chair")}>
            <Select value={bookChairId} onChange={(e) => setBookChairId(e.target.value)}>
              <option value="">—</option>
              {(chairs as Array<{ id: number; name: string; name_ar: string | null }>).map((c) => (
                <option key={c.id} value={c.id}>{lang === "ar" && c.name_ar ? c.name_ar : c.name}</option>
              ))}
            </Select>
          </Field>

          <Field label={t("service_type")}>
            <Select
              value={bookServiceKey}
              onChange={(e) => {
                const key = e.target.value;
                setBookServiceKey(key);
                if (key) applyService(key, setBookDuration, setBookReason);
              }}
            >
              <option value="">{t("custom_reason")}</option>
              {SERVICE_PRESETS.map((s) => (
                <option key={s.key} value={s.key}>{t(s.key)} ({s.duration} {t("mins")})</option>
              ))}
            </Select>
          </Field>

          <Field label={t("visit_duration")}>
            <Select value={String(bookDuration)} onChange={(e) => setBookDuration(Number(e.target.value))}>
              {DURATION_OPTIONS.map((d) => (
                <option key={d} value={d}>{d} {t("mins")}</option>
              ))}
            </Select>
          </Field>

          <Field label={t("reason")}>
            <Input value={bookReason} onChange={(e) => setBookReason(e.target.value)} placeholder={t("reason")} />
          </Field>

          <Field label={t("appt_notes")}>
            <Textarea rows={3} value={bookNotes} onChange={(e) => setBookNotes(e.target.value)} />
          </Field>

          <div className="rounded-lg border p-3 space-y-3 bg-muted/20">
            <div className="text-sm font-medium">{t("recurring_appointment")}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t("recurring_appointment")}>
                <Select value={bookRecurring} onChange={(e) => setBookRecurring(e.target.value as RecurringFreq)}>
                  <option value="">—</option>
                  <option value="weekly">{t("recurring_weekly")}</option>
                  <option value="biweekly">{t("recurring_biweekly")}</option>
                  <option value="monthly">{t("recurring_monthly")}</option>
                </Select>
              </Field>
              {bookRecurring && (
                <Field label={t("recurring_count")}>
                  <Select value={String(bookRecurringCount)} onChange={(e) => setBookRecurringCount(Number(e.target.value))}>
                    {[2, 3, 4, 6, 8, 12].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </Select>
                </Field>
              )}
            </div>
          </div>

          {error && showQuickBook && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 text-destructive text-sm px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowQuickBook(false)}>
              {t("cancel")}
            </Button>
            <Button type="button" className="flex-1" disabled={createMut.isPending} onClick={submitQuickBook}>
              {t("book_appointment")}
            </Button>
          </div>
        </div>
      </SidePanel>

      <ConfirmDialog
        open={confirmDelete && !!selected}
        onClose={() => setConfirmDelete(false)}
        title={t("confirm_delete")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        confirming={deleteMut.isPending}
        onConfirm={() => {
          if (!selected) return;
          deleteMut.mutate(selected.id, { onSettled: () => setConfirmDelete(false) });
        }}
      />
    </div>
  );
}
