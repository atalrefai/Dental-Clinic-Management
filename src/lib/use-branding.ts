import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getBrandingSettings } from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";

export function useBranding() {
  const { t, lang } = useI18n();
  const getFn = useServerFn(getBrandingSettings);
  const { data, isLoading } = useQuery({
    queryKey: ["branding-settings"],
    queryFn: () => getFn(),
    staleTime: 60_000,
    retry: false,
  });

  const name =
    (lang === "ar" ? data?.app_name_ar : data?.app_name_en)?.trim() ||
    t("app_name");
  const tagline =
    (lang === "ar" ? data?.app_tagline_ar : data?.app_tagline_en)?.trim() ||
    t("app_tagline");
  const logoDataUrl =
    data?.logo_mime && data?.logo_base64
      ? `data:${data.logo_mime};base64,${data.logo_base64}`
      : null;

  return { name, tagline, logoDataUrl, data, isLoading };
}
