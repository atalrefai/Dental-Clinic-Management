import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  createClinicalMaterial, createDiagnosis, createDiagnosisProcedure, createInsuranceProvider, createJobRole, createSpecialty,
  deleteClinicalMaterial, deleteDiagnosis, deleteDiagnosisProcedure, deleteInsuranceProvider, deleteJobRole, deleteSpecialty,
  exportDatabaseBackupFn, getDohClinicSettings, getSchemaSqlExport, getSchemaStatus, getBrandingSettings, importDatabaseBackupFn, listAllClinicalMaterials, listAllDiagnoses, listAllInsuranceProviders, listAllJobRoles, listAllSpecialties,
  getClinicProfileSettings,
  listDiagnosisProcedures, rollbackAllTables, runFullMigration, seedDemoData,
  testConnection, updateBrandingSettings, updateClinicalMaterial, updateClinicProfileSettings, updateDiagnosis, updateDiagnosisProcedure, updateDohClinicSettings, updateInsuranceProvider, updateJobRole, updateSpecialty,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, PageHeader, SidePanel, Table, Textarea, Select } from "@/components/ui-kit";
import { SidebarBrandHeader } from "@/components/SidebarBrandHeader";
import { setBrandingFavicon } from "@/lib/branding-favicon-dom";
import {
  Database, CheckCircle2, XCircle, Play, Sprout, Undo2, Plus, Trash2,
  Shield, Briefcase, Stethoscope, Pencil, GraduationCap, Eye, FlaskConical, FileCode2,
  Palette, LayoutDashboard, Users, Upload, ImageIcon, Download, HardDriveUpload,
} from "lucide-react";

export const Route = createFileRoute("/_app/setup")({ component: Page });

