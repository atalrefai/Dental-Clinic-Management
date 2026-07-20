import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  assignTreatmentsToPlan,
  createTreatmentPlan,
  listTreatmentPlans,
  updateTreatmentPlan,
} from "@/lib/dcms.functions";
import { Badge, Button, Card, Field, Input, Textarea } from "@/components/ui-kit";
import { CheckCircle2, ClipboardList, Plus } from "lucide-react";
import { toast } from "sonner";

type Plan = {
  id: number;
  name: string;
  description: string | null;
  status: string;
  dentist_name: string | null;
  treatment_count: number;
  computed_total: number;
  total_estimated: number | null;
  approved_at: string | null;
  created_at: string;
};

type TreatmentRow = {
  id: number;
  procedure_name: string;
  plan_id: number | null;
  price: number;
  status: string;
};

const PLAN_STATUS_KEY: Record<string, string> = {
  draft: "plan_draft",
  active: "plan_active",
  approved: "plan_approved_status",
  completed: "plan_completed",
  cancelled: "plan_cancelled",
};

const PLAN_TONE: Record<string, "default" | "info" | "success" | "warning" | "danger"> = {
  draft: "default",
  active: "info",
  approved: "success",
  completed: "success",
  cancelled: "danger",
};

export function TreatmentPlansPanel({
  t,
  patientId,
  dentistId,
  treatments,
  activePlanId,
  onSelectPlan,
}: {
  t: (k: string) => string;
  patientId: number;
  dentistId: number | null;
  treatments: TreatmentRow[];
  activePlanId: number | null;
  onSelectPlan: (id: number | null) => void;
}) {
  const qc = useQueryClient();
  const listPlans = useServerFn(listTreatmentPlans);
  const createPlan = useServerFn(createTreatmentPlan);
  const updatePlan = useServerFn(updateTreatmentPlan);
  const assignPlan = useServerFn(assignTreatmentsToPlan);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedTx, setSelectedTx] = useState<number[]>([]);

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ["treatment-plans", patientId],
    queryFn: () => listPlans({ data: { patient_id: patientId } }),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["treatment-plans", patientId] });
    qc.invalidateQueries({ queryKey: ["treatments", patientId] });
  };

  const createMut = useMutation({
    mutationFn: () => createPlan({
      data: {
        patient_id: patientId,
        dentist_id: dentistId,
        name: name.trim(),
        description: description.trim() || null,
        status: "draft",
      },
    }),
    onSuccess: (res) => {
      invalidate();
      setShowCreate(false);
      setName("");
      setDescription("");
      if (res?.id) onSelectPlan(res.id);
      toast.success(t("plan_created"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const approveMut = useMutation({
    mutationFn: (id: number) => updatePlan({ data: { id, status: "approved" } }),
    onSuccess: () => {
      invalidate();
      toast.success(t("plan_approved"));
    },
  });

  const assignMut = useMutation({
    mutationFn: (planId: number) => assignPlan({
      data: { plan_id: planId, treatment_ids: selectedTx, patient_id: patientId },
    }),
    onSuccess: () => {
      invalidate();
      setSelectedTx([]);
      toast.success(t("plan_items_assigned"));
    },
  });

  const unassigned = treatments.filter((tx) => !tx.plan_id);

  return (
    <Card className="!p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <ClipboardList size={16} />
          {t("treatment_plans")}
        </div>
        <Button type="button" variant="secondary" className="!h-8 !text-xs" onClick={() => setShowCreate((v) => !v)}>
          <Plus size={14} />
          {t("new_plan")}
        </Button>
      </div>

      {showCreate && (
        <div className="rounded-lg border p-3 space-y-3 bg-muted/20">
          <Field label={t("plan_name")}>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("plan_name_placeholder")} />
          </Field>
          <Field label={t("description")}>
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <Button type="button" disabled={!name.trim() || createMut.isPending} onClick={() => createMut.mutate()}>
            {t("create_plan")}
          </Button>
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      ) : (plans as Plan[]).length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("no_plans_yet")}</p>
      ) : (
        <div className="space-y-2">
          {(plans as Plan[]).map((plan) => {
            const total = Number(plan.total_estimated ?? plan.computed_total ?? 0);
            const active = activePlanId === plan.id;
            return (
              <div
                key={plan.id}
                className={`rounded-lg border p-3 flex flex-wrap items-start justify-between gap-2 ${active ? "border-primary bg-primary/5" : ""}`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="font-medium text-start hover:underline"
                      onClick={() => onSelectPlan(active ? null : plan.id)}
                    >
                      {plan.name}
                    </button>
                    <span><Badge tone={PLAN_TONE[plan.status] ?? "default"}>{t(PLAN_STATUS_KEY[plan.status] ?? plan.status)}</Badge></span>
                  </div>
                  {plan.description && <p className="text-xs text-muted-foreground">{plan.description}</p>}
                  <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3">
                    <span>{plan.treatment_count} {t("plan_items")}</span>
                    <span>{total.toFixed(2)} AED</span>
                    {plan.dentist_name && <span>{plan.dentist_name}</span>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {plan.status !== "approved" && plan.status !== "completed" && (
                    <Button
                      type="button"
                      variant="secondary"
                      className="!h-8 !text-xs"
                      disabled={approveMut.isPending}
                      onClick={() => approveMut.mutate(plan.id)}
                    >
                      <CheckCircle2 size={14} />
                      {t("approve_plan")}
                    </Button>
                  )}
                  {selectedTx.length > 0 && (
                    <Button
                      type="button"
                      className="!h-8 !text-xs"
                      disabled={assignMut.isPending}
                      onClick={() => assignMut.mutate(plan.id)}
                    >
                      {t("assign_to_plan")} ({selectedTx.length})
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {unassigned.length > 0 && (plans as Plan[]).length > 0 && (
        <div className="pt-2 border-t space-y-2">
          <div className="text-xs font-medium text-muted-foreground">{t("unassigned_treatments")}</div>
          <div className="flex flex-wrap gap-2">
            {unassigned.map((tx) => {
              const on = selectedTx.includes(tx.id);
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() =>
                    setSelectedTx((prev) =>
                      prev.includes(tx.id) ? prev.filter((x) => x !== tx.id) : [...prev, tx.id],
                    )
                  }
                  className={`text-xs rounded-full px-2.5 py-1 border ${on ? "bg-primary text-primary-foreground border-primary" : "hover:bg-accent"}`}
                >
                  {tx.procedure_name}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
