import { createFileRoute, Outlet } from "@tanstack/react-router";

/** Layout so `/invoices` (index) and `/invoices/$id` (detail) can both render. */
export const Route = createFileRoute("/_app/invoices")({
  component: () => <Outlet />,
});
