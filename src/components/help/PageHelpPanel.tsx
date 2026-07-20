import { Link } from "@tanstack/react-router";
import {
  BookOpen, Lightbulb, AlertTriangle, XCircle, Link2, List, MousePointerClick,
  Target, Layers, MapPin, Workflow, ImageIcon,
} from "lucide-react";
import { SidePanel } from "@/components/ui-kit";
import { HelpIllustration } from "@/components/help/HelpIllustrations";
import { resolveHelpDoc } from "@/lib/help/page-help-content";
import { pick } from "@/lib/help/help-utils";
import type { HelpLocaleText, HelpTipItem, PageHelpDoc } from "@/lib/help/page-help.types";
import { useI18n } from "@/lib/i18n";
import type { Lang } from "@/lib/translations";

function SectionBlock({
  icon,
  title,
  children,
  id,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="space-y-3 scroll-mt-4">
      <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground border-b pb-2">
        {icon}
        {title}
      </h4>
      <div className="text-sm text-muted-foreground leading-relaxed">{children}</div>
    </section>
  );
}

function TipIcon({ type }: { type: HelpTipItem["type"] }) {
  if (type === "warning") return <AlertTriangle size={14} className="text-warning shrink-0 mt-0.5" />;
  if (type === "error") return <XCircle size={14} className="text-destructive shrink-0 mt-0.5" />;
  return <Lightbulb size={14} className="text-primary shrink-0 mt-0.5" />;
}

function FieldCard({ f, lang }: { f: NonNullable<PageHelpDoc["fields"]>[0]; lang: Lang }) {
  return (
    <li className="rounded-lg border p-3.5 bg-card shadow-sm space-y-1.5">
      <div className="flex items-start gap-2">
        {f.callout ? (
          <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
            {f.callout}
          </span>
        ) : null}
        <div className="font-medium text-foreground text-sm">{pick(f.name, lang)}</div>
      </div>
      <p className="text-sm leading-relaxed">{pick(f.description, lang)}</p>
      {f.location ? (
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <MapPin size={12} className="shrink-0 mt-0.5" />
          <span><strong className="text-foreground/80">{lang === "ar" ? "الموقع: " : "Location: "}</strong>{pick(f.location, lang)}</span>
        </p>
      ) : null}
      {f.example ? (
        <p className="text-xs rounded-md bg-muted/40 px-2 py-1.5 border border-dashed">
          <strong className="text-foreground/80">{lang === "ar" ? "مثال: " : "Example: "}</strong>
          {pick(f.example, lang)}
        </p>
      ) : null}
    </li>
  );
}

