import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { createInvoiceFromTreatments, listUnbilledCompletedTreatments } from "@/lib/dcms.functions";
import { Button, Field, Modal, Select } from "@/components/ui-kit";
import { Receipt } from "lucide-react";
import { toast } from "sonner";

type Patient = { id: number; full_name: string };
type TxRow = {
  id: number;
  procedure_name: string;
  tooth_no: string | null;
  price: number;
  performed_on: string | null;
  dentist_name: string | null;
};

export function BillFromTreatmentsModal({
  open,
  onClose,
  t,
  patients,
  defaultPatientId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  t: (k: string) => string;
  patients: Patient[];
  defaultPatientId?: number | null;
  onCreated?: (invoice: { id: number; invoice_no: string }) => void;
}) {
  const qc = useQueryClient();
  const listUnbilled = useServerFn(listUnbilledCompletedTreatments);
  const createInv = useServerFn(createInvoiceFromTreatments);
  const [patientId, setPatientId] = useState("");
  const [selected, setSelected] = useState<number[]>([]);

  useEffect(() => {
    if (open) {
      setPatientId(defaultPatientId ? String(defaultPatientId) : "");
      setSelected([]);
    }
  }, [open, defaultPatientId]);

  const pid = patientId ? Number(patientId) : null;
  const { data: unbilled = [], isLoading } = useQuery({
    queryKey: ["tx-unbilled", pid],
    queryFn: () => listUnbilled({ data: { patient_id: pid! } }),
    enabled: open && !!pid,
  });

  const billMut = useMutation({
    mutationFn: () => createInv({ data: { patient_id: pid!, treatment_ids: selected, vat_rate: 5 } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["tx-unbilled", pid] });
      toast.success(`${t("invoice_created")}: ${r.invoice_no}`);
      onCreated?.(r);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const total = (unbilled as TxRow[])
    .filter((tx) => selected.includes(tx.id))
    .reduce((s, tx) => s + Number(tx.price || 0), 0);

  const toggle = (id: number) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <Modal open={open} onClose={onClose} title={t("bill_from_treatments")} wide>
      <div className="space-y-4">
        <Field label={t("patient")}>
          <Select value={patientId} onChange={(e) => { setPatientId(e.target.value); setSelected([]); }}>
            <option value="">—</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.full_name}</option>
            ))}
          </Select>
        </Field>

        {!pid ? (
          <p className="text-sm text-muted-foreground">{t("select_patient")}</p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : (unbilled as TxRow[]).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("no_unbilled_treatments")}</p>
        ) : (
          <div className="max-h-64 overflow-auto space-y-1 border rounded-lg p-2">
            {(unbilled as TxRow[]).map((tx) => (
              <label key={tx.id} className="flex items-center gap-2 text-sm py-1.5 px-1 rounded hover:bg-accent/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.includes(tx.id)}
                  onChange={() => toggle(tx.id)}
                />
                <span className="flex-1 truncate">{tx.procedure_name}</span>
                {tx.tooth_no && <span className="text-xs font-mono text-muted-foreground">#{tx.tooth_no}</span>}
                <span className="text-xs tabular-nums">{Number(tx.price).toFixed(2)}</span>
              </label>
            ))}
          </div>
        )}

        {selected.length > 0 && (
          <div className="flex justify-between text-sm font-medium border-t pt-3">
            <span>{selected.length} {t("selected")}</span>
            <span>AED {total.toFixed(2)} + VAT</span>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>{t("cancel")}</Button>
          <Button
            type="button"
            disabled={!selected.length || billMut.isPending}
            onClick={() => billMut.mutate()}
          >
            <Receipt size={14} />
            {t("create_invoice")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
