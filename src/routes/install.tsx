import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  completeInstallFn,
  getInstallStatusFn,
  testInstallConnectionFn,
} from "@/lib/functions/install.functions";
import { useI18n } from "@/lib/i18n";
import { SidebarBrandHeader } from "@/components/SidebarBrandHeader";
import { Button, Card, Field, Input } from "@/components/ui-kit";
import { CheckCircle2, Database, Loader2, Server, Shield, XCircle } from "lucide-react";

export const Route = createFileRoute("/install")({
  beforeLoad: async () => {
    const status = await getInstallStatusFn();
    if (!status.needsInstall) {
      throw redirect({ to: "/login" });
    }
  },
  component: InstallPage,
});

type DbForm = {
  host: string;
  port: string;
  user: string;
  password: string;
  database: string;
};

function InstallPage() {
  const { t, lang, toggle, dir } = useI18n();
  const nav = useNavigate();
  const getStatus = useServerFn(getInstallStatusFn);
  const testConn = useServerFn(testInstallConnectionFn);
  const completeInstall = useServerFn(completeInstallFn);

  const { data: status } = useQuery({
    queryKey: ["install-status"],
    queryFn: () => getStatus(),
  });

  const [db, setDb] = useState<DbForm>({
    host: "localhost",
    port: "3306",
    user: "root",
    password: "",
    database: "clinic",
  });
  const [adminPassword, setAdminPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [connResult, setConnResult] = useState<{ ok: boolean; error?: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [defaultsReady, setDefaultsReady] = useState(false);

  useEffect(() => {
    if (!status?.defaults || defaultsReady) return;
    setDb({
      host: status.defaults.host,
      port: String(status.defaults.port),
      user: status.defaults.user,
      password: status.defaults.password,
      database: status.defaults.database,
    });
    setDefaultsReady(true);
  }, [status, defaultsReady]);

  const setDbField = (key: keyof DbForm, value: string) => {
    setDb((s) => ({ ...s, [key]: value }));
    setConnResult(null);
    setFormError(null);
  };

  const dbPayload = () => ({
    host: db.host.trim(),
    port: Number(db.port) || 3306,
    user: db.user.trim(),
    password: db.password,
    database: db.database.trim(),
  });

  const testMut = useMutation({
    mutationFn: () => testConn({ data: dbPayload() }),
    onSuccess: (res) => setConnResult(res),
    onError: (e: Error) => setConnResult({ ok: false, error: e.message }),
  });

  const installMut = useMutation({
    mutationFn: () =>
      completeInstall({
        data: {
          db: dbPayload(),
          adminPassword,
          confirmPassword,
        },
      }),
    onSuccess: () => {
      nav({ to: "/login", search: { installed: "1" } });
    },
    onError: (e: Error) => setFormError(e.message),
  });

  const canInstall =
    db.host.trim() &&
    db.user.trim() &&
    db.database.trim() &&
    adminPassword.length >= 10 &&
    confirmPassword.length >= 10;

  return (
    <div dir={dir} className="min-h-screen bg-gradient-to-br from-primary-soft to-background p-4 py-10">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <SidebarBrandHeader
            name={t("app_name")}
            tagline={t("app_tagline")}
            logoDataUrl={null}
            variant="login"
          />
          <button onClick={toggle} className="text-xs rounded-md border px-2.5 py-1 hover:bg-accent">
            {lang === "en" ? "العربية" : "English"}
          </button>
        </div>

        <Card>
          <div className="mb-6 flex items-start gap-3">
            <div className="size-12 rounded-xl bg-primary/10 text-primary grid place-items-center shrink-0">
              <Database size={24} />
            </div>
            <div>
              <h1 className="text-xl font-semibold">{t("install_title")}</h1>
              <p className="text-sm text-muted-foreground mt-1">{t("install_desc")}</p>
            </div>
          </div>

          <form
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              setFormError(null);
              if (adminPassword !== confirmPassword) {
                setFormError(t("install_password_mismatch"));
                return;
              }
              installMut.mutate();
            }}
          >
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Server size={16} className="text-primary" />
                {t("install_db_section")}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t("install_db_host")}>
                  <Input
                    value={db.host}
                    onChange={(e) => setDbField("host", e.target.value)}
                    placeholder="localhost"
                    required
                  />
                </Field>
                <Field label={t("install_db_port")}>
                  <Input
                    value={db.port}
                    onChange={(e) => setDbField("port", e.target.value)}
                    inputMode="numeric"
                    required
                  />
                </Field>
                <Field label={t("install_db_user")}>
                  <Input
                    value={db.user}
                    onChange={(e) => setDbField("user", e.target.value)}
                    placeholder="root"
                    required
                  />
                </Field>
                <Field label={t("install_db_password")}>
                  <Input
                    type="password"
                    value={db.password}
                    onChange={(e) => setDbField("password", e.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label={t("install_db_name")}>
                    <Input
                      value={db.database}
                      onChange={(e) => setDbField("database", e.target.value)}
                      placeholder="clinic"
                      pattern="[a-zA-Z0-9_]+"
                      required
                    />
                  </Field>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={testMut.isPending}
                  onClick={() => testMut.mutate()}
                >
                  {testMut.isPending && <Loader2 size={14} className="animate-spin" />}
                  {t("install_test_connection")}
                </Button>
                {connResult?.ok && (
                  <span className="text-sm text-success inline-flex items-center gap-1">
                    <CheckCircle2 size={14} />
                    {t("connection_ok")}
                  </span>
                )}
                {connResult && !connResult.ok && (
                  <span className="text-sm text-destructive inline-flex items-center gap-1">
                    <XCircle size={14} />
                    {connResult.error}
                  </span>
                )}
              </div>
            </section>

            <section className="space-y-3 border-t pt-5">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Shield size={16} className="text-primary" />
                {t("install_admin_section")}
              </div>
              <p className="text-xs text-muted-foreground">{t("install_admin_desc")}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t("username")}>
                  <Input value="admin" readOnly className="bg-muted/50" />
                </Field>
                <div className="hidden sm:block" />
                <Field label={t("password")}>
                  <Input
                    type="password"
                    value={adminPassword}
                    onChange={(e) => {
                      setAdminPassword(e.target.value);
                      setFormError(null);
                    }}
                    minLength={10}
                    required
                    autoComplete="new-password"
                  />
                </Field>
                <Field label={t("install_confirm_password")}>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setFormError(null);
                    }}
                    minLength={10}
                    required
                    autoComplete="new-password"
                  />
                </Field>
              </div>
            </section>

            {formError && <div className="text-sm text-destructive">{formError}</div>}

            <Button type="submit" className="w-full" disabled={!canInstall || installMut.isPending}>
              {installMut.isPending && <Loader2 size={16} className="animate-spin" />}
              {t("install_finish")}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