type Tab = "database" | "profile" | "insurance" | "shafafiya" | "branding" | "roles" | "specialty" | "materials" | "diagnosis";

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
        active
          ? "border-primary text-primary"
          : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function DatabaseTab() {
  const { t } = useI18n();
  const test = useServerFn(testConnection);
  const migrate = useServerFn(runFullMigration);
  const seed = useServerFn(seedDemoData);
  const rollback = useServerFn(rollbackAllTables);
  const status = useServerFn(getSchemaStatus);

  const [rollbackText, setRollbackText] = useState("");
  const [confirmRollback, setConfirmRollback] = useState(false);
  const conn = useQuery({ queryKey: ["conn"], queryFn: () => test(), refetchOnWindowFocus: false });
  const schema = useQuery({ queryKey: ["schema-status"], queryFn: () => status(), enabled: !!conn.data?.ok });

  const migrateMut = useMutation({
    mutationFn: () => migrate(), onSuccess: () => schema.refetch(),
  });
  const seedMut = useMutation({
    mutationFn: () => seed(), onSuccess: () => schema.refetch(),
  });
  const rollbackMut = useMutation({
    mutationFn: () => rollback({ data: { confirm: "DROP ALL DATA" as const } }),
    onSuccess: () => { setRollbackText(""); schema.refetch(); },
  });

  const canRollback = rollbackText === "DROP ALL DATA";
  const initialized = schema.data?.initialized;

  return (
    <div className="space-y-4 max-w-3xl">
      <Card>
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center"><Database /></div>
          <div className="flex-1">
            <h3 className="font-semibold">{t("setup_title")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("setup_desc")}</p>

            <div className="mt-4 flex items-center gap-2 text-sm">
              {conn.isLoading ? (
                <span className="text-muted-foreground">Checking connection…</span>
              ) : conn.data?.ok ? (
                <><CheckCircle2 size={16} className="text-success" /><span className="text-success">{t("connection_ok")}</span></>
              ) : (
                <><XCircle size={16} className="text-destructive" /><span className="text-destructive">{conn.data?.error ?? "Not connected"}</span></>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button onClick={() => migrateMut.mutate()} disabled={migrateMut.isPending || !conn.data?.ok}>
                <Play size={14} />Run migration
              </Button>
              <Button variant="secondary" onClick={() => seedMut.mutate()} disabled={seedMut.isPending || !initialized}>
                <Sprout size={14} />Seed demo data
              </Button>
              {migrateMut.isSuccess && (
                <span className="text-success text-sm inline-flex items-center gap-1">
                  <CheckCircle2 size={16} />Migrated {(migrateMut.data as any).tables} tables
                  {(migrateMut.data as any).seeded && " · Default admin user created"}
                </span>
              )}
              {seedMut.isSuccess && (
                <span className="text-sm text-muted-foreground">
                  {(seedMut.data as any).skipped ? "Skipped (data exists)" : "Demo data inserted"}
                </span>
              )}
              {migrateMut.error && <span className="text-destructive text-sm">{(migrateMut.error as Error).message}</span>}
              {seedMut.error && <span className="text-destructive text-sm">{(seedMut.error as Error).message}</span>}
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <h3 className="font-semibold mb-3">Schema status</h3>
        {!schema.data ? (
          <div className="text-sm text-muted-foreground">Not available yet.</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            {schema.data.tables.map((tbl) => (
              <div key={tbl.name} className="flex items-center gap-2 rounded border p-2">
                {tbl.present
                  ? <CheckCircle2 size={14} className="text-success shrink-0" />
                  : <XCircle size={14} className="text-muted-foreground shrink-0" />}
                <span className="font-mono">{tbl.name}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h3 className="font-semibold text-destructive flex items-center gap-2">
          <Undo2 size={16} /> Danger zone – rollback
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          Drops every DCMS table. Data is unrecoverable. Type <code className="font-mono">DROP ALL DATA</code> to enable the rollback button.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            className="border rounded-md px-3 py-2 text-sm font-mono flex-1 min-w-[16rem]"
            placeholder="DROP ALL DATA"
            value={rollbackText}
            onChange={(e) => setRollbackText(e.target.value)}
          />
          <Button
            variant="danger"
            disabled={!canRollback || rollbackMut.isPending}
            onClick={() => setConfirmRollback(true)}
          >
            <Undo2 size={14} /> Rollback all
          </Button>
          {rollbackMut.isSuccess && <span className="text-sm text-success">Dropped {(rollbackMut.data as any).dropped} tables.</span>}
          {rollbackMut.error && <span className="text-sm text-destructive">{(rollbackMut.error as Error).message}</span>}
        </div>
      </Card>

      <ConfirmDialog
        open={confirmRollback}
        onClose={() => setConfirmRollback(false)}
        title="This will DROP every DCMS table. Continue?"
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        confirming={rollbackMut.isPending}
        onConfirm={() => {
          setConfirmRollback(false);
          rollbackMut.mutate();
        }}
      />

      <BackupRestoreSection initialized={!!initialized} />

      <Card>
        <h3 className="font-semibold mb-2">Modules included</h3>
        <ul className="text-sm text-muted-foreground grid grid-cols-2 gap-y-1 list-disc ps-5">
          <li>Patients (EMR)</li>
          <li>Appointments (conflict detection)</li>
          <li>Treatments &amp; tooth chart</li>
          <li>Invoices, VAT 5% &amp; bulk actions</li>
          <li>Insurance claims, PDF pack &amp; DOH XML export</li>
          <li>Insurance providers lookup</li>
          <li>Job roles, specialties &amp; diagnoses lookup</li>
          <li>Inventory / Suppliers</li>
          <li>Employees / Payroll</li>
          <li>Users, roles &amp; audit log</li>
        </ul>
      </Card>
    </div>
  );
}

function BackupRestoreSection({ initialized }: { initialized: boolean }) {
  const { t } = useI18n();
  const exportBackup = useServerFn(exportDatabaseBackupFn);
  const importBackup = useServerFn(importDatabaseBackupFn);
  const exportSql = useServerFn(getSchemaSqlExport);
  const qc = useQueryClient();

  const [restoreText, setRestoreText] = useState("");
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<Record<string, Record<string, unknown>[]> | null>(null);

  const exportMut = useMutation({
    mutationFn: () => exportBackup(),
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dcms-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    },
  });

  const sqlMut = useMutation({
    mutationFn: () => exportSql(),
    onSuccess: (data) => {
      const blob = new Blob([data.sql], { type: "text/sql" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mysql-schema.sql";
      a.click();
      URL.revokeObjectURL(url);
    },
  });

  const restoreMut = useMutation({
    mutationFn: (backup: Record<string, Record<string, unknown>[]>) =>
      importBackup({ data: { confirm: "RESTORE BACKUP" as const, backup } }),
    onSuccess: () => {
      setRestoreText("");
      setPendingBackup(null);
      qc.invalidateQueries();
    },
  });

  const canRestore = restoreText === "RESTORE BACKUP" && !!pendingBackup;

  return (
    <Card>
      <div className="flex items-start gap-3">
        <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
          <HardDriveUpload size={20} />
        </div>
        <div className="flex-1 space-y-4">
          <div>
            <h3 className="font-semibold">{t("backup_title")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("backup_desc")}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={!initialized || exportMut.isPending}
              onClick={() => exportMut.mutate()}
            >
              <Download size={14} /> {t("backup_export")}
            </Button>
            <Button
              variant="secondary"
              disabled={sqlMut.isPending}
              onClick={() => sqlMut.mutate()}
            >
              <FileCode2 size={14} /> Schema SQL
            </Button>
          </div>
          {exportMut.isSuccess && (
            <span className="text-success text-sm inline-flex items-center gap-1">
              <CheckCircle2 size={16} /> {t("backup_export_success")}
            </span>
          )}

          <div className="border-t pt-4 space-y-2">
            <p className="text-sm text-muted-foreground">{t("backup_restore_confirm")}</p>
            <input
              type="file"
              accept="application/json,.json"
              className="text-sm"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  try {
                    const parsed = JSON.parse(String(reader.result));
                    setPendingBackup(parsed.tables ?? parsed);
                  } catch {
                    setPendingBackup(null);
                  }
                };
                reader.readAsText(file);
              }}
            />
            <input
              className="border rounded-md px-3 py-2 text-sm font-mono w-full max-w-md"
              placeholder={t("backup_restore_placeholder")}
              value={restoreText}
              onChange={(e) => setRestoreText(e.target.value)}
            />
            <Button
              variant="danger"
              disabled={!canRestore || restoreMut.isPending}
              onClick={() => setConfirmRestore(true)}
            >
              <Upload size={14} /> {t("backup_import")}
            </Button>
            {restoreMut.isSuccess && (
              <span className="text-success text-sm block">
                {t("backup_restore_success")
                  .replace("{rows}", String(restoreMut.data.restored))
                  .replace("{tables}", String(restoreMut.data.tables))}
              </span>
            )}
            {restoreMut.error && (
              <span className="text-destructive text-sm">{(restoreMut.error as Error).message}</span>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmRestore}
        onClose={() => setConfirmRestore(false)}
        title="Restore backup?"
        confirmLabel="Restore"
        cancelLabel={t("cancel")}
        confirming={restoreMut.isPending}
        onConfirm={() => {
          setConfirmRestore(false);
          if (pendingBackup) restoreMut.mutate(pendingBackup);
        }}
      />
    </Card>
  );
}

function InsuranceTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const listFn = useServerFn(listAllInsuranceProviders);
  const createFn = useServerFn(createInsuranceProvider);
  const updateFn = useServerFn(updateInsuranceProvider);
  const deleteFn = useServerFn(deleteInsuranceProvider);
  const [name, setName] = useState("");
  const [payerId, setPayerId] = useState("");
  const [receiverId, setReceiverId] = useState("");
  const [editing, setEditing] = useState<{
    id: number; name: string; doh_payer_id: string | null; receiver_id: string | null; active: number;
  } | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["insurance-providers-all"],
    queryFn: () => listFn(),
  });

  const createMut = useMutation({
    mutationFn: () => createFn({
      data: { name: name.trim(), doh_payer_id: payerId.trim() || null, receiver_id: receiverId.trim() || null, active: true },
    }),
    onSuccess: () => {
      setName(""); setPayerId(""); setReceiverId("");
      qc.invalidateQueries({ queryKey: ["insurance-providers-all"] });
      qc.invalidateQueries({ queryKey: ["insurance-providers"] });
    },
  });
  const toggleMut = useMutation({
    mutationFn: (row: { id: number; name: string; doh_payer_id?: string | null; receiver_id?: string | null; active: number }) =>
      updateFn({ data: {
        id: row.id, name: row.name,
        doh_payer_id: row.doh_payer_id ?? null, receiver_id: row.receiver_id ?? null,
        active: !row.active,
      } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["insurance-providers-all"] });
      qc.invalidateQueries({ queryKey: ["insurance-providers"] });
    },
  });
  const saveEditMut = useMutation({
    mutationFn: (row: { id: number; name: string; doh_payer_id: string | null; receiver_id: string | null; active: number }) =>
      updateFn({ data: { ...row, active: !!row.active } }),
    onSuccess: () => {
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["insurance-providers-all"] });
      qc.invalidateQueries({ queryKey: ["insurance-providers"] });
    },
  });
  const delMut = useMutation({
    mutationFn: (id: number) => deleteFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["insurance-providers-all"] });
      qc.invalidateQueries({ queryKey: ["insurance-providers"] });
    },
  });

  const rows = data ?? [];

  return (
    <div className="space-y-4 max-w-3xl">
      <Card>
        <div className="flex items-start gap-3 mb-4">
          <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center"><Shield /></div>
          <div>
            <h3 className="font-semibold">{t("insurance_providers")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("insurance_providers_desc")}</p>
          </div>
        </div>

        <form
          className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            createMut.mutate();
          }}
        >
          <Field label={t("provider_name")}>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("provider_name_placeholder")}
              required
            />
          </Field>
          <Field label={t("doh_payer_id")}>
            <Input value={payerId} onChange={(e) => setPayerId(e.target.value)} placeholder="E001" />
          </Field>
          <Field label={t("doh_receiver_id")}>
            <Input value={receiverId} onChange={(e) => setReceiverId(e.target.value)} placeholder="D001" />
          </Field>
          <div className="sm:col-span-3 flex justify-end">
            <Button type="submit" disabled={createMut.isPending || !name.trim()}>
              <Plus size={14} />{t("add_provider")}
            </Button>
          </div>
        </form>
        {createMut.error && (
          <p className="text-destructive text-sm mt-2">{(createMut.error as Error).message}</p>
        )}
      </Card>

      {isLoading ? (
        <Card><EmptyState label="…" /></Card>
      ) : error ? (
        <Card><p className="text-destructive text-sm">{(error as Error).message}</p></Card>
      ) : rows.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[t("name"), t("doh_payer_id"), t("doh_receiver_id"), t("status"), t("actions")]}>
          {rows.map((row: any) => (
            <tr key={row.id}>
              <td className="px-4 py-2.5 font-medium">{row.name}</td>
              <td className="px-4 py-2.5 font-mono text-xs">{row.doh_payer_id ?? "—"}</td>
              <td className="px-4 py-2.5 font-mono text-xs">{row.receiver_id ?? "—"}</td>
              <td className="px-4 py-2.5">
                <button type="button" onClick={() => toggleMut.mutate(row)}>
                  <Badge tone={row.active ? "success" : "default"}>
                    {row.active ? t("active") : t("inactive")}
                  </Badge>
                </button>
              </td>
              <td className="px-4 py-2.5 flex gap-1">
                <Button variant="ghost" onClick={() => setEditing(row)}>
                  <Pencil size={14} />
                </Button>
                <Button variant="ghost" onClick={() => setDeleteId(row.id)}>
                  <Trash2 size={14} />
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      )}

      {editing && (
        <SidePanel open onClose={() => setEditing(null)} title={t("edit")}>
          <form
            className="space-y-3 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveEditMut.mutate({
                id: editing.id,
                name: editing.name.trim(),
                doh_payer_id: editing.doh_payer_id?.trim() || null,
                receiver_id: editing.receiver_id?.trim() || null,
                active: editing.active,
              });
            }}
          >
            <Field label={t("provider_name")}>
              <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
            </Field>
            <Field label={t("doh_payer_id")}>
              <Input value={editing.doh_payer_id ?? ""} onChange={(e) => setEditing({ ...editing, doh_payer_id: e.target.value })} />
            </Field>
            <Field label={t("doh_receiver_id")}>
              <Input value={editing.receiver_id ?? ""} onChange={(e) => setEditing({ ...editing, receiver_id: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>{t("cancel")}</Button>
              <Button type="submit" disabled={saveEditMut.isPending}>{t("save")}</Button>
            </div>
          </form>
        </SidePanel>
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

function RolesTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const listFn = useServerFn(listAllJobRoles);
  const createFn = useServerFn(createJobRole);
  const updateFn = useServerFn(updateJobRole);
  const deleteFn = useServerFn(deleteJobRole);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string; active: number } | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["job-roles-all"],
    queryFn: () => listFn(),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["job-roles-all"] });
    qc.invalidateQueries({ queryKey: ["job-roles"] });
  };

  const createMut = useMutation({
    mutationFn: (n: string) => createFn({ data: { name: n, active: true } }),
    onSuccess: () => { setName(""); invalidate(); },
  });
  const updateMut = useMutation({
    mutationFn: (row: { id: number; name: string; active: boolean }) =>
      updateFn({ data: row }),
    onSuccess: () => { setEditing(null); invalidate(); },
  });
  const toggleMut = useMutation({
    mutationFn: (row: { id: number; name: string; active: number }) =>
      updateFn({ data: { id: row.id, name: row.name, active: !row.active } }),
    onSuccess: invalidate,
  });
  const delMut = useMutation({
    mutationFn: (id: number) => deleteFn({ data: { id } }),
    onSuccess: invalidate,
  });

  const rows = data ?? [];

  return (
    <div className="space-y-4 max-w-3xl">
      <Card>
        <div className="flex items-start gap-3 mb-4">
          <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center"><Briefcase /></div>
          <div>
            <h3 className="font-semibold">{t("job_roles")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("job_roles_desc")}</p>
          </div>
        </div>

        {editing ? (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = editing.name.trim();
              if (!n) return;
              updateMut.mutate({ id: editing.id, name: n, active: !!editing.active });
            }}
          >
            <div className="flex-1 min-w-[14rem]">
              <Field label={t("role_name")}>
                <Input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  required
                />
              </Field>
            </div>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={updateMut.isPending || !editing.name.trim()}>
                {t("save")}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                {t("cancel")}
              </Button>
            </div>
          </form>
        ) : (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = name.trim();
              if (!n) return;
              createMut.mutate(n);
            }}
          >
            <div className="flex-1 min-w-[14rem]">
              <Field label={t("role_name")}>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("role_name_placeholder")}
                  required
                />
              </Field>
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={createMut.isPending || !name.trim()}>
                <Plus size={14} />{t("add_role")}
              </Button>
            </div>
          </form>
        )}
        {(createMut.error || updateMut.error) && (
          <p className="text-destructive text-sm mt-2">
            {((createMut.error || updateMut.error) as Error).message}
          </p>
        )}
      </Card>

      {isLoading ? (
        <Card><EmptyState label="…" /></Card>
      ) : error ? (
        <Card><p className="text-destructive text-sm">{(error as Error).message}</p></Card>
      ) : rows.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[t("name"), t("status"), t("actions")]}>
          {rows.map((row: any) => (
            <tr key={row.id}>
              <td className="px-4 py-2.5 font-medium">{row.name}</td>
              <td className="px-4 py-2.5">
                <button type="button" onClick={() => toggleMut.mutate(row)}>
                  <Badge tone={row.active ? "success" : "default"}>
                    {row.active ? t("active") : t("inactive")}
                  </Badge>
                </button>
              </td>
              <td className="px-4 py-2.5 flex gap-1">
                <Button variant="ghost" onClick={() => setEditing(row)}>
                  <Pencil size={14} />
                </Button>
                <Button variant="ghost" onClick={() => setDeleteId(row.id)}>
                  <Trash2 size={14} />
                </Button>
              </td>
            </tr>
          ))}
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
    </div>
  );
}

function SpecialtyTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const listFn = useServerFn(listAllSpecialties);
  const createFn = useServerFn(createSpecialty);
  const updateFn = useServerFn(updateSpecialty);
  const deleteFn = useServerFn(deleteSpecialty);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string; active: number } | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["specialties-all"],
    queryFn: () => listFn(),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["specialties-all"] });
    qc.invalidateQueries({ queryKey: ["specialties"] });
  };

  const createMut = useMutation({
    mutationFn: (n: string) => createFn({ data: { name: n, active: true } }),
    onSuccess: () => { setName(""); invalidate(); },
  });
  const updateMut = useMutation({
    mutationFn: (row: { id: number; name: string; active: boolean }) =>
      updateFn({ data: row }),
    onSuccess: () => { setEditing(null); invalidate(); },
  });
  const toggleMut = useMutation({
    mutationFn: (row: { id: number; name: string; active: number }) =>
      updateFn({ data: { id: row.id, name: row.name, active: !row.active } }),
    onSuccess: invalidate,
  });
  const delMut = useMutation({
    mutationFn: (id: number) => deleteFn({ data: { id } }),
    onSuccess: invalidate,
  });

  const rows = data ?? [];

  return (
    <div className="space-y-4 max-w-3xl">
      <Card>
        <div className="flex items-start gap-3 mb-4">
          <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center"><GraduationCap /></div>
          <div>
            <h3 className="font-semibold">{t("specialties")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("specialties_desc")}</p>
          </div>
        </div>

        {editing ? (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = editing.name.trim();
              if (!n) return;
              updateMut.mutate({ id: editing.id, name: n, active: !!editing.active });
            }}
          >
            <div className="flex-1 min-w-[14rem]">
              <Field label={t("specialty_name")}>
                <Input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  required
                />
              </Field>
            </div>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={updateMut.isPending || !editing.name.trim()}>
                {t("save")}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                {t("cancel")}
              </Button>
            </div>
          </form>
        ) : (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = name.trim();
              if (!n) return;
              createMut.mutate(n);
            }}
          >
            <div className="flex-1 min-w-[14rem]">
              <Field label={t("specialty_name")}>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("specialty_name_placeholder")}
                  required
                />
              </Field>
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={createMut.isPending || !name.trim()}>
                <Plus size={14} />{t("add_specialty")}
              </Button>
            </div>
          </form>
        )}
        {(createMut.error || updateMut.error) && (
          <p className="text-destructive text-sm mt-2">
            {((createMut.error || updateMut.error) as Error).message}
          </p>
        )}
      </Card>

      {isLoading ? (
        <Card><EmptyState label="…" /></Card>
      ) : error ? (
        <Card><p className="text-destructive text-sm">{(error as Error).message}</p></Card>
      ) : rows.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[t("name"), t("status"), t("actions")]}>
          {rows.map((row: any) => (
            <tr key={row.id}>
              <td className="px-4 py-2.5 font-medium">{row.name}</td>
              <td className="px-4 py-2.5">
                <button type="button" onClick={() => toggleMut.mutate(row)}>
                  <Badge tone={row.active ? "success" : "default"}>
                    {row.active ? t("active") : t("inactive")}
                  </Badge>
                </button>
              </td>
              <td className="px-4 py-2.5 flex gap-1">
                <Button variant="ghost" onClick={() => setEditing(row)}>
                  <Pencil size={14} />
                </Button>
                <Button variant="ghost" onClick={() => setDeleteId(row.id)}>
                  <Trash2 size={14} />
                </Button>
              </td>
            </tr>
          ))}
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
    </div>
  );
}

function MaterialsTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const listFn = useServerFn(listAllClinicalMaterials);
  const createFn = useServerFn(createClinicalMaterial);
  const updateFn = useServerFn(updateClinicalMaterial);
  const deleteFn = useServerFn(deleteClinicalMaterial);
  const empty = { name: "", name_ar: "" };
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<{
    id: number; name: string; name_ar: string | null; active: number;
  } | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["clinical-materials-all"],
    queryFn: () => listFn(),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["clinical-materials-all"] });
    qc.invalidateQueries({ queryKey: ["clinical-materials"] });
  };

  const createMut = useMutation({
    mutationFn: (d: { name: string; name_ar: string }) =>
      createFn({ data: { name: d.name, name_ar: d.name_ar || null, active: true } }),
    onSuccess: () => { setForm(empty); invalidate(); },
  });
  const updateMut = useMutation({
    mutationFn: (row: { id: number; name: string; name_ar: string | null; active: boolean }) =>
      updateFn({ data: row }),
    onSuccess: () => { setEditing(null); invalidate(); },
  });
  const toggleMut = useMutation({
    mutationFn: (row: { id: number; name: string; name_ar: string | null; active: number }) =>
      updateFn({
        data: {
          id: row.id,
          name: row.name,
          name_ar: row.name_ar,
          active: !row.active,
        },
      }),
    onSuccess: invalidate,
  });
  const delMut = useMutation({
    mutationFn: (id: number) => deleteFn({ data: { id } }),
    onSuccess: invalidate,
  });

  const rows = data ?? [];

  return (
    <div className="space-y-4 max-w-3xl">
      <Card>
        <div className="flex items-start gap-3 mb-4">
          <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center"><FlaskConical /></div>
          <div>
            <h3 className="font-semibold">{t("clinical_materials")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("clinical_materials_desc")}</p>
          </div>
        </div>

        {editing ? (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const n = editing.name.trim();
              if (!n) return;
              updateMut.mutate({
                id: editing.id,
                name: n,
                name_ar: editing.name_ar?.trim() || null,
                active: !!editing.active,
              });
            }}
          >
            <Field label={t("material_name")}>
              <Input
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                required
              />
            </Field>
            <Field label={t("material_name_ar")}>
              <Input
                dir="rtl"
                value={editing.name_ar ?? ""}
                onChange={(e) => setEditing({ ...editing, name_ar: e.target.value })}
              />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" disabled={updateMut.isPending}>{t("save")}</Button>
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>{t("cancel")}</Button>
            </div>
          </form>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const n = form.name.trim();
              if (!n) return;
              createMut.mutate({ name: n, name_ar: form.name_ar.trim() });
            }}
          >
            <Field label={t("material_name")}>
              <Input
                value={form.name}
                onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
                placeholder={t("material_name_placeholder")}
                required
              />
            </Field>
            <Field label={t("material_name_ar")}>
              <Input
                dir="rtl"
                value={form.name_ar}
                onChange={(e) => setForm((s) => ({ ...s, name_ar: e.target.value }))}
                placeholder={t("material_name_ar_placeholder")}
              />
            </Field>
            <Button type="submit" disabled={createMut.isPending || !form.name.trim()}>
              <Plus size={14} />{t("add_material")}
            </Button>
          </form>
        )}
        {(createMut.error || updateMut.error) && (
          <p className="text-destructive text-sm mt-2">
            {((createMut.error || updateMut.error) as Error).message}
          </p>
        )}
      </Card>

      {isLoading ? (
        <Card><EmptyState label="…" /></Card>
      ) : error ? (
        <Card><p className="text-destructive text-sm">{(error as Error).message}</p></Card>
      ) : rows.length === 0 ? (
        <Card><EmptyState label={t("no_materials")} /></Card>
      ) : (
        <Table head={[t("material_name"), t("material_name_ar"), t("status"), t("actions")]}>
          {rows.map((row: any) => (
            <tr key={row.id}>
              <td className="px-4 py-2.5 font-medium">{row.name}</td>
              <td className="px-4 py-2.5" dir="rtl">{row.name_ar || "—"}</td>
              <td className="px-4 py-2.5">
                <button type="button" onClick={() => toggleMut.mutate(row)}>
                  <Badge tone={row.active ? "success" : "default"}>
                    {row.active ? t("active") : t("inactive")}
                  </Badge>
                </button>
              </td>
              <td className="px-4 py-2.5 flex gap-1">
                <Button variant="ghost" onClick={() => setEditing(row)}>
                  <Pencil size={14} />
                </Button>
                <Button variant="ghost" onClick={() => setDeleteId(row.id)}>
                  <Trash2 size={14} />
                </Button>
              </td>
            </tr>
          ))}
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
    </div>
  );
}

function DiagnosisTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const listFn = useServerFn(listAllDiagnoses);
  const createFn = useServerFn(createDiagnosis);
  const updateFn = useServerFn(updateDiagnosis);
  const deleteFn = useServerFn(deleteDiagnosis);
  const emptyForm = { code: "", details: "", details_ar: "", price: "" };
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<{
    id: number; code: string; details: string; details_ar: string | null; price: number; active: number;
  } | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [manageDx, setManageDx] = useState<{
    id: number; code: string; details: string; details_ar: string | null;
  } | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["diagnoses-all"],
    queryFn: () => listFn(),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["diagnoses-all"] });
    qc.invalidateQueries({ queryKey: ["diagnoses"] });
    qc.invalidateQueries({ queryKey: ["diagnoses-with-procedures"] });
  };

  const createMut = useMutation({
    mutationFn: (d: { code: string; details: string; details_ar: string; price: number }) =>
      createFn({ data: { ...d, active: true } }),
    onSuccess: () => { setForm(emptyForm); invalidate(); },
  });
  const updateMut = useMutation({
    mutationFn: (row: {
      id: number; code: string; details: string; details_ar: string | null; price: number; active: boolean;
    }) => updateFn({ data: row }),
    onSuccess: () => { setEditing(null); invalidate(); },
  });
  const toggleMut = useMutation({
    mutationFn: (row: {
      id: number; code: string; details: string; details_ar: string | null; price: number; active: number;
    }) =>
      updateFn({
        data: {
          id: row.id,
          code: row.code,
          details: row.details,
          details_ar: row.details_ar,
          price: Number(row.price) || 0,
          active: !row.active,
        },
      }),
    onSuccess: invalidate,
  });
  const delMut = useMutation({
    mutationFn: (id: number) => deleteFn({ data: { id } }),
    onSuccess: invalidate,
  });

  const rows = data ?? [];

  return (
    <div className="space-y-4 max-w-4xl">
      <Card>
        <div className="flex items-start gap-3 mb-4">
          <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center"><Stethoscope /></div>
          <div>
            <h3 className="font-semibold">{t("diagnoses_title")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("diagnoses_desc")}</p>
          </div>
        </div>

        {editing ? (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const code = editing.code.trim();
              const details = editing.details.trim();
              if (!code || !details) return;
              updateMut.mutate({
                id: editing.id,
                code,
                details,
                details_ar: editing.details_ar?.trim() || null,
                price: Number(editing.price) || 0,
                active: !!editing.active,
              });
            }}
          >
            <Field label={t("diagnosis_code")}>
              <Input
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                required
              />
            </Field>
            <Field label={t("diagnosis_details")}>
              <Textarea
                rows={3}
                value={editing.details}
                onChange={(e) => setEditing({ ...editing, details: e.target.value })}
                required
              />
            </Field>
            <Field label={t("diagnosis_details_ar")}>
              <Textarea
                rows={3}
                dir="rtl"
                value={editing.details_ar ?? ""}
                onChange={(e) => setEditing({ ...editing, details_ar: e.target.value })}
                placeholder={t("diagnosis_details_ar_placeholder")}
              />
            </Field>
            <Field label={t("service_price")}>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={editing.price}
                onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) || 0 })}
              />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" disabled={updateMut.isPending}>
                {t("save")}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                {t("cancel")}
              </Button>
            </div>
          </form>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const code = form.code.trim();
              const details = form.details.trim();
              if (!code || !details) return;
              createMut.mutate({
                code,
                details,
                details_ar: form.details_ar.trim(),
                price: Number(form.price) || 0,
              });
            }}
          >
            <Field label={t("diagnosis_code")}>
              <Input
                value={form.code}
                onChange={(e) => setForm((s) => ({ ...s, code: e.target.value }))}
                placeholder={t("diagnosis_code_placeholder")}
                required
              />
            </Field>
            <Field label={t("diagnosis_details")}>
              <Textarea
                rows={3}
                value={form.details}
                onChange={(e) => setForm((s) => ({ ...s, details: e.target.value }))}
                placeholder={t("diagnosis_details_placeholder")}
                required
              />
            </Field>
            <Field label={t("diagnosis_details_ar")}>
              <Textarea
                rows={3}
                dir="rtl"
                value={form.details_ar}
                onChange={(e) => setForm((s) => ({ ...s, details_ar: e.target.value }))}
                placeholder={t("diagnosis_details_ar_placeholder")}
              />
            </Field>
            <Field label={t("service_price")}>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.price}
                onChange={(e) => setForm((s) => ({ ...s, price: e.target.value }))}
                placeholder={t("service_price_placeholder")}
              />
            </Field>
            <Button type="submit" disabled={createMut.isPending || !form.code.trim() || !form.details.trim()}>
              <Plus size={14} />{t("add_diagnosis")}
            </Button>
          </form>
        )}
        {(createMut.error || updateMut.error) && (
          <p className="text-destructive text-sm mt-2">
            {((createMut.error || updateMut.error) as Error).message}
          </p>
        )}
      </Card>

      {isLoading ? (
        <Card><EmptyState label="…" /></Card>
      ) : error ? (
        <Card><p className="text-destructive text-sm">{(error as Error).message}</p></Card>
      ) : rows.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[t("diagnosis_code"), t("diagnosis_details"), t("diagnosis_details_ar"), t("service_price"), t("status"), t("actions")]}>
          {rows.map((row: any) => (
            <tr key={row.id}>
              <td className="px-4 py-2.5 font-mono font-medium">{row.code}</td>
              <td className="px-4 py-2.5 max-w-[12rem] truncate" title={row.details}>{row.details}</td>
              <td className="px-4 py-2.5 max-w-[12rem] truncate" dir="rtl" title={row.details_ar ?? ""}>
                {row.details_ar || "—"}
              </td>
              <td className="px-4 py-2.5 tabular-nums whitespace-nowrap">
                {Number(row.price || 0).toFixed(2)}
              </td>
              <td className="px-4 py-2.5">
                <button type="button" onClick={() => toggleMut.mutate(row)}>
                  <Badge tone={row.active ? "success" : "default"}>
                    {row.active ? t("active") : t("inactive")}
                  </Badge>
                </button>
              </td>
              <td className="px-4 py-2.5 flex gap-1">
                <Button
                  variant="ghost"
                  title={t("view_contents")}
                  onClick={() => setManageDx({
                    id: row.id,
                    code: row.code,
                    details: row.details,
                    details_ar: row.details_ar,
                  })}
                >
                  <Eye size={14} />
                </Button>
                <Button variant="ghost" onClick={() => setEditing(row)}>
                  <Pencil size={14} />
                </Button>
                <Button variant="ghost" onClick={() => setDeleteId(row.id)}>
                  <Trash2 size={14} />
                </Button>
              </td>
            </tr>
          ))}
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

      <SidePanel
        open={!!manageDx}
        onClose={() => setManageDx(null)}
        title={manageDx ? `${t("view_contents")} — ${manageDx.code}` : t("view_contents")}
        subtitle={manageDx?.details}
        widthClass="max-w-xl"
      >
        {manageDx ? (
          <DiagnosisProceduresPanel diagnosisId={manageDx.id} t={t} />
        ) : null}
      </SidePanel>
    </div>
  );
}

