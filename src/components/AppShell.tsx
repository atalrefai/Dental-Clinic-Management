import { Link, useRouterState, useNavigate, useSearch, type LinkProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { PageHelpButton, PageHelpPanel } from "@/components/help/PageHelpPanel";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";
import { useBranding } from "@/lib/use-branding";
import { SidebarBrandHeader } from "@/components/SidebarBrandHeader";
import { currentUser, getMyPageAccess, logout } from "@/lib/dcms.functions";
import { APP_PAGES, defaultRolesForPage, type PageKey, type SystemRole } from "@/lib/page-access";
import {
  LayoutDashboard, Users, Calendar, Receipt, Package, Truck,
  UserCog, Wallet, Settings, Languages, Activity,
  FileText, ShieldCheck, LogOut, Loader2, History, Bell, CalendarClock, BriefcaseBusiness, CircleHelp,
} from "lucide-react";

export function AppShell({ children }: { children: ReactNode }) {
  const { t, lang, toggle, dir } = useI18n();
  const { name: appName, tagline: appTagline, logoDataUrl } = useBranding();
  const state = useRouterState();
  const nav = useNavigate();
  const qc = useQueryClient();
  const path = state.location.pathname;
  const search = useSearch({ strict: false }) as { denied?: string };
  const [helpOpen, setHelpOpen] = useState(false);

  const getUser = useServerFn(currentUser);
  const getAccess = useServerFn(getMyPageAccess);
  const doLogout = useServerFn(logout);
  const { data: user, isLoading } = useQuery({
    queryKey: ["currentUser"],
    queryFn: () => getUser(),
    staleTime: 60_000,
  });
  const { data: allowedPages } = useQuery({
    queryKey: ["my-page-access"],
    queryFn: () => getAccess(),
    enabled: !!user,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!isLoading && !user) nav({ to: "/login" });
  }, [isLoading, user, nav]);

  useEffect(() => {
    if (search?.denied) {
      toast.error(t("access_denied"));
      nav({ to: "/dashboard", search: {}, replace: true });
    }
  }, [search?.denied, nav, t]);

  useEffect(() => {
    setHelpOpen(false);
  }, [path]);

  if (isLoading) {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!user) return null;

  const role = user.role as SystemRole;
  const iconByKey: Record<PageKey, ReactNode> = {
    dashboard: <LayoutDashboard size={18} />,
    patients: <Users size={18} />,
    appointments: <Calendar size={18} />,
    "doctors-schedule": <CalendarClock size={18} />,
    treatments: <Activity size={18} />,
    invoices: <Receipt size={18} />,
    claims: <ShieldCheck size={18} />,
    inventory: <Package size={18} />,
    suppliers: <Truck size={18} />,
    hr: <BriefcaseBusiness size={18} />,
    employees: <UserCog size={18} />,
    payroll: <Wallet size={18} />,
    reports: <FileText size={18} />,
    audit: <History size={18} />,
    notifications: <Bell size={18} />,
    setup: <Settings size={18} />,
  };

  const fallbackPages = APP_PAGES
    .filter((p) => defaultRolesForPage(p).includes(role))
    .map((p) => p.key);
  const allowed = new Set((allowedPages as PageKey[] | undefined) ?? fallbackPages);
  const nav_ = APP_PAGES
    .filter((p) => allowed.has(p.key))
    .map((p) => ({
      to: p.path as LinkProps["to"],
      label: t(p.labelKey),
      icon: iconByKey[p.key],
      key: p.key,
    }));

  const title = nav_.find((n) => path === n.to || path.startsWith(String(n.to) + "/"))?.label ?? t("dashboard");

  return (
    <div dir={dir} className="h-svh overflow-hidden bg-background text-foreground flex">
      <aside className="w-64 shrink-0 bg-sidebar text-sidebar-foreground flex flex-col print:hidden">
        <div className="px-5 py-5 border-b border-white/10">
          <SidebarBrandHeader
            name={appName}
            tagline={appTagline}
            logoDataUrl={logoDataUrl}
            variant="sidebar"
          />
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {nav_.map((n) => {
            const active = path === n.to || path.startsWith(String(n.to) + "/");
            return (
              <Link
                key={n.key}
                to={n.to}
                className={
                  "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors " +
                  (active
                    ? "bg-white/15 text-white font-medium"
                    : "text-white/75 hover:bg-white/10 hover:text-white")
                }
              >
                {n.icon}
                <span>{n.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="px-4 py-3 border-t border-white/10 text-[11px] text-white/60">
          DCMS · v1.0 · UAE
        </div>
      </aside>

      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        <header className="h-14 shrink-0 border-b bg-card flex items-center justify-between px-6 print:hidden">
          <h1 className="text-base font-semibold">{title}</h1>
          <div className="flex items-center gap-2">
            <div className="text-xs text-muted-foreground hidden sm:block">
              {user.full_name} · <span className="capitalize">{user.role}</span>
            </div>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-accent transition-colors"
              title={t("help_open")}
            >
              <CircleHelp size={14} />
              {t("help")}
            </button>
            <button
              onClick={toggle}
              className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-accent transition-colors"
              title="Toggle language"
            >
              <Languages size={14} />
              {lang === "en" ? "العربية" : "English"}
            </button>
            <button
              onClick={async () => { await doLogout(); qc.clear(); nav({ to: "/login" }); }}
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-accent transition-colors"
            >
              <LogOut size={14} /> {t("logout")}
            </button>
          </div>
        </header>
        <main className="flex-1 min-h-0 overflow-y-auto p-6">{children}</main>
      </div>

      <PageHelpButton onClick={() => setHelpOpen(true)} />
      <PageHelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} pathname={path} />
    </div>
  );
}
