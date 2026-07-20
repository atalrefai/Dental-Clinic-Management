import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  createPatient, deletePatient, listInsuranceProviders, searchPatients, updatePatient,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { PatientForm, type Patient } from "@/components/PatientForm";
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, Input, PageHeader, Select, SidePanel, Table,
} from "@/components/ui-kit";
import { ChevronLeft, ChevronRight, Eye, Pencil, Plus, Search, Trash2, Users } from "lucide-react";

export const Route = createFileRoute("/_app/patients/")({ component: Page });

function fmtDate(v?: string | null) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
}

const linkBtn =
  "inline-flex items-center justify-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors hover:bg-accent text-foreground";

function Page() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const searchFn = useServerFn(searchPatients);
  const create = useServerFn(createPatient);
  const update = useServerFn(updatePatient);
  const remove = useServerFn(deletePatient);
  const listIns = useServerFn(listInsuranceProviders);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);

  useEffect(() => {
    const id = setTimeout(() => {
      setQ(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [searchInput]);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["patients-search", q, page, pageSize],
    queryFn: () => searchFn({ data: { q: q || null, page, page_size: pageSize } }),
    placeholderData: (prev) => prev,
  });

  const { data: insurers } = useQuery({
    queryKey: ["insurance-providers"],
    queryFn: () => listIns(),
  });

  const insuranceOptions = (insurers ?? []).map((p: { name: string }) => ({
    value: p.name,
    label: p.name,
  }));

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["patients-search"] });
    qc.invalidateQueries({ queryKey: ["patients"] });
  };

  const createMut = useMutation({
    mutationFn: (d: Record<string, unknown>) => create({ data: d as never }),
    onSuccess: () => { invalidate(); closePanel(); },
  });
  const updateMut = useMutation({
    mutationFn: (d: Record<string, unknown>) => update({ data: d as never }),
    onSuccess: () => { invalidate(); closePanel(); },
  });
  const delMut = useMutation({
    mutationFn: (id: number) => remove({ data: { id } }),
    onSuccess: () => invalidate(),
  });

  const closePanel = () => {
    setOpen(false);
    setEditing(null);
  };
  const openAdd = () => {
    setEditing(null);
    setOpen(true);
  };
  const openEdit = (p: Patient) => {
    setEditing(p);
    setOpen(true);
  };

  const rows = (data?.rows ?? []) as (Patient & {
    appt_count?: number;
    treatment_count?: number;
    last_visit?: string | null;
  })[];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("patients")}
        action={<Button onClick={openAdd}><Plus size={16} />{t("add_patient")}</Button>}
      />

      <Card className="!p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[14rem]">
            <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="ps-9"
              placeholder={t("search_patients")}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground whitespace-nowrap">{t("per_page")}</span>
            <Select
              value={String(pageSize)}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              className="w-24"
            >
              <option value="30">30</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </Select>
          </div>
        </div>
      </Card>

      {isError ? (
        <Card>
          <p className="text-destructive text-sm">{(error as Error)?.message ?? "Failed to load patients"}</p>
        </Card>
      ) : rows.length === 0 && !isFetching ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <>
          <Table head={[
            t("file_no"), t("full_name"), t("phone"), t("insurance_provider"),
            t("last_visit"), t("visits"), t("actions"),
          ]}>
            {rows.map((p) => (
              <tr key={p.id} className="hover:bg-muted/40">
                <td className="px-4 py-2.5 font-mono text-xs">{p.file_no}</td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <a
                      href={`/patients/${p.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary hover:underline"
                    >
                      {p.full_name}
                    </a>
                    {Number((p as { family_size?: number }).family_size ?? 0) > 1 && (
                      <Badge tone="info">
                        <span className="inline-flex items-center gap-1">
                          <Users size={10} /> {t("family")}
                        </span>
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    {p.full_name_ar && <span className="text-xs text-muted-foreground" dir="rtl">{p.full_name_ar}</span>}
                    {p.gender && <Badge>{t(p.gender as "male" | "female" | "other")}</Badge>}
                    {p.nationality && <span className="text-xs text-muted-foreground">{p.nationality}</span>}
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <div>{p.phone ?? "—"}</div>
                  {p.emirates_id && <div className="text-xs text-muted-foreground">{p.emirates_id}</div>}
                </td>
                <td className="px-4 py-2.5">
                  <div>{p.insurance_provider ?? "—"}</div>
                  {p.insurance_no && <div className="text-xs text-muted-foreground">{p.insurance_no}</div>}
                </td>
                <td className="px-4 py-2.5 text-sm">{fmtDate(p.last_visit)}</td>
                <td className="px-4 py-2.5">
                  <div className="flex gap-1.5 text-xs">
                    <Badge tone="info">{p.appt_count ?? 0} {t("appt_short")}</Badge>
                    <Badge>{p.treatment_count ?? 0} {t("tx_short")}</Badge>
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-1">
                    <a
                      href={`/patients/${p.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkBtn}
                      title={t("view_profile")}
                    >
                      <Eye size={14} />
                      <span className="sr-only md:not-sr-only md:inline">{t("view_profile")}</span>
                    </a>
                    <Button variant="ghost" title={t("edit")} onClick={() => openEdit(p)}>
                      <Pencil size={14} />
                    </Button>
                    <Button variant="ghost" onClick={() => setDeleteId(p.id)}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {t("showing")} {from}–{to} {t("of")} {total}
              {isFetching ? "…" : ""}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={16} />{t("prev")}
              </Button>
              <span className="tabular-nums px-2">
                {page} / {totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={page >= totalPages || isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                {t("next")}<ChevronRight size={16} />
              </Button>
            </div>
          </div>
        </>
      )}

      <SidePanel
        open={open}
        onClose={closePanel}
        title={editing ? t("edit_patient") : t("add_patient")}
        widthClass="max-w-lg"
      >
        <PatientForm
          patient={editing}
          insuranceOptions={insuranceOptions}
          pending={createMut.isPending || updateMut.isPending}
          onCancel={closePanel}
          onSubmit={(obj) => {
            const payload = {
              ...obj,
              gender: obj.gender || "other",
              marital_status: obj.marital_status || "other",
            };
            if (editing) {
              updateMut.mutate({ ...payload, id: editing.id });
            } else {
              createMut.mutate(payload);
            }
          }}
        />
      </SidePanel>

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
