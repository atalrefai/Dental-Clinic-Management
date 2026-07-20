import { createFileRoute, Outlet } from "@tanstack/react-router";

/** Layout so `/patients` (index) and `/patients/$id` (profile) can both render. */
export const Route = createFileRoute("/_app/patients")({
  component: () => <Outlet />,
});
