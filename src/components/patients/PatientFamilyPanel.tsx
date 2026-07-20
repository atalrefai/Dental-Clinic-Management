import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { linkPatientFamily, searchPatients, unlinkPatientFamily } from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, EmptyState, Input, SidePanel } from "@/components/ui-kit";
import { Crown, Link2, Search, Unlink, Users } from "lucide-react";

type FamilyMember = {
  id: number;
  file_no: string;
  full_name: string;
  full_name_ar: string | null;
  phone: string | null;
  gender: string;
  is_head: number;
};

export function PatientFamilyPanel({
  patientId,
  familyHeadId,
  members,
}: {
  patientId: number;
  familyHeadId: number;
  members: FamilyMember[];
}) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const searchFn = useServerFn(searchPatients);
  const linkFn = useServerFn(linkPatientFamily);
  const unlinkFn = useServerFn(unlinkPatientFamily);

  const [linkOpen, setLinkOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");

  const { data: searchResults, isFetching } = useQuery({
    queryKey: ["family-link-search", searchQ, patientId],
    queryFn: () => searchFn({ data: { q: searchQ || null, page: 1, page_size: 20, exclude_family_of: patientId } }),
    enabled: linkOpen && searchQ.trim().length >= 2,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["patient-profile", patientId] });

  const linkMut = useMutation({
    mutationFn: (memberId: number) =>
      linkFn({ data: { patient_id: memberId, head_patient_id: familyHeadId } }),
    onSuccess: () => { invalidate(); setLinkOpen(false); setSearchQ(""); },
  });

  const unlinkMut = useMutation({
    mutationFn: () => unlinkFn({ data: { patient_id: patientId } }),
    onSuccess: invalidate,
  });

  const head = members.find((m) => Number(m.is_head) === 1) ?? members[0];
  const isHead = head?.id === patientId;
  const canUnlink = !isHead && members.length > 1;

  return (
    <Card>
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Users size={18} className="text-primary" />
          {t("family_members")}
        </h3>
        <Button variant="secondary" onClick={() => setLinkOpen(true)}>
          <Link2 size={14} /> {t("link_family_member")}
        </Button>
      </div>

      {members.length <= 1 ? (
        <EmptyState label={t("no_family_members")} />
      ) : (
        <ul className="space-y-2">
          {members.map((m) => (
            <li
              key={m.id}
              className="flex items-center justify-between gap-3 rounded-lg border p-3 bg-muted/20"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link
                    to="/patients/$id"
                    params={{ id: String(m.id) }}
                    className="font-medium text-sm text-primary hover:underline truncate"
                  >
                    {m.full_name}
                  </Link>
                  {Number(m.is_head) === 1 && (
                    <Badge tone="warning">
                      <span className="inline-flex items-center gap-1">
                        <Crown size={10} /> {t("family_head")}
                      </span>
                    </Badge>
                  )}
                  <Badge tone="info">{m.file_no}</Badge>
                </div>
                {m.phone && <div className="text-xs text-muted-foreground mt-0.5">{m.phone}</div>}
              </div>
              {m.id === patientId && canUnlink && (
                <Button
                  variant="ghost"
                  disabled={unlinkMut.isPending}
                  onClick={() => unlinkMut.mutate()}
                >
                  <Unlink size={14} /> {t("unlink_family")}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <SidePanel open={linkOpen} onClose={() => setLinkOpen(false)} title={t("link_family_member")}>
        <p className="text-sm text-muted-foreground mb-3">{t("link_family_hint")}</p>
        <div className="relative mb-3">
          <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="ps-9"
            placeholder={t("search_patients")}
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />
        </div>
        {isFetching && <p className="text-sm text-muted-foreground">{t("loading")}…</p>}
        <ul className="space-y-2 max-h-80 overflow-y-auto">
          {(searchResults?.rows ?? []).map((row: Record<string, unknown>) => (
            <li key={String(row.id)}>
              <button
                type="button"
                className="w-full text-start rounded-lg border p-3 hover:bg-muted/40 transition-colors"
                onClick={() => linkMut.mutate(Number(row.id))}
                disabled={linkMut.isPending}
              >
                <div className="font-medium text-sm">{String(row.full_name)}</div>
                <div className="text-xs text-muted-foreground">{String(row.file_no)} · {String(row.phone ?? "—")}</div>
              </button>
            </li>
          ))}
        </ul>
        {searchQ.length >= 2 && !isFetching && !(searchResults?.rows?.length) && (
          <EmptyState label={t("no_data")} />
        )}
      </SidePanel>
    </Card>
  );
}
