import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { checkAppRouteAccess } from "@/lib/functions/route-guard.functions";
import { getInstallStatusFn } from "@/lib/functions/install.functions";

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ location }) => {
    const installStatus = await getInstallStatusFn();
    if (installStatus.needsInstall) {
      throw redirect({ to: "/install" });
    }
    const result = await checkAppRouteAccess({ data: { pathname: location.pathname } });
    if (result.allowed) return;
    if (result.reason === "forbidden") {
      throw redirect({ to: "/dashboard", search: { denied: result.pageKey } });
    }
    throw redirect({ to: "/login", search: { redirect: location.pathname } });
  },
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