function ActionCard({ a, lang }: { a: NonNullable<PageHelpDoc["actions"]>[0]; lang: Lang }) {
  return (
    <li className="rounded-lg border p-3.5 bg-card shadow-sm space-y-1.5">
      <div className="flex items-start gap-2">
        {a.callout ? (
          <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
            {a.callout}
          </span>
        ) : null}
        <div className="font-medium text-foreground text-sm">{pick(a.label, lang)}</div>
      </div>
      <p className="text-sm leading-relaxed">{pick(a.description, lang)}</p>
      {a.location ? (
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <MapPin size={12} className="shrink-0 mt-0.5" />
          {pick(a.location, lang)}
        </p>
      ) : null}
      {a.steps && a.steps.length > 0 ? (
        <ol className="list-decimal ps-4 text-xs space-y-1 mt-1">
          {a.steps.map((s, i) => (
            <li key={i}>{pick(s, lang)}</li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}

function HelpToc({ doc, lang, t }: { doc: PageHelpDoc; lang: Lang; t: (k: string) => string }) {
  const items: { id: string; label: string }[] = [
    { id: "help-purpose", label: t("help_purpose") },
    { id: "help-overview", label: t("help_overview") },
  ];
  if (doc.visuals?.length || doc.mockup) items.push({ id: "help-visuals", label: t("help_visual_guides") });
  if (doc.workflows?.length) items.push({ id: "help-workflows", label: t("help_workflows") });
  if (doc.fields?.length) items.push({ id: "help-fields", label: t("help_fields") });
  if (doc.actions?.length) items.push({ id: "help-actions", label: t("help_actions") });
  if (doc.examples?.length) items.push({ id: "help-examples", label: t("help_examples") });
  if (doc.tips?.length) items.push({ id: "help-tips", label: t("help_tips") });

  return (
    <nav className="rounded-lg border bg-muted/20 p-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">{t("help_toc")}</div>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="inline-block rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-accent transition-colors"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function HelpDocContent({ doc, lang, t }: { doc: PageHelpDoc; lang: Lang; t: (k: string) => string }) {
  const visuals = doc.visuals ?? (doc.mockup ? [{
    scene: doc.mockup,
    title: { en: "Page layout", ar: "تخطيط الصفحة" } as HelpLocaleText,
    description: { en: "Annotated overview of this screen.", ar: "نظرة عامة موضّحة لهذه الشاشة." } as HelpLocaleText,
  }] : []);

  return (
    <div className="space-y-7 pb-8">
      <HelpToc doc={doc} lang={lang} t={t} />

      <div id="help-purpose" className="rounded-lg border bg-primary/5 p-4 scroll-mt-4">
        <div className="flex items-start gap-2">
          <Target size={18} className="text-primary shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-primary mb-1">{t("help_purpose")}</div>
            <p className="text-sm leading-relaxed text-foreground">{pick(doc.purpose, lang)}</p>
          </div>
        </div>
      </div>

      <SectionBlock id="help-overview" icon={<BookOpen size={16} />} title={t("help_overview")}>
        <p className="text-foreground/90 whitespace-pre-line">{pick(doc.overview, lang)}</p>
      </SectionBlock>

      {visuals.length > 0 ? (
        <SectionBlock id="help-visuals" icon={<ImageIcon size={16} />} title={t("help_visual_guides")}>
          <div className="space-y-6">
            {visuals.map((v, i) => (
              <HelpIllustration
                key={`${v.scene}-${i}`}
                scene={v.scene}
                lang={lang}
                title={v.title}
                description={v.description}
              />
            ))}
          </div>
        </SectionBlock>
      ) : null}

      {doc.workflows && doc.workflows.length > 0 ? (
        <SectionBlock id="help-workflows" icon={<Workflow size={16} />} title={t("help_workflows")}>
          <div className="space-y-4">
            {doc.workflows.map((wf, i) => (
              <div key={i} className="rounded-lg border p-4 bg-card">
                <div className="font-medium text-foreground text-sm mb-1">{pick(wf.title, lang)}</div>
                {wf.description ? <p className="text-xs mb-3">{pick(wf.description, lang)}</p> : null}
                <div className="space-y-2">
                  {wf.steps.map((step, j) => (
                    <div key={j} className="flex gap-3 items-start">
                      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                        {j + 1}
                      </span>
                      <div>
                        <div className="text-sm font-medium text-foreground">{pick(step.label, lang)}</div>
                        <div className="text-xs mt-0.5">{pick(step.detail, lang)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </SectionBlock>
      ) : null}

      {doc.fields && doc.fields.length > 0 ? (
        <SectionBlock id="help-fields" icon={<List size={16} />} title={t("help_fields")}>
          <ul className="space-y-3">
            {doc.fields.map((f, i) => (
              <FieldCard key={i} f={f} lang={lang} />
            ))}
          </ul>
        </SectionBlock>
      ) : null}

      {doc.actions && doc.actions.length > 0 ? (
        <SectionBlock id="help-actions" icon={<MousePointerClick size={16} />} title={t("help_actions")}>
          <ul className="space-y-3">
            {doc.actions.map((a, i) => (
              <ActionCard key={i} a={a} lang={lang} />
            ))}
          </ul>
        </SectionBlock>
      ) : null}

      {doc.examples && doc.examples.length > 0 ? (
        <SectionBlock id="help-examples" icon={<Layers size={16} />} title={t("help_examples")}>
          <div className="space-y-4">
            {doc.examples.map((ex, i) => (
              <div key={i} className="rounded-lg border p-4 bg-card shadow-sm">
                <div className="font-medium text-foreground text-sm">{pick(ex.title, lang)}</div>
                {ex.context ? <p className="text-xs mt-1 italic">{pick(ex.context, lang)}</p> : null}
                <ol className="list-decimal ps-5 space-y-2 mt-3 text-sm">
                  {ex.steps.map((step, j) => (
                    <li key={j} className="leading-relaxed">{pick(step, lang)}</li>
                  ))}
                </ol>
                {ex.outcome ? (
                  <p className="mt-3 text-xs rounded-md bg-success/10 text-success border border-success/20 px-2 py-1.5">
                    <strong>{lang === "ar" ? "النتيجة: " : "Outcome: "}</strong>{pick(ex.outcome, lang)}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </SectionBlock>
      ) : null}

      {doc.tips && doc.tips.length > 0 ? (
        <SectionBlock id="help-tips" icon={<Lightbulb size={16} />} title={t("help_tips")}>
          <ul className="space-y-2.5">
            {doc.tips.map((tip, i) => (
              <li key={i} className="flex gap-2 rounded-lg border p-3.5 bg-card">
                <TipIcon type={tip.type} />
                <div>
                  {tip.title ? <div className="text-sm font-medium text-foreground mb-0.5">{pick(tip.title, lang)}</div> : null}
                  <span className="text-sm">{pick(tip.text, lang)}</span>
                </div>
              </li>
            ))}
          </ul>
        </SectionBlock>
      ) : null}

      {doc.related && doc.related.length > 0 ? (
        <SectionBlock icon={<Link2 size={16} />} title={t("help_related")}>
          <div className="space-y-2">
            {doc.related.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className="flex flex-col rounded-lg border px-3 py-2.5 hover:bg-accent transition-colors"
              >
                <span className="text-sm font-medium text-primary">{t(link.labelKey)}</span>
                {link.reason ? <span className="text-xs mt-0.5">{pick(link.reason, lang)}</span> : null}
              </Link>
            ))}
          </div>
        </SectionBlock>
      ) : null}
    </div>
  );
}

export function PageHelpPanel({
  open,
  onClose,
  pathname,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
}) {
  const { t, lang } = useI18n();
  const doc = resolveHelpDoc(pathname);

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title={pick(doc.title, lang)}
      subtitle={t("help_panel_subtitle")}
      widthClass="max-w-2xl"
      zClass="z-[60]"
    >
      <HelpDocContent doc={doc} lang={lang} t={t} />
    </SidePanel>
  );
}

export function PageHelpButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      className="fixed bottom-6 end-6 z-40 size-12 rounded-full bg-primary text-primary-foreground shadow-lg hover:scale-105 hover:shadow-xl transition-all flex items-center justify-center print:hidden ring-4 ring-primary/20"
      title={t("help_open")}
      aria-label={t("help_open")}
    >
      <span className="text-xl font-bold leading-none">?</span>
    </button>
  );
}
