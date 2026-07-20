import { NATIONALITIES } from "@/lib/nationalities";
import { useI18n } from "@/lib/i18n";
import { Combobox, Field, Input, Select, Textarea, Button } from "@/components/ui-kit";
import { EmiratesIdScanner, type EmiratesIdScanResult } from "@/components/patients/EmiratesIdScanner";
import { useState } from "react";

export type Patient = {
  id: number;
  file_no: string;
  full_name: string;
  full_name_ar?: string | null;
  gender?: string | null;
  dob?: string | null;
  phone?: string | null;
  email?: string | null;
  emirates_id?: string | null;
  nationality?: string | null;
  address?: string | null;
  medical_notes?: string | null;
  insurance_provider?: string | null;
  insurance_no?: string | null;
  allergies?: string | null;
  chronic_conditions?: string | null;
  medications?: string | null;
  blood_type?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  occupation?: string | null;
  marital_status?: string | null;
  preferred_language?: string | null;
  referring_doctor?: string | null;
  family_head_id?: number | null;
};

export function formatDateInput(v?: string | null) {
  if (!v) return "";
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function SectionTitle({ children }: { children: string }) {
  return (
    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground pt-2 border-t first:border-t-0 first:pt-0">
      {children}
    </div>
  );
}

export function PatientForm({
  patient,
  insuranceOptions,
  onSubmit,
  onCancel,
  pending,
}: {
  patient?: Patient | null;
  insuranceOptions: { value: string; label: string }[];
  onSubmit: (data: Record<string, unknown>) => void;
  onCancel: () => void;
  pending: boolean;
}) {
  const { t } = useI18n();
  const [scanPrefill, setScanPrefill] = useState<EmiratesIdScanResult>({});
  const merged: Patient | null | undefined = patient
    ? { ...patient, ...scanPrefill, emirates_id: scanPrefill.emirates_id ?? patient.emirates_id }
  : Object.keys(scanPrefill).length ? ({ id: 0, file_no: "", full_name: "", ...scanPrefill } as Patient) : patient;

  const formKey = `${merged?.id ?? "new"}-${scanPrefill.emirates_id ?? ""}`;

  return (
    <form
      key={formKey}
      className="grid grid-cols-1 gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const obj = Object.fromEntries(fd.entries()) as Record<string, unknown>;
        if (patient?.id) obj.id = patient.id;
        onSubmit(obj);
      }}
    >
      <SectionTitle>{t("personal_info")}</SectionTitle>
      <Field label={t("full_name")}><Input name="full_name" required defaultValue={merged?.full_name ?? ""} /></Field>
      <Field label={t("full_name_ar")}><Input name="full_name_ar" dir="rtl" defaultValue={merged?.full_name_ar ?? ""} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("gender")}>
          <Select name="gender" defaultValue={merged?.gender ?? "other"}>
            <option value="male">{t("male")}</option>
            <option value="female">{t("female")}</option>
            <option value="other">{t("other")}</option>
          </Select>
        </Field>
        <Field label={t("dob")}><Input type="date" name="dob" defaultValue={formatDateInput(merged?.dob)} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("marital_status")}>
          <Select name="marital_status" defaultValue={patient?.marital_status ?? "other"}>
            <option value="single">{t("single")}</option>
            <option value="married">{t("married")}</option>
            <option value="divorced">{t("divorced")}</option>
            <option value="widowed">{t("widowed")}</option>
            <option value="other">{t("other")}</option>
          </Select>
        </Field>
        <Field label={t("blood_type")}>
          <Select name="blood_type" defaultValue={patient?.blood_type ?? ""}>
            <option value="">—</option>
            <option value="A+">A+</option>
            <option value="A-">A-</option>
            <option value="B+">B+</option>
            <option value="B-">B-</option>
            <option value="AB+">AB+</option>
            <option value="AB-">AB-</option>
            <option value="O+">O+</option>
            <option value="O-">O-</option>
          </Select>
        </Field>
      </div>
      <Field label={t("occupation")}><Input name="occupation" defaultValue={patient?.occupation ?? ""} /></Field>
      <Field label={t("nationality")}>
        <Combobox
          name="nationality"
          options={NATIONALITIES}
          defaultValue={merged?.nationality ?? ""}
          placeholder={t("search_nationality")}
          allowCustom
        />
      </Field>
      <Field label={t("preferred_language")}>
        <Select name="preferred_language" defaultValue={patient?.preferred_language ?? ""}>
          <option value="">—</option>
          <option value="ar">{t("lang_arabic")}</option>
          <option value="en">{t("lang_english")}</option>
          <option value="ur">{t("lang_urdu")}</option>
          <option value="hi">{t("lang_hindi")}</option>
          <option value="other">{t("other")}</option>
        </Select>
      </Field>

      <SectionTitle>{t("contact_info")}</SectionTitle>
      <EmiratesIdScanner
        patientId={patient?.id}
        onParsed={(fields) => setScanPrefill((prev) => ({ ...prev, ...fields }))}
      />
      <Field label={t("phone")}><Input name="phone" defaultValue={merged?.phone ?? ""} /></Field>
      <Field label={t("email")}><Input type="email" name="email" defaultValue={merged?.email ?? ""} /></Field>
      <Field label={t("emirates_id")}><Input name="emirates_id" defaultValue={merged?.emirates_id ?? ""} /></Field>
      <Field label={t("address")}><Textarea name="address" rows={2} defaultValue={patient?.address ?? ""} /></Field>
      <Field label={t("emergency_contact_name")}><Input name="emergency_contact_name" defaultValue={patient?.emergency_contact_name ?? ""} /></Field>
      <Field label={t("emergency_contact_phone")}><Input name="emergency_contact_phone" defaultValue={patient?.emergency_contact_phone ?? ""} /></Field>

      <SectionTitle>{t("insurance_info")}</SectionTitle>
      <Field label={t("insurance_provider")}>
        <Combobox
          name="insurance_provider"
          options={insuranceOptions}
          defaultValue={patient?.insurance_provider ?? ""}
          placeholder={t("search_insurance")}
          allowCustom
        />
      </Field>
      <Field label={t("insurance_no")}><Input name="insurance_no" defaultValue={patient?.insurance_no ?? ""} /></Field>
      <Field label={t("referring_doctor")}><Input name="referring_doctor" defaultValue={patient?.referring_doctor ?? ""} /></Field>

      <SectionTitle>{t("medical_history")}</SectionTitle>
      <Field label={t("allergies")}><Textarea name="allergies" rows={2} placeholder={t("allergies_placeholder")} defaultValue={patient?.allergies ?? ""} /></Field>
      <Field label={t("chronic_conditions")}><Textarea name="chronic_conditions" rows={2} placeholder={t("chronic_conditions_placeholder")} defaultValue={patient?.chronic_conditions ?? ""} /></Field>
      <Field label={t("medications")}><Textarea name="medications" rows={2} placeholder={t("medications_placeholder")} defaultValue={patient?.medications ?? ""} /></Field>
      <Field label={t("medical_notes")}><Textarea name="medical_notes" rows={3} defaultValue={patient?.medical_notes ?? ""} /></Field>

      <div className="flex justify-end gap-2 pt-2 sticky bottom-0 bg-card pb-1">
        <Button type="button" variant="secondary" onClick={onCancel}>{t("cancel")}</Button>
        <Button type="submit" disabled={pending}>{t("save")}</Button>
      </div>
    </form>
  );
}
