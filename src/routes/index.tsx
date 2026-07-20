import { createFileRoute, redirect } from "@tanstack/react-router";
import { getInstallStatusFn } from "@/lib/functions/install.functions";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    const status = await getInstallStatusFn();
    if (status.needsInstall) {
      throw redirect({ to: "/install" });
    }
    throw redirect({ to: "/dashboard" });
  },
});
