import { createFileRoute } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import { PageHeader } from "@/components/ui-kit";
import { OverviewTab } from "@/components/hr/OverviewTab";
import { EmployeesTab } from "@/components/hr/EmployeesTab";
import { OrgStructureTab } from "@/components/hr/OrgStructureTab";
import { LeaveTab } from "@/components/hr/LeaveTab";
import { AttendanceTab } from "@/components/hr/AttendanceTab";
import { DocumentsTab } from "@/components/hr/DocumentsTab";
import { UsersTab } from "@/components/hr/UsersTab";
import { PagesAccessTab } from "@/components/hr/PagesAccessTab";
import type { HrTab } from "@/components/hr/types";

export const Route = createFileRoute("/_app/employees")({
  validateSearch: (s: Record<string, unknown>): { tab: HrTab } => {
    const allowed: HrTab[] = [
      "overview", "employees", "org", "leave", "attendance", "documents", "users", "pages",
    ];
    const tab = allowed.includes(s.tab as HrTab) ? (s.tab as HrTab) : "overview";
    return { tab };
  },
  component: Page,
});

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
        active
          ? "border-primary text-primary"
          : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function Page() {
  const { t } = useI18n();
  const navigate = Route.useNavigate();
  const { tab } = Route.useSearch();
  const setTab = (next: HrTab) => navigate({ search: { tab: next }, resetScroll: false });

  const tabs: { id: HrTab; label: string }[] = [
    { id: "overview", label: t("hr_overview") },
    { id: "employees", label: t("employees") },
    { id: "org", label: t("hr_org_structure") },
    { id: "leave", label: t("hr_leave") },
    { id: "attendance", label: t("hr_attendance") },
    { id: "documents", label: t("hr_documents") },
    { id: "users", label: t("users") },
    { id: "pages", label: t("pages_access") },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={t("employees_access")} />
      <div className="flex gap-1 border-b overflow-x-auto overflow-y-hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tb) => (
          <TabBtn key={tb.id} active={tab === tb.id} onClick={() => setTab(tb.id)}>
            {tb.label}
          </TabBtn>
        ))}
      </div>
      {tab === "overview" && <OverviewTab onNavigate={setTab} />}
      {tab === "employees" && <EmployeesTab />}
      {tab === "org" && <OrgStructureTab />}
      {tab === "leave" && <LeaveTab />}
      {tab === "attendance" && <AttendanceTab />}
      {tab === "documents" && <DocumentsTab />}
      {tab === "users" && <UsersTab />}
      {tab === "pages" && <PagesAccessTab />}
    </div>
  );
}