function DiagnosisProceduresPanel({
  diagnosisId,
  t,
}: {
  diagnosisId: number;
  t: (k: string) => string;
}) {
  const qc = useQueryClient();
  const listFn = useServerFn(listDiagnosisProcedures);
  const createFn = useServerFn(createDiagnosisProcedure);
  const updateFn = useServerFn(updateDiagnosisProcedure);
  const deleteFn = useServerFn(deleteDiagnosisProcedure);
  const empty = { code: "", name: "", name_ar: "", price: "" };
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<{
    id: number; code: string; name: string; name_ar: string | null; price: number; active: number;
  } | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["diagnosis-procedures", diagnosisId],
    queryFn: () => listFn({ data: { diagnosis_id: diagnosisId } }),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["diagnosis-procedures", diagnosisId] });
    qc.invalidateQueries({ queryKey: ["diagnoses-with-procedures"] });
    qc.invalidateQueries({ queryKey: ["diagnoses"] });
  };

  const createMut = useMutation({
    mutationFn: (d: { code: string; name: string; name_ar: string; price: number }) =>
      createFn({
        data: {
          diagnosis_id: diagnosisId,
          code: d.code,
          name: d.name,
          name_ar: d.name_ar || null,
          price: d.price,
          active: true,
        },
      }),
    onSuccess: () => { setForm(empty); invalidate(); },
  });
  const updateMut = useMutation({
    mutationFn: (row: {
      id: number; code: string; name: string; name_ar: string | null; price: number; active: boolean;
    }) =>
      updateFn({
        data: {
          id: row.id,
          diagnosis_id: diagnosisId,
          code: row.code,
          name: row.name,
          name_ar: row.name_ar,
          price: row.price,
          active: row.active,
        },
      }),
    onSuccess: () => { setEditing(null); invalidate(); },
  });
  const delMut = useMutation({
    mutationFn: (id: number) => deleteFn({ data: { id } }),
    onSuccess: invalidate,
  });

  const rows = data ?? [];

  return (
    <div className="space-y-4 p-1">
      <p className="text-sm text-muted-foreground">{t("diagnosis_procedures_desc")}</p>

      {editing ? (
        <form
          className="space-y-3 rounded-lg border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!editing.code.trim() || !editing.name.trim()) return;
            updateMut.mutate({
              id: editing.id,
              code: editing.code.trim(),
              name: editing.name.trim(),
              name_ar: editing.name_ar?.trim() || null,
              price: Number(editing.price) || 0,
              active: !!editing.active,
            });
          }}
        >
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("edit_procedure")}
          </div>
          <Field label={t("procedure_code")}>
            <Input
              className="font-mono"
              value={editing.code}
              onChange={(e) => setEditing({ ...editing, code: e.target.value })}
              required
            />
          </Field>
          <Field label={t("procedure_name")}>
            <Input
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              required
            />
          </Field>
          <Field label={t("procedure_name_ar")}>
            <Input
              dir="rtl"
              value={editing.name_ar ?? ""}
              onChange={(e) => setEditing({ ...editing, name_ar: e.target.value })}
            />
          </Field>
          <Field label={t("service_price")}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={editing.price}
              onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) || 0 })}
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={updateMut.isPending}>{t("save")}</Button>
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>{t("cancel")}</Button>
          </div>
        </form>
      ) : (
        <form
          className="space-y-3 rounded-lg border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            const code = form.code.trim();
            const name = form.name.trim();
            if (!code || !name) return;
            createMut.mutate({
              code,
              name,
              name_ar: form.name_ar.trim(),
              price: Number(form.price) || 0,
            });
          }}
        >
          <Field label={t("procedure_code")}>
            <Input
              className="font-mono"
              value={form.code}
              onChange={(e) => setForm((s) => ({ ...s, code: e.target.value }))}
              placeholder={t("procedure_code_placeholder")}
              required
            />
          </Field>
          <Field label={t("procedure_name")}>
            <Input
              value={form.name}
              onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
              placeholder={t("procedure_name_placeholder")}
              required
            />
          </Field>
          <Field label={t("procedure_name_ar")}>
            <Input
              dir="rtl"
              value={form.name_ar}
              onChange={(e) => setForm((s) => ({ ...s, name_ar: e.target.value }))}
              placeholder={t("procedure_name_ar_placeholder")}
            />
          </Field>
          <Field label={t("service_price")}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.price}
              onChange={(e) => setForm((s) => ({ ...s, price: e.target.value }))}
              placeholder={t("service_price_placeholder")}
            />
          </Field>
          <Button type="submit" disabled={createMut.isPending || !form.code.trim() || !form.name.trim()}>
            <Plus size={14} />{t("add_procedure")}
          </Button>
          {createMut.error && (
            <p className="text-destructive text-sm">{(createMut.error as Error).message}</p>
          )}
        </form>
      )}

      {isLoading ? (
        <EmptyState label="…" />
      ) : rows.length === 0 ? (
        <EmptyState label={t("no_procedures")} />
      ) : (
        <ul className="divide-y rounded-lg border">
          {rows.map((row: any) => (
            <li key={row.id} className="flex items-start gap-2 px-3 py-2.5">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold tabular-nums">{row.code}</span>
                  <span className="text-sm tabular-nums text-muted-foreground">
                    AED {Number(row.price || 0).toFixed(2)}
                  </span>
                </div>
                <div className="text-sm truncate">{row.name}</div>
                {row.name_ar ? (
                  <div className="text-xs text-muted-foreground truncate" dir="rtl">{row.name_ar}</div>
                ) : null}
              </div>
              <Button variant="ghost" onClick={() => setEditing(row)}>
                <Pencil size={14} />
              </Button>
              <Button variant="ghost" onClick={() => setDeleteId(row.id)}>
                <Trash2 size={14} />
              </Button>
            </li>
          ))}
        </ul>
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

function BrandingTab() {
  const { t, lang } = useI18n();
  const qc = useQueryClient();
  const getFn = useServerFn(getBrandingSettings);
  const saveFn = useServerFn(updateBrandingSettings);
  const { data, isLoading } = useQuery({ queryKey: ["branding-settings"], queryFn: () => getFn() });

  const saveMut = useMutation({
    mutationFn: (d: any) => saveFn({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["branding-settings"] });
    },
  });

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-start gap-3 mb-4">
          <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center"><Palette /></div>
          <div>
            <h3 className="font-semibold">{t("branding_title")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("branding_desc")}</p>
          </div>
        </div>

        {isLoading ? (
          <EmptyState label="…" />
        ) : (
          <BrandingForm
            key={JSON.stringify(data)}
            initial={data}
            onSave={(d) => saveMut.mutate(d)}
            saving={saveMut.isPending}
            saved={saveMut.isSuccess}
            t={t}
            lang={lang}
          />
        )}
        {saveMut.error && <p className="text-destructive text-sm mt-2">{(saveMut.error as Error).message}</p>}
      </Card>
    </div>
  );
}

function ClinicProfileTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const getFn = useServerFn(getClinicProfileSettings);
  const saveFn = useServerFn(updateClinicProfileSettings);
  const { data, isLoading } = useQuery({ queryKey: ["clinic-profile-settings"], queryFn: () => getFn() });
  const saveMut = useMutation({
    mutationFn: (d: any) => saveFn({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["clinic-profile-settings"] }),
  });

  const [form, setForm] = useState({
    legal_name: data?.legal_name ?? "",
    phone: data?.phone ?? "",
    email: data?.email ?? "",
    address: data?.address ?? "",
    trn: data?.trn ?? "",
  });

  const ready = !isLoading;
  useEffect(() => {
    if (!data) return;
    setForm({
      legal_name: data.legal_name ?? "",
      phone: data.phone ?? "",
      email: data.email ?? "",
      address: data.address ?? "",
      trn: data.trn ?? "",
    });
  }, [data]);

  return (
    <div className="space-y-4 max-w-3xl">
      <Card>
        <div className="flex items-start gap-3 mb-4">
          <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center"><Briefcase /></div>
          <div>
            <h3 className="font-semibold">{t("clinic_profile")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("clinic_profile_desc")}</p>
          </div>
        </div>

        {!ready ? (
          <EmptyState label="…" />
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate({
                legal_name: form.legal_name.trim() || null,
                phone: form.phone.trim() || null,
                email: form.email.trim() || null,
                address: form.address.trim() || null,
                trn: form.trn.trim() || null,
              });
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t("legal_name")}>
                <Input value={form.legal_name} onChange={(e) => setForm((s) => ({ ...s, legal_name: e.target.value }))} />
              </Field>
              <Field label={t("phone")}>
                <Input value={form.phone} onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))} />
              </Field>
              <Field label={t("email")}>
                <Input value={form.email} onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))} />
              </Field>
              <Field label={t("trn")}>
                <Input value={form.trn} onChange={(e) => setForm((s) => ({ ...s, trn: e.target.value }))} />
              </Field>
              <div className="sm:col-span-2">
                <Field label={t("address")}>
                  <Textarea rows={3} value={form.address} onChange={(e) => setForm((s) => ({ ...s, address: e.target.value }))} />
                </Field>
              </div>
            </div>
            <div className="flex items-center gap-2 justify-end">
              {saveMut.isSuccess && <span className="text-sm text-success">{t("saved")}</span>}
              <Button type="submit" disabled={saveMut.isPending}>{t("save")}</Button>
            </div>
          </form>
        )}
        {saveMut.error && <p className="text-destructive text-sm mt-2">{(saveMut.error as Error).message}</p>}
      </Card>
    </div>
  );
}

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

function BrandingForm({ initial, onSave, saving, saved, t, lang }: {
  initial: any;
  onSave: (d: any) => void;
  saving: boolean;
  saved: boolean;
  t: (k: any) => string;
  lang: string;
}) {
  const [f, setF] = useState({
    app_name_en: initial?.app_name_en ?? "",
    app_name_ar: initial?.app_name_ar ?? "",
    app_tagline_en: initial?.app_tagline_en ?? "",
    app_tagline_ar: initial?.app_tagline_ar ?? "",
  });
  const [logoPreview, setLogoPreview] = useState<string | null>(
    initial?.logo_mime && initial?.logo_base64
      ? `data:${initial.logo_mime};base64,${initial.logo_base64}`
      : null,
  );
  const [logoMime, setLogoMime] = useState<string | null>(initial?.logo_mime ?? null);
  const [logoBase64, setLogoBase64] = useState<string | null>(initial?.logo_base64 ?? null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const savedLogoDataUrl =
    initial?.logo_mime && initial?.logo_base64
      ? `data:${initial.logo_mime};base64,${initial.logo_base64}`
      : null;

  useEffect(() => {
    return () => {
      if (savedLogoDataUrl) setBrandingFavicon(savedLogoDataUrl, initial?.logo_mime);
      else setBrandingFavicon("/favicon.ico");
    };
  }, [savedLogoDataUrl, initial?.logo_mime]);

  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  const previewName =
    (lang === "ar" ? f.app_name_ar : f.app_name_en).trim() || t("app_name");
  const previewTagline =
    (lang === "ar" ? f.app_tagline_ar : f.app_tagline_en).trim() || t("app_tagline");
  const previewLogo = removeLogo ? null : logoPreview;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setFileError(t("branding_logo_type_error"));
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setFileError(t("file_too_large"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setLogoPreview(dataUrl);
      setLogoMime(file.type);
      setLogoBase64(dataUrl.split(",")[1] ?? null);
      setRemoveLogo(false);
      setBrandingFavicon(dataUrl, file.type);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <form
      className="grid grid-cols-1 lg:grid-cols-[16rem_1fr] gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          ...f,
          app_name_en: f.app_name_en.trim() || null,
          app_name_ar: f.app_name_ar.trim() || null,
          app_tagline_en: f.app_tagline_en.trim() || null,
          app_tagline_ar: f.app_tagline_ar.trim() || null,
          ...(removeLogo ? { remove_logo: true } : logoBase64 ? { logo_base64: logoBase64, logo_mime: logoMime } : {}),
        });
      }}
    >
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
          {t("branding_sidebar_preview")}
        </p>
        <div className="w-64 bg-sidebar text-sidebar-foreground rounded-lg overflow-hidden border shadow-sm">
          <div className="px-5 py-5 border-b border-white/10">
            <SidebarBrandHeader
              name={previewName}
              tagline={previewTagline}
              logoDataUrl={previewLogo}
              variant="sidebar"
            />
          </div>
          <div className="px-3 py-4 space-y-1">
            <div className="flex items-center gap-3 px-3 py-2 rounded-md text-sm bg-white/15 text-white font-medium">
              <LayoutDashboard size={18} />
              <span>{t("dashboard")}</span>
            </div>
            <div className="flex items-center gap-3 px-3 py-2 rounded-md text-sm text-white/75">
              <Users size={18} />
              <span>{t("patients")}</span>
            </div>
          </div>
          <div className="px-4 py-3 border-t border-white/10 text-[11px] text-white/60">
            DCMS · v1.0 · UAE
          </div>
        </div>
      </div>

      <div className="space-y-4 min-w-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label={t("branding_app_name_en")}>
            <Input value={f.app_name_en} onChange={(e) => set("app_name_en", e.target.value)} placeholder={t("app_name")} />
          </Field>
          <Field label={t("branding_app_name_ar")}>
            <Input value={f.app_name_ar} onChange={(e) => set("app_name_ar", e.target.value)} dir="rtl" placeholder={t("app_name")} />
          </Field>
          <Field label={t("branding_app_tagline_en")}>
            <Input value={f.app_tagline_en} onChange={(e) => set("app_tagline_en", e.target.value)} placeholder={t("app_tagline")} />
          </Field>
          <Field label={t("branding_app_tagline_ar")}>
            <Input value={f.app_tagline_ar} onChange={(e) => set("app_tagline_ar", e.target.value)} dir="rtl" placeholder={t("app_tagline")} />
          </Field>
        </div>

        <div className="rounded-lg border p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ImageIcon size={18} className="text-muted-foreground" />
            <span className="font-medium text-sm">{t("branding_app_icon")}</span>
          </div>
          <p className="text-xs text-muted-foreground">{t("branding_logo_hint")}</p>

          <div className="flex flex-wrap items-center gap-4">
            <div className="size-16 rounded-lg bg-sidebar grid place-items-center overflow-hidden border">
              {previewLogo ? (
                <img src={previewLogo} alt="" className="size-full object-contain p-1" />
              ) : (
                <Stethoscope size={28} className="text-white/70" />
              )}
            </div>
            <div className="flex flex-col gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-secondary px-3 py-2 text-sm font-medium hover:bg-secondary/80">
                <Upload size={14} />
                {t("branding_upload_icon")}
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={handleFile}
                />
              </label>
              {(logoPreview || initial?.logo_base64) && !removeLogo && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive hover:text-destructive justify-start px-0 h-auto"
                  onClick={() => {
                    setRemoveLogo(true);
                    setLogoPreview(null);
                    setLogoBase64(null);
                    setLogoMime(null);
                    setBrandingFavicon("/favicon.ico");
                  }}
                >
                  <Trash2 size={14} className="mr-1" />
                  {t("branding_remove_icon")}
                </Button>
              )}
            </div>
          </div>
          {fileError && <p className="text-destructive text-sm">{fileError}</p>}
        </div>

        <div className="flex items-center gap-2 justify-end">
          {saved && <span className="text-sm text-success">{t("saved")}</span>}
          <Button type="submit" disabled={saving}>{t("save")}</Button>
        </div>
      </div>
    </form>
  );
}

