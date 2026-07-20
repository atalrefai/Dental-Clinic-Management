import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  createUser, listUsers, resetUserPassword, setUserActive, updateUserRole,
} from "@/lib/dcms.functions";
import { generateRandomPassword } from "@/lib/password-utils";
import { SYSTEM_ROLES, type SystemRole } from "@/lib/page-access";
import { useI18n } from "@/lib/i18n";
import {
  Badge, Button, Card, EmptyState, Field, Input, Modal, Select, Table,
} from "@/components/ui-kit";
import { Key, Plus, Power } from "lucide-react";
import { toast } from "sonner";

function roleLabel(role: string, t: (k: string) => string) {
  if (role === "admin") return t("admin");
  if (role === "dentist") return t("dentist_role");
  if (role === "receptionist") return t("receptionist");
  if (role === "accountant") return t("accountant");
  if (role === "inventory") return t("inventory_manager");
  return role;
}

export function UsersTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const listU = useServerFn(listUsers);
  const createU = useServerFn(createUser);
  const setActive = useServerFn(setUserActive);
  const resetPw = useServerFn(resetUserPassword);
  const updateRole = useServerFn(updateUserRole);
  const [open, setOpen] = useState(false);

  const { data } = useQuery({ queryKey: ["users"], queryFn: () => listU() });
  const createMut = useMutation({
    mutationFn: (d: any) => createU({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] });
      qc.invalidateQueries({ queryKey: ["employees"] });
      qc.invalidateQueries({ queryKey: ["hr-overview"] });
      setOpen(false);
      toast.success(t("user_created"));
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const actMut = useMutation({
    mutationFn: (d: { id: number; active: boolean }) => setActive({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const pwMut = useMutation({
    mutationFn: (d: { id: number; password: string }) => resetPw({ data: d }),
    onSuccess: (_data, variables) => {
      toast.success(t("password_reset_done").replace("{password}", variables.password));
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const roleMut = useMutation({
    mutationFn: (d: { id: number; role: SystemRole }) => updateRole({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] });
      qc.invalidateQueries({ queryKey: ["employees"] });
      toast.success(t("role_updated"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)}><Plus size={16} />{t("add_user")}</Button>
      </div>
      {(!data || data.length === 0) ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[t("username"), t("full_name"), t("role"), t("status"), t("actions")]}>
          {data.map((u: any) => (
            <tr key={u.id}>
              <td className="px-4 py-2.5 font-mono">{u.username}</td>
              <td className="px-4 py-2.5">{u.full_name}</td>
              <td className="px-4 py-2.5">
                <Select
                  className="h-8 w-auto min-w-[140px]"
                  value={u.role}
                  onChange={(e) => roleMut.mutate({ id: u.id, role: e.target.value as SystemRole })}
                  disabled={roleMut.isPending}
                >
                  {SYSTEM_ROLES.map((r) => (
                    <option key={r} value={r}>{roleLabel(r, t)}</option>
                  ))}
                </Select>
              </td>
              <td className="px-4 py-2.5">
                {u.active ? <Badge tone="success">{t("active")}</Badge> : <Badge tone="danger">{t("terminated")}</Badge>}
              </td>
              <td className="px-4 py-2.5 flex gap-2">
                <Button
                  variant="ghost"
                  title={t("reset_password")}
                  disabled={pwMut.isPending}
                  onClick={() => {
                    const password = generateRandomPassword();
                    if (window.confirm(t("reset_password_confirm").replace("{password}", password))) {
                      pwMut.mutate({ id: u.id, password });
                    }
                  }}
                >
                  <Key size={14} />
                </Button>
                <Button
                  variant="ghost"
                  title={u.active ? t("deactivate") : t("activate")}
                  onClick={() => actMut.mutate({ id: u.id, active: !u.active })}
                >
                  <Power size={14} />
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t("add_user")}>
        <UserForm
          onCancel={() => setOpen(false)}
          onSubmit={(d: any) => createMut.mutate(d)}
          submitting={createMut.isPending}
          t={t}
        />
      </Modal>
    </div>
  );
}

function UserForm({ onCancel, onSubmit, submitting, t }: any) {
  const [f, setF] = useState({
    username: "",
    password: generateRandomPassword(),
    full_name: "",
    role: "receptionist",
  });
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSubmit(f); }}>
      <Field label={t("full_name")}><Input required value={f.full_name} onChange={(e) => set("full_name", e.target.value)} /></Field>
      <Field label={t("username")}><Input required minLength={3} value={f.username} onChange={(e) => set("username", e.target.value)} /></Field>
      <Field label={t("password")}><Input required type="password" minLength={10} value={f.password} onChange={(e) => set("password", e.target.value)} /></Field>
      <Field label={t("role")}>
        <Select value={f.role} onChange={(e) => set("role", e.target.value)}>
          <option value="admin">{t("admin")}</option>
          <option value="dentist">{t("dentist_role")}</option>
          <option value="receptionist">{t("receptionist")}</option>
          <option value="accountant">{t("accountant")}</option>
          <option value="inventory">{t("inventory_manager")}</option>
        </Select>
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>{t("cancel")}</Button>
        <Button type="submit" disabled={submitting}>{t("save")}</Button>
      </div>
    </form>
  );
}
