import { Stethoscope } from "lucide-react";

type Variant = "sidebar" | "login";

export function SidebarBrandHeader({
  name,
  tagline,
  logoDataUrl,
  variant = "sidebar",
}: {
  name: string;
  tagline: string;
  logoDataUrl?: string | null;
  variant?: Variant;
}) {
  const iconBoxClass =
    variant === "sidebar"
      ? "size-9 rounded-lg bg-white/10 grid place-items-center shrink-0 overflow-hidden"
      : "size-10 rounded-lg bg-primary text-primary-foreground grid place-items-center shrink-0 overflow-hidden";

  const nameClass =
    variant === "sidebar"
      ? "text-sm font-semibold leading-tight truncate"
      : "text-base font-semibold leading-tight truncate";

  const taglineClass =
    variant === "sidebar"
      ? "text-[11px] opacity-70 truncate"
      : "text-xs text-muted-foreground truncate";

  const iconSize = variant === "sidebar" ? 20 : 22;

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className={iconBoxClass}>
        {logoDataUrl ? (
          <img src={logoDataUrl} alt="" className="size-full object-contain p-0.5" />
        ) : (
          <Stethoscope size={iconSize} />
        )}
      </div>
      <div className="min-w-0">
        <div className={nameClass}>{name}</div>
        <div className={taglineClass}>{tagline}</div>
      </div>
    </div>
  );
}
