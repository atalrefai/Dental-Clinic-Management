import { createFileRoute, redirect, useNavigate, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { login } from "@/lib/dcms.functions";
import { getInstallStatusFn } from "@/lib/functions/install.functions";
import { isSafeRedirectPath } from "@/lib/safe-redirect";
import { useI18n } from "@/lib/i18n";
import { useBranding } from "@/lib/use-branding";
import { SidebarBrandHeader } from "@/components/SidebarBrandHeader";
import { Button, Card, Field, Input } from "@/components/ui-kit";
import { CheckCircle2, Loader2 } from "lucide-react";

export const Route = createFileRoute("/login")({
  beforeLoad: async () => {
    const status = await getInstallStatusFn();
    if (status.needsInstall) {
      throw redirect({ to: "/install" });
    }
  },
  component: LoginPage,
  validateSearch: (search: Record<string, unknown>) => ({
    installed: typeof search.installed === "string" ? search.installed : undefined,
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
});

function LoginPage() {
  const { t, lang, toggle, dir } = useI18n();
  const { name: appName, tagline: appTagline, logoDataUrl } = useBranding();
  const nav = useNavigate();
  const qc = useQueryClient();
  const search = useSearch({ from: "/login" });
  const doLogin = useServerFn(login);
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: (d: { username: string; password: string }) => doLogin({ data: d }),
    onSuccess: async (res) => {
      if (!res.ok) { setErr(res.error); return; }
      await qc.invalidateQueries({ queryKey: ["currentUser"] });
      const target = isSafeRedirectPath(search.redirect) ? search.redirect : "/dashboard";
      nav({ to: target });
    },
    onError: (e: Error) => setErr(e.message),
  });

  return (
    <div dir={dir} className="min-h-screen grid place-items-center bg-gradient-to-br from-primary-soft to-background p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between mb-6">
          <SidebarBrandHeader
            name={appName}
            tagline={appTagline}
            logoDataUrl={logoDataUrl}
            variant="login"
          />
          <button onClick={toggle} className="text-xs rounded-md border px-2.5 py-1 hover:bg-accent">
            {lang === "en" ? "العربية" : "English"}
          </button>
        </div>
        <Card>
          <div className="mb-4">
            <div className="text-lg font-semibold">{t("welcome_back")}</div>
            <div className="text-sm text-muted-foreground">{t("sign_in_prompt")}</div>
          </div>
          {search.installed === "1" && (
            <div className="mb-4 rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success flex items-center gap-2">
              <CheckCircle2 size={16} />
              {t("install_success")}
            </div>
          )}
          <form
            className="space-y-3"
            onSubmit={(e) => { e.preventDefault(); setErr(null); mut.mutate({ username: u, password: p }); }}
          >
            <Field label={t("username")}>
              <Input value={u} onChange={(e) => setU(e.target.value)} autoFocus required />
            </Field>
            <Field label={t("password")}>
              <Input type="password" value={p} onChange={(e) => setP(e.target.value)} required />
            </Field>
            {err && (
              <div className="text-sm text-destructive">
                {err === "Invalid credentials" ? t("invalid_credentials") : err}
              </div>
            )}
            <Button type="submit" disabled={mut.isPending} className="w-full">
              {mut.isPending && <Loader2 size={16} className="animate-spin" />}
              {t("login")}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
