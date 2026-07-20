import { createFileRoute, Outlet } from "@tanstack/react-router";

/** Layout so `/claims` (index) and `/claims/pack/$id` (claim pack) can both render. */
export const Route = createFileRoute("/_app/claims")({
  component: () => <Outlet />,
});
