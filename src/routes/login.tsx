import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { login } from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { useBranding } from "@/lib/use-branding";
import { SidebarBrandHeader } from "@/components/SidebarBrandHeader";
import { Button, Card, Field, Input } from "@/components/ui-kit";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/login")({ component: LoginPage });

function LoginPage() {
  const { t, lang, toggle, dir } = useI18n();
  const { name: appName, tagline: appTagline, logoDataUrl } = useBranding();
  const nav = useNavigate();
  const qc = useQueryClient();
  const doLogin = useServerFn(login);
  const [u, setU] = useState("admin");
  const [p, setP] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: (d: { username: string; password: string }) => doLogin({ data: d }),
    onSuccess: async (res) => {
      if (!res.ok) { setErr(res.error); return; }
      await qc.invalidateQueries({ queryKey: ["currentUser"] });
      nav({ to: "/dashboard" });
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
          <div className="mt-4 text-[11px] text-muted-foreground text-center">
            admin / admin123
          </div>
        </Card>
      </div>
    </div>
  );
}
