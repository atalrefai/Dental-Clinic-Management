import { createFileRoute, redirect } from "@tanstack/react-router";

/** Users & Roles moved into Employees & Access section. */
export const Route = createFileRoute("/_app/users")({
  beforeLoad: () => {
    throw redirect({ to: "/employees", search: { tab: "users" } });
  },
  component: () => null,
});
