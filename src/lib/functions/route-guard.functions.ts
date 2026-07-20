import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Server RPC wrapper — safe to import from route beforeLoad. */
export const checkAppRouteAccess = createServerFn({ method: "GET" })
  .validator(z.object({ pathname: z.string() }))
  .handler(async ({ data }) => {
    const { evaluateAppRoute } = await import("../route-guard.server");
    return evaluateAppRoute(data.pathname);
  });
