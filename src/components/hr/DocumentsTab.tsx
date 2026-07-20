import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  createEmployeeDocument, deleteEmployeeDocument, getEmployeeDocumentFile,
  listEmployeeDocuments, listEmployees,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, Select, Table, Textarea,
} from "@/components/ui-kit";
import { Download, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DOC_TYPES } from "./types";

function daysUntil(expiry?: string | null) {
  if (!expiry) return null;
  const end = new Date(String(expiry).slice(0, 10) + "T00:00:00");
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.floor((end.getTime() - now.getTime()) / 86400000);
}

export function DocumentsTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const listDocs = useServerFn(listEmployeeDocuments);
  const listEmp = useServerFn(listEmployees);
  const create = useServerFn(createEmployeeDocument);
  const remove = useServerFn(deleteEmployeeDocument);
  const getFile = useServerFn(getEmployeeDocumentFile);
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [empFilter, setEmpFilter] = useState<string>("all");

  const { data: docs } = useQuery({
    queryKey: ["employee-documents"],
    queryFn: () => listDocs({ data: {} }),
  });
  const { data: employees } = useQuery({ queryKey: ["employees"], queryFn: () => listEmp() });

  const filtered = ((docs ?? []) as any[]).filter((d) =>
    empFilter === "all" || String(d.employee_id) === empFilter,
  );

  const createMut = useMutation({
    mutationFn: (d: any) => create({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employee-documents"] });
      qc.invalidateQueries({ queryKey: ["hr-overview"] });
      setOpen(false);
      toast.success(t("document_saved"));
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: (id: number) => remove({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employee-documents"] });
      qc.invalidateQueries({ queryKey: ["hr-overview"] });
      toast.success(t("deleted"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const download = async (id: number) => {
    try {
      const file = await getFile({ data: { id } });
      const bin = atob(file.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: file.mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      toast.error(e.message ?? t("error"));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
        <Select className="w-56" value={empFilter} onChange={(e) => setEmpFilter(e.target.value)}>
          <option value="all">{t("all_employees")}</option>
          {((employees ?? []) as any[]).map((e) => (
            <option key={e.id} value={e.id}>{e.full_name}</option>
          ))}
        </Select>
        <Button onClick={() => setOpen(true)}><Plus size={16} />{t("hr_add_document")}</Button>
      </div>

      {filtered.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[
          t("full_name"), t("hr_doc_type"), t("title"), t("issue_date"), t("expiry_date"),
          t("file"), t("actions"),
        ]}>
          {filtered.map((d) => {
            const left = daysUntil(d.expiry_date);
            const tone = left == null ? "default" : left < 0 ? "danger" : left <= 30 ? "warning" : "success";
            return (
              <tr key={d.id}>
                <td className="px-4 py-2.5 font-medium">{d.employee_name}</td>
                <td className="px-4 py-2.5">{d.doc_type}</td>
                <td className="px-4 py-2.5">{d.title}</td>
                <td className="px-4 py-2.5">{d.issue_date ? String(d.issue_date).slice(0, 10) : "—"}</td>
                <td className="px-4 py-2.5">
                  {d.expiry_date ? (
                    <Badge tone={tone as any}>{String(d.expiry_date).slice(0, 10)}</Badge>
                  ) : "—"}
                </td>
                <td className="px-4 py-2.5 text-xs">
                  {d.has_file ? (d.filename ?? t("yes")) : "—"}
                </td>
                <td className="px-4 py-2.5 flex gap-1">
                  {!!d.has_file && (
                    <Button variant="ghost" onClick={() => download(d.id)}><Download size={14} /></Button>
                  )}
                  <Button variant="ghost" onClick={() => setDeleteId(d.id)}><Trash2 size={14} /></Button>
                </td>
              </tr>
            );
          })}
        </Table>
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

      <Modal open={open} onClose={() => setOpen(false)} title={t("hr_add_document")}>
        <DocumentForm
          employees={((employees ?? []) as any[]).filter((e) => e.status !== "terminated")}
          pending={createMut.isPending}
          onCancel={() => setOpen(false)}
          onSubmit={(d) => createMut.mutate(d)}
        />
      </Modal>
    </div>
  );
}

function DocumentForm({
  employees, pending, onCancel, onSubmit,
}: {
  employees: any[];
  pending: boolean;
  onCancel: () => void;
  onSubmit: (d: any) => void;
}) {
  const { t } = useI18n();
  const [fileMeta, setFileMeta] = useState<{ name: string; mime: string; base64: string } | null>(null);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        onSubmit({
          employee_id: Number(fd.get("employee_id")),
          doc_type: String(fd.get("doc_type")),
          title: String(fd.get("title")),
          issue_date: String(fd.get("issue_date") || "") || null,
          expiry_date: String(fd.get("expiry_date") || "") || null,
          notes: String(fd.get("notes") || "") || null,
          filename: fileMeta?.name ?? null,
          mime: fileMeta?.mime ?? null,
          file_base64: fileMeta?.base64 ?? null,
        });
      }}
    >
      <Field label={t("employees")}>
        <Select name="employee_id" required defaultValue="">
          <option value="" disabled>{t("select")}</option>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
        </Select>
      </Field>
      <Field label={t("hr_doc_type")}>
        <Select name="doc_type" required defaultValue={DOC_TYPES[0]}>
          {DOC_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
        </Select>
      </Field>
      <Field label={t("title")}>
        <Input name="title" required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("issue_date")}>
          <Input type="date" name="issue_date" />
        </Field>
        <Field label={t("expiry_date")}>
          <Input type="date" name="expiry_date" />
        </Field>
      </div>
      <Field label={t("notes")}>
        <Textarea name="notes" rows={2} />
      </Field>
      <Field label={t("file")}>
        <Input
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) { setFileMeta(null); return; }
            if (f.size > 4 * 1024 * 1024) {
              toast.error(t("file_too_large"));
              e.target.value = "";
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              setFileMeta({
                name: f.name,
                mime: f.type || "application/octet-stream",
                base64: String(reader.result),
              });
            };
            reader.readAsDataURL(f);
          }}
        />
        <p className="text-xs text-muted-foreground mt-1">{t("hr_file_hint")}</p>
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>{t("cancel")}</Button>
        <Button type="submit" disabled={pending}>{t("save")}</Button>
      </div>
    </form>
  );
}
