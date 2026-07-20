import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { parseEmiratesIdText, saveEmiratesIdScanMeta } from "@/lib/dcms.functions";
import { isValidEmiratesId, normalizeEmiratesId } from "@/lib/emirates-id";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Field, Input } from "@/components/ui-kit";
import { CreditCard, ScanLine, Upload } from "lucide-react";

export type EmiratesIdScanResult = {
  emirates_id?: string;
  dob?: string;
  nationality?: string;
};

type Props = {
  patientId?: number;
  onParsed: (fields: EmiratesIdScanResult) => void;
};

export function EmiratesIdScanner({ patientId, onParsed }: Props) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const parseFn = useServerFn(parseEmiratesIdText);
  const saveMetaFn = useServerFn(saveEmiratesIdScanMeta);

  const [preview, setPreview] = useState<string | null>(null);
  const [manualText, setManualText] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const parseMut = useMutation({
    mutationFn: (text: string) => parseFn({ data: { text } }),
    onSuccess: (res) => {
      if (res.ok) {
        onParsed(res.fields);
        setMessage(t("eid_scan_success"));
        setManualText(res.fields.emirates_id);
      } else {
        setMessage(t("eid_scan_invalid"));
      }
    },
  });

  const saveMut = useMutation({
    mutationFn: (payload: { filename: string; parsed_text?: string }) =>
      saveMetaFn({
        data: {
          patient_id: patientId ?? null,
          filename: payload.filename,
          parsed_text: payload.parsed_text ?? null,
        },
      }),
    onSuccess: (res) => {
      if (res.fields) onParsed(res.fields);
    },
  });

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setMessage(t("eid_scan_image_only"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setPreview(dataUrl);
      saveMut.mutate({ filename: file.name, parsed_text: manualText || undefined });
      setMessage(t("eid_scan_uploaded"));
    };
    reader.readAsDataURL(file);
  };

  const handleParse = () => {
    const text = manualText.trim();
    if (!text) return;
    if (isValidEmiratesId(text)) {
      parseMut.mutate(normalizeEmiratesId(text));
    } else {
      parseMut.mutate(text);
    }
  };

  return (
    <div className="rounded-lg border border-dashed border-primary/30 bg-primary/5 p-4 space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <ScanLine size={18} className="text-primary" />
        {t("eid_scanner_title")}
        <Badge tone="info">{t("eid_ocr_ready")}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">{t("eid_scanner_desc")}</p>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}>
          <Upload size={14} /> {t("eid_upload_id")}
        </Button>
      </div>

      {preview && (
        <div className="rounded-md border overflow-hidden max-w-xs">
          <img src={preview} alt="Emirates ID" className="w-full h-auto object-contain max-h-40" />
        </div>
      )}

      <Field label={t("emirates_id")}>
        <div className="flex gap-2">
          <Input
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="784-1990-1234567-1"
            className="font-mono"
          />
          <Button type="button" onClick={handleParse} disabled={parseMut.isPending}>
            <CreditCard size={14} /> {t("eid_parse")}
          </Button>
        </div>
      </Field>

      {message && <p className="text-xs text-muted-foreground">{message}</p>}
    </div>
  );
}