function ShafafiyaTab() {
  const { t } = useI18n();
  const getFn = useServerFn(getDohClinicSettings);
  const saveFn = useServerFn(updateDohClinicSettings);
  const { data, isLoading } = useQuery({ queryKey: ["doh-settings"], queryFn: () => getFn() });

  const saveMut = useMutation({
    mutationFn: (d: any) => saveFn({ data: d }),
  });

  return (
    <div className="space-y-4 max-w-3xl">
      <Card>
        <div className="flex items-start gap-3 mb-4">
          <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center"><FileCode2 /></div>
          <div>
            <h3 className="font-semibold">{t("doh_shafafiya")}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t("doh_shafafiya_desc")}</p>
          </div>
        </div>

        {isLoading ? (
          <EmptyState label="…" />
        ) : (
          <ShafafiyaForm
            key={JSON.stringify(data)}
            initial={data}
            onSave={(d) => saveMut.mutate(d)}
            saving={saveMut.isPending}
            saved={saveMut.isSuccess}
            t={t}
          />
        )}
        {saveMut.error && <p className="text-destructive text-sm mt-2">{(saveMut.error as Error).message}</p>}
      </Card>
    </div>
  );
}

function ShafafiyaForm({ initial, onSave, saving, saved, t }: {
  initial: any;
  onSave: (d: any) => void;
  saving: boolean;
  saved: boolean;
  t: (k: any) => string;
}) {
  const [f, setF] = useState({
    facility_name: initial?.facility_name ?? "",
    facility_id: initial?.facility_id ?? "",
    sender_id: initial?.sender_id ?? "",
    default_receiver_id: initial?.default_receiver_id ?? "",
    disposition_flag: initial?.disposition_flag ?? "PRODUCTION",
  });
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(f);
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label={t("facility_name")}>
          <Input value={f.facility_name} onChange={(e) => set("facility_name", e.target.value)} />
        </Field>
        <Field label={t("facility_id")}>
          <Input value={f.facility_id} onChange={(e) => set("facility_id", e.target.value)} placeholder="MF5375" />
        </Field>
        <Field label={t("sender_id")}>
          <Input value={f.sender_id} onChange={(e) => set("sender_id", e.target.value)} placeholder="MF5375" />
        </Field>
        <Field label={t("default_receiver_id")}>
          <Input value={f.default_receiver_id} onChange={(e) => set("default_receiver_id", e.target.value)} placeholder="D001" />
        </Field>
        <Field label={t("disposition_flag")}>
          <Select value={f.disposition_flag} onChange={(e) => set("disposition_flag", e.target.value)}>
            <option value="PRODUCTION">PRODUCTION</option>
            <option value="TEST">TEST</option>
            <option value="SHADOW_NOT_FOR_PAYMENT_SUBMIT">SHADOW_NOT_FOR_PAYMENT_SUBMIT</option>
          </Select>
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">{t("doh_validation_hint")}</p>
      <div className="flex items-center gap-2 justify-end">
        {saved && <span className="text-sm text-success">{t("saved")}</span>}
        <Button type="submit" disabled={saving}>{t("save")}</Button>
      </div>
    </form>
  );
}

function Page() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("database");

  return (
    <div className="space-y-4">
      <PageHeader title={t("setup")} />

      <div className="border-b flex gap-1 flex-wrap">
        <TabBtn active={tab === "database"} onClick={() => setTab("database")}>
          <span className="inline-flex items-center gap-1.5"><Database size={14} />{t("setup_tab_database")}</span>
        </TabBtn>
        <TabBtn active={tab === "profile"} onClick={() => setTab("profile")}>
          <span className="inline-flex items-center gap-1.5"><Briefcase size={14} />{t("clinic_profile")}</span>
        </TabBtn>
        <TabBtn active={tab === "insurance"} onClick={() => setTab("insurance")}>
          <span className="inline-flex items-center gap-1.5"><Shield size={14} />{t("setup_tab_insurance")}</span>
        </TabBtn>
        <TabBtn active={tab === "shafafiya"} onClick={() => setTab("shafafiya")}>
          <span className="inline-flex items-center gap-1.5"><FileCode2 size={14} />{t("setup_tab_shafafiya")}</span>
        </TabBtn>
        <TabBtn active={tab === "branding"} onClick={() => setTab("branding")}>
          <span className="inline-flex items-center gap-1.5"><Palette size={14} />{t("setup_tab_branding")}</span>
        </TabBtn>
        <TabBtn active={tab === "roles"} onClick={() => setTab("roles")}>
          <span className="inline-flex items-center gap-1.5"><Briefcase size={14} />{t("setup_tab_roles")}</span>
        </TabBtn>
        <TabBtn active={tab === "specialty"} onClick={() => setTab("specialty")}>
          <span className="inline-flex items-center gap-1.5"><GraduationCap size={14} />{t("setup_tab_specialty")}</span>
        </TabBtn>
        <TabBtn active={tab === "materials"} onClick={() => setTab("materials")}>
          <span className="inline-flex items-center gap-1.5"><FlaskConical size={14} />{t("setup_tab_materials")}</span>
        </TabBtn>
        <TabBtn active={tab === "diagnosis"} onClick={() => setTab("diagnosis")}>
          <span className="inline-flex items-center gap-1.5"><Stethoscope size={14} />{t("setup_tab_diagnosis")}</span>
        </TabBtn>
      </div>

      {tab === "database" ? (
        <DatabaseTab />
      ) : tab === "profile" ? (
        <ClinicProfileTab />
      ) : tab === "insurance" ? (
        <InsuranceTab />
      ) : tab === "shafafiya" ? (
        <ShafafiyaTab />
      ) : tab === "branding" ? (
        <BrandingTab />
      ) : tab === "roles" ? (
        <RolesTab />
      ) : tab === "specialty" ? (
        <SpecialtyTab />
      ) : tab === "materials" ? (
        <MaterialsTab />
      ) : (
        <DiagnosisTab />
      )}
    </div>
  );
}
