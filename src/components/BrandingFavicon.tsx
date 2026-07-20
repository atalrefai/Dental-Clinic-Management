import { useEffect } from "react";
import { setBrandingFavicon } from "@/lib/branding-favicon-dom";
import { useBranding } from "@/lib/use-branding";

/** Keeps the browser tab icon in sync with saved application branding. */
export function BrandingFavicon() {
  const { logoDataUrl, data } = useBranding();

  useEffect(() => {
    if (logoDataUrl) {
      setBrandingFavicon(logoDataUrl, data?.logo_mime);
      return;
    }
    setBrandingFavicon("/favicon.ico");
  }, [logoDataUrl, data?.logo_mime]);

  return null;
}
