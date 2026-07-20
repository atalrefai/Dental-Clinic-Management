import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  addToAppointmentWaitlist,
  bookFromWaitlist,
  listAppointmentWaitlist,
  listTreatmentChairs,
  removeFromAppointmentWaitlist,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, Field, Input, Select, Textarea } from "@/components/ui-kit";
import { CalendarClock, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";

type WaitEntry = {
  id: number;
  patient_id: number;
  patient_name: string;
  patient_phone: string | null;
  dentist_id: number | null;
  dentist_name: string | null;
  preferred_date: string | null;
  preferred_time_start: string | null;
  preferred_time_end: string | null;
  duration_min: number;
  reason: string | null;
  notes: string | null;
  status: string;
  offered_slot_at: string | null;
  created_at: string;
};

type Chair = { id: number; name: string; name_ar: string | null };

type Patient = { id: number; full_name: string };

type Dentist = { id: number; full_name: string };

function PatientAutocompleteMini({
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
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {patients.map((p) => (
        <option key={p.id} value={p.id}>{p.full_name}</option>
      ))}
    </Select>
  );
}

export function WaitlistPanel({
  patients,
  dentists,
}: {
  patients: Patient[];
  dentists: Dentist[];
}) {
  const { t, lang } = useI18n();
  const qc = useQueryClient();
  const listWl = useServerFn(listAppointmentWaitlist);
  const listChairs = useServerFn(listTreatmentChairs);
  const addWl = useServerFn(addToAppointmentWaitlist);
  const removeWl = useServerFn(removeFromAppointmentWaitlist);
  const bookWl = useServerFn(bookFromWaitlist);

  const [patientId, setPatientId] = useState("");
  const [dentistId, setDentistId] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [timeStart, setTimeStart] = useState("");
  const [timeEnd, setTimeEnd] = useState("");
  const [duration, setDuration] = useState(30);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [bookEntryId, setBookEntryId] = useState<number | null>(null);
  const [bookAt, setBookAt] = useState("");
  const [bookChairId, setBookChairId] = useState("");
  const [bookDentistId, setBookDentistId] = useState("");

  const { data: waitlist = [], isLoading } = useQuery({
    queryKey: ["appointment-waitlist"],
    queryFn: () => listWl(),
  });
  const { data: chairs = [] } = useQuery({
    queryKey: ["treatment-chairs"],
    queryFn: () => listChairs(),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["appointment-waitlist"] });
    qc.invalidateQueries({ queryKey: ["appointments"] });
  };

  const addMut = useMutation({
    mutationFn: () => addWl({
      data: {
        patient_id: Number(patientId),
        dentist_id: dentistId ? Number(dentistId) : null,
        preferred_date: preferredDate || null,
        preferred_time_start: timeStart || null,
        preferred_time_end: timeEnd || null,
        duration_min: duration,
        reason: reason || null,
        notes: notes || null,
      },
    }),
    onSuccess: () => {
      invalidate();
      setPatientId("");
      setReason("");
      setNotes("");
      toast.success(t("waitlist_added"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeMut = useMutation({
    mutationFn: (id: number) => removeWl({ data: { id } }),
    onSuccess: () => {
      invalidate();
      toast.success(t("waitlist_removed"));
    },
  });

  const bookMut = useMutation({
    mutationFn: () => bookWl({
      data: {
        waitlist_id: bookEntryId!,
        scheduled_at: bookAt.replace("T", " ") + ":00",
        dentist_id: bookDentistId ? Number(bookDentistId) : null,
        chair_id: bookChairId ? Number(bookChairId) : null,
      },
    }),
    onSuccess: () => {
      invalidate();
      setBookEntryId(null);
      toast.success(t("appointment_saved"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const chairLabel = (c: Chair) => (lang === "ar" && c.name_ar ? c.name_ar : c.name);

  return (
    <div className="space-y-4">
      <Card className="!p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <UserPlus size={16} />
          {t("add_to_waitlist")}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          <Field label={t("patient")}>
            <PatientAutocompleteMini
              patients={patients}
              value={patientId}
              onChange={setPatientId}
              placeholder={t("select_patient")}
            />
          </Field>
          <Field label={t("dentist")}>
            <Select value={dentistId} onChange={(e) => setDentistId(e.target.value)}>
              <option value="">{t("any_dentist")}</option>
              {dentists.map((d) => (
                <option key={d.id} value={d.id}>{d.full_name}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("preferred_date")}>
            <Input type="date" value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} />
          </Field>
          <Field label={t("visit_duration")}>
            <Select value={String(duration)} onChange={(e) => setDuration(Number(e.target.value))}>
              {[30, 45, 60, 90].map((d) => (
                <option key={d} value={d}>{d} {t("mins")}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label={t("preferred_time_from")}>
            <Input type="time" value={timeStart} onChange={(e) => setTimeStart(e.target.value)} />
          </Field>
          <Field label={t("preferred_time_to")}>
            <Input type="time" value={timeEnd} onChange={(e) => setTimeEnd(e.target.value)} />
          </Field>
        </div>
        <Field label={t("reason")}>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <Field label={t("appt_notes")}>
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <Button
          type="button"
          disabled={!patientId || addMut.isPending}
          onClick={() => addMut.mutate()}
        >
          {t("add_to_waitlist")}
        </Button>
      </Card>

      <Card className="!p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <CalendarClock size={16} />
            {t("waitlist")}
          </div>
          <span className="text-xs text-muted-foreground">
            {(waitlist as WaitEntry[]).length} {t("entries")}
          </span>
        </div>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : (waitlist as WaitEntry[]).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("waitlist_empty")}</p>
        ) : (
          <div className="space-y-2">
            {(waitlist as WaitEntry[]).map((w) => (
              <div
                key={w.id}
                className="flex flex-wrap items-start justify-between gap-2 p-3 rounded-lg border bg-card text-sm"
              >
                <div className="space-y-1 min-w-0">
                  <div className="font-medium">{w.patient_name}</div>
                  <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5">
                    {w.dentist_name && <span>{t("dr_prefix")} {w.dentist_name}</span>}
                    {w.preferred_date && <span>{w.preferred_date}</span>}
                    {w.preferred_time_start && (
                      <span>{w.preferred_time_start}{w.preferred_time_end ? ` – ${w.preferred_time_end}` : ""}</span>
                    )}
                    <span>{w.duration_min} {t("mins")}</span>
                  </div>
                  {w.reason && <div className="text-xs">{w.reason}</div>}
                  {w.offered_slot_at && (
                    <div className="text-xs text-amber-700 dark:text-amber-400">
                      {t("offered_slot")}: {new Date(w.offered_slot_at).toLocaleString()}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span><Badge tone={w.status === "offered" ? "warning" : "info"}>{t(`wl_${w.status}` as any) || w.status}</Badge></span>
                  <Button
                    type="button"
                    variant="secondary"
                    className="!h-8 !text-xs"
                    onClick={() => {
                      setBookEntryId(w.id);
                      setBookDentistId(w.dentist_id ? String(w.dentist_id) : "");
                      setBookAt(
                        w.offered_slot_at
                          ? new Date(w.offered_slot_at).toISOString().slice(0, 16)
                          : w.preferred_date
                            ? `${w.preferred_date}T${w.preferred_time_start || "09:00"}`
                            : "",
                      );
                    }}
                  >
                    {t("book_from_waitlist")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="!h-8 !px-2"
                    disabled={removeMut.isPending}
                    onClick={() => removeMut.mutate(w.id)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {bookEntryId && (
        <Card className="!p-4 space-y-3 border-primary/30">
          <div className="text-sm font-medium">{t("book_from_waitlist")}</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label={t("date_time")}>
              <Input type="datetime-local" value={bookAt} onChange={(e) => setBookAt(e.target.value)} />
            </Field>
            <Field label={t("dentist")}>
              <Select value={bookDentistId} onChange={(e) => setBookDentistId(e.target.value)}>
                <option value="">—</option>
                {dentists.map((d) => (
                  <option key={d.id} value={d.id}>{d.full_name}</option>
                ))}
              </Select>
            </Field>
            <Field label={t("treatment_chair")}>
              <Select value={bookChairId} onChange={(e) => setBookChairId(e.target.value)}>
                <option value="">—</option>
                {(chairs as Chair[]).map((c) => (
                  <option key={c.id} value={c.id}>{chairLabel(c)}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setBookEntryId(null)}>
              {t("cancel")}
            </Button>
            <Button
              type="button"
              disabled={!bookAt || bookMut.isPending}
              onClick={() => bookMut.mutate()}
            >
              {t("book_appointment")}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
