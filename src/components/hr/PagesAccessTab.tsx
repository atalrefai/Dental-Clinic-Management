import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listRolePageAccess, setRolePageAccess } from "@/lib/dcms.functions";
import { type SystemRole } from "@/lib/page-access";
import { useI18n } from "@/lib/i18n";
import { Card, EmptyState } from "@/components/ui-kit";
import { toast } from "sonner";

function roleLabel(role: string, t: (k: string) => string) {
  if (role === "admin") return t("admin");
  if (role === "dentist") return t("dentist_role");
  if (role === "receptionist") return t("receptionist");
  if (role === "accountant") return t("accountant");
  if (role === "inventory") return t("inventory_manager");
  return role;
}

export function PagesAccessTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const listAccess = useServerFn(listRolePageAccess);
  const setAccess = useServerFn(setRolePageAccess);

  const { data, isLoading } = useQuery({
    queryKey: ["role-page-access"],
    queryFn: () => listAccess(),
  });

  const mut = useMutation({
    mutationFn: (d: { role: SystemRole; page_key: string; allowed: boolean }) =>
      setAccess({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["role-page-access"] });
      qc.invalidateQueries({ queryKey: ["my-page-access"] });
      toast.success(t("page_access_saved"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading || !data) {
    return <Card><EmptyState label={t("loading")} /></Card>;
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t("pages_access_hint")}</p>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40">
              <th className="px-4 py-2.5 text-start font-medium">{t("page")}</th>
              {data.roles.map((role) => (
                <th key={role} className="px-3 py-2.5 text-center font-medium whitespace-nowrap">
                  {roleLabel(role, t)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.pages.map((page) => (
              <tr key={page.key} className="border-b last:border-0">
                <td className="px-4 py-2.5 font-medium">{t(page.labelKey)}</td>
                {data.roles.map((role) => {
                  const locked =
                    role === "admin" && (page.key === "employees" || page.key === "setup");
                  const checked = page.access[role as SystemRole];
                  return (
                    <td key={role} className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        className="size-4 rounded border"
                        checked={checked}
                        disabled={locked || mut.isPending}
                        onChange={(e) =>
                          mut.mutate({
                            role: role as SystemRole,
                            page_key: page.key,
                            allowed: e.target.checked,
                          })
                        }
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
