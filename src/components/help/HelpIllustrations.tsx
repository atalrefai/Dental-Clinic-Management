import type { Lang } from "@/lib/translations";
import type { HelpLocaleText } from "@/lib/help/page-help.types";
import { pick } from "@/lib/help/help-utils";

export type CalloutItem = {
  n: number;
  label: HelpLocaleText;
  description?: HelpLocaleText;
};

function Badge({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground shadow ring-2 ring-background ${className}`}>
      {n}
    </span>
  );
}

function Shell({
  lang,
  title,
  callouts,
  children,
}: {
  lang: Lang;
  title?: string;
  callouts: CalloutItem[];
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-muted/50 px-3 py-2">
        <div className="flex gap-1">
          <div className="size-2 rounded-full bg-destructive/70" />
          <div className="size-2 rounded-full bg-warning/70" />
          <div className="size-2 rounded-full bg-success/70" />
        </div>
        <span className="text-[10px] text-muted-foreground font-medium truncate">{title ?? "DCMS"}</span>
      </div>
      <div className="p-3 bg-gradient-to-b from-muted/15 to-background">{children}</div>
      {callouts.length > 0 ? (
        <div className="border-t bg-muted/20 px-3 py-2.5 space-y-1.5">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
            {lang === "ar" ? "دليل العناصر" : "Element guide"}
          </div>
          {callouts.map((c) => (
            <div key={c.n} className="flex gap-2 text-[11px] leading-snug">
              <Badge n={c.n} className="mt-0.5" />
              <div>
                <span className="font-semibold text-foreground">{pick(c.label, lang)}</span>
                {c.description ? (
                  <span className="text-muted-foreground"> — {pick(c.description, lang)}</span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function MiniSidebar({ lang, active }: { lang: Lang; active?: string }) {
  const items = lang === "ar"
    ? ["لوحة التحكم", "المرضى", "المواعيد", "الفواتير"]
    : ["Dashboard", "Patients", "Appointments", "Invoices"];
  return (
    <div className="w-14 shrink-0 rounded-md bg-sidebar p-1 space-y-0.5">
      {items.map((item) => (
        <div
          key={item}
          className={`rounded px-1 py-0.5 text-[6px] text-white/80 truncate ${item === active || (lang === "ar" ? item === "لوحة التحكم" : item === "Dashboard") && !active ? "bg-white/20 font-medium" : ""}`}
        >
          {item}
        </div>
      ))}
    </div>
  );
}

function SceneDashboard({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Welcome banner", ar: "شريط الترحيب" }, description: { en: "Your name, role subtitle, quick actions", ar: "اسمك ودورك وإجراءات سريعة" } },
    { n: 2, label: { en: "KPI cards", ar: "بطاقات المؤشرات" }, description: { en: "Click to open related module", ar: "انقر للانتقال للوحدة" } },
    { n: 3, label: { en: "Alert strip", ar: "شريط التنبيهات" }, description: { en: "Low stock, claims, leave, outstanding", ar: "مخزون، مطالبات، إجازات، مستحقات" } },
    { n: 4, label: { en: "Revenue chart", ar: "مخطط الإيرادات" }, description: { en: "Last 14 days collected", ar: "آخر 14 يوماً محصّل" } },
    { n: 5, label: { en: "Customize widgets", ar: "تخصيص الودجات" }, description: { en: "Toggle and reorder panels", ar: "إظهار/إخفاء وترتيب اللوحات" } },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "لوحة التحكم" : "Dashboard"} callouts={callouts}>
      <div className="flex gap-2">
        <MiniSidebar lang={lang} active={lang === "ar" ? "لوحة التحكم" : "Dashboard"} />
        <div className="flex-1 space-y-2 min-w-0">
          <div className="relative rounded-lg bg-gradient-to-r from-primary/80 to-primary/50 p-2 text-white">
            <Badge n={1} className="absolute -top-1 -end-1" />
            <div className="text-[8px] opacity-80">{lang === "ar" ? "مرحباً" : "Welcome"}</div>
            <div className="text-[10px] font-bold">Dr. Ahmed</div>
            <div className="flex gap-1 mt-1">
              <div className="rounded bg-white/20 px-1.5 py-0.5 text-[6px]">+ {lang === "ar" ? "مريض" : "Patient"}</div>
              <div className="rounded bg-white/20 px-1.5 py-0.5 text-[6px]">+ {lang === "ar" ? "موعد" : "Appt"}</div>
            </div>
            <Badge n={5} className="absolute top-1 end-1" />
          </div>
          <div className="relative grid grid-cols-4 gap-1">
            <Badge n={2} className="absolute -top-2 start-1 z-10" />
            {[lang === "ar" ? "مرضى" : "Patients", lang === "ar" ? "مواعيد" : "Appts", lang === "ar" ? "إيراد" : "Revenue", lang === "ar" ? "مستحق" : "Due"].map((l) => (
              <div key={l} className="rounded border bg-card p-1.5 text-center">
                <div className="text-[6px] text-muted-foreground">{l}</div>
                <div className="text-[10px] font-bold text-primary">128</div>
              </div>
            ))}
          </div>
          <div className="relative rounded border border-warning/30 bg-warning/5 p-1.5 flex gap-1 items-center">
            <Badge n={3} className="absolute -top-2 start-1" />
            <div className="size-3 rounded-full bg-warning/40" />
            <div className="text-[7px]">{lang === "ar" ? "3 أصناف منخفضة المخزون" : "3 low stock items"}</div>
          </div>
          <div className="relative rounded border p-1.5">
            <Badge n={4} className="absolute -top-2 end-1" />
            <div className="text-[7px] font-medium mb-1">{lang === "ar" ? "اتجاه الإيرادات" : "Revenue trend"}</div>
            <div className="flex items-end gap-px h-8">
              {[4, 6, 5, 8, 7, 9, 6].map((h, i) => (
                <div key={i} className="flex-1 rounded-t bg-primary/35" style={{ height: `${h * 10}%` }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function SceneAppointmentsCalendar({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Day / Week toggle", ar: "يوم / أسبوع" } },
    { n: 2, label: { en: "Dentist columns", ar: "أعمدة الأطباء" } },
    { n: 3, label: { en: "Time slots (30 min)", ar: "فترات 30 دقيقة" } },
    { n: 4, label: { en: "Appointment block", ar: "كتلة الموعد" }, description: { en: "Click to open details panel", ar: "انقر لفتح لوحة التفاصيل" } },
    { n: 5, label: { en: "Drag patient to slot", ar: "اسحب المريض للفترة" } },
    { n: 6, label: { en: "Calendar / Waitlist tabs", ar: "تبويب التقويم / الانتظار" } },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "المواعيد — التقويم" : "Appointments — Calendar"} callouts={callouts}>
      <div className="flex gap-1 mb-2">
        <Badge n={6} />
        <div className="rounded bg-primary/15 px-2 py-0.5 text-[7px] font-medium text-primary">{lang === "ar" ? "التقويم" : "Calendar"}</div>
        <div className="rounded px-2 py-0.5 text-[7px] text-muted-foreground">{lang === "ar" ? "الانتظار" : "Waitlist"}</div>
      </div>
      <div className="flex gap-1 mb-2 items-center">
        <Badge n={1} />
        <div className="rounded border px-1.5 py-0.5 text-[7px] bg-primary/10">{lang === "ar" ? "يوم" : "Day"}</div>
        <div className="rounded border px-1.5 py-0.5 text-[7px]">{lang === "ar" ? "أسبوع" : "Week"}</div>
        <div className="flex-1" />
        <div className="rounded bg-primary/20 px-2 py-0.5 text-[7px]">+ {lang === "ar" ? "موعد" : "Book"}</div>
      </div>
      <div className="grid grid-cols-[2rem_1fr_1fr] gap-px text-[6px]">
        <div className="space-y-3 pt-4">
          <Badge n={3} className="mb-1" />
          {["09:00", "09:30", "10:00"].map((t) => (
            <div key={t} className="text-muted-foreground">{t}</div>
          ))}
        </div>
        {["Dr. Sara", "Dr. Ali"].map((d, col) => (
          <div key={d} className="relative border-s ps-1">
            {col === 0 ? <Badge n={2} className="absolute -top-1 start-0" /> : null}
            <div className="text-[7px] font-medium mb-1 truncate">{d}</div>
            <div className="relative h-8 rounded border border-sky-500/40 bg-sky-500/15 p-0.5 mb-3">
              {col === 0 ? <Badge n={4} className="absolute -top-1 -end-1 scale-75" /> : null}
              <div className="text-[6px] font-medium">Ahmad K.</div>
              <div className="text-[5px] text-muted-foreground">{lang === "ar" ? "فحص" : "Checkup"}</div>
            </div>
            <div className="h-6 rounded border border-dashed border-primary/30 bg-primary/5 flex items-center justify-center text-[5px] text-primary">
              {col === 1 ? <><Badge n={5} className="scale-75 me-0.5" />{lang === "ar" ? "إفلات هنا" : "Drop here"}</> : null}
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function SceneAppointmentsBook({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Patient search", ar: "بحث المريض" }, description: { en: "Autocomplete by name, file no, phone", ar: "إكمال تلقائي بالاسم أو الملف أو الهاتف" } },
    { n: 2, label: { en: "Dentist", ar: "الطبيب" }, description: { en: "Conflict check runs automatically", ar: "فحص التعارض تلقائياً" } },
    { n: 3, label: { en: "Date & time", ar: "التاريخ والوقت" } },
    { n: 4, label: { en: "Duration presets", ar: "مدة مسبقة" }, description: { en: "30–120 min or service presets", ar: "30–120 دقيقة أو خدمات جاهزة" } },
    { n: 5, label: { en: "Treatment chair", ar: "كرسي العلاج" } },
    { n: 6, label: { en: "Recurring series", ar: "سلسلة متكررة" }, description: { en: "Weekly / biweekly / monthly", ar: "أسبوعي / كل أسبوعين / شهري" } },
  ];
  const fields = [
    { n: 1, l: lang === "ar" ? "المريض *" : "Patient *" },
    { n: 2, l: lang === "ar" ? "الطبيب *" : "Dentist *" },
    { n: 3, l: lang === "ar" ? "التاريخ والوقت" : "Date & time" },
    { n: 4, l: lang === "ar" ? "المدة (دقيقة)" : "Duration (min)" },
    { n: 5, l: lang === "ar" ? "كرسي العلاج" : "Chair" },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "حجز موعد" : "Book appointment"} callouts={callouts}>
      <div className="rounded-lg border bg-card p-2 space-y-2 max-w-[14rem] ms-auto shadow-lg">
        <div className="text-[9px] font-semibold border-b pb-1">{lang === "ar" ? "موعد جديد" : "New appointment"}</div>
        {fields.map((f) => (
          <div key={f.n} className="relative">
            <Badge n={f.n} className="absolute -start-2 top-0 scale-75" />
            <div className="text-[6px] text-muted-foreground mb-0.5">{f.l}</div>
            <div className="h-4 rounded border bg-background" />
          </div>
        ))}
        <div className="relative flex items-center gap-1">
          <Badge n={6} className="scale-75" />
          <input type="checkbox" readOnly className="size-2" />
          <span className="text-[6px]">{lang === "ar" ? "مواعيد متكررة" : "Recurring"}</span>
        </div>
        <div className="flex justify-end gap-1 pt-1">
          <div className="rounded border px-2 py-0.5 text-[6px]">{lang === "ar" ? "إلغاء" : "Cancel"}</div>
          <div className="rounded bg-primary px-2 py-0.5 text-[6px] text-primary-foreground">{lang === "ar" ? "حفظ" : "Save"}</div>
        </div>
      </div>
    </Shell>
  );
}

function ScenePatientsList({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Search & filters", ar: "بحث ومرشحات" } },
    { n: 2, label: { en: "Add Patient button", ar: "زر إضافة مريض" } },
    { n: 3, label: { en: "Patient table", ar: "جدول المرضى" } },
    { n: 4, label: { en: "File no / Phone / EID", ar: "رقم الملف / الهاتف / الهوية" } },
    { n: 5, label: { en: "Row actions", ar: "إجراءات الصف" }, description: { en: "View profile, edit, delete", ar: "عرض، تعديل، حذف" } },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "قائمة المرضى" : "Patients list"} callouts={callouts}>
      <div className="flex gap-1 mb-2 items-center">
        <Badge n={1} />
        <div className="flex-1 h-4 rounded border bg-background" />
        <Badge n={2} />
        <div className="rounded bg-primary px-2 py-0.5 text-[7px] text-primary-foreground">+ {lang === "ar" ? "مريض" : "Patient"}</div>
      </div>
      <div className="relative rounded border overflow-hidden">
        <Badge n={3} className="absolute top-1 start-1 z-10" />
        <div className="grid grid-cols-4 gap-1 bg-muted/50 px-2 py-1 text-[6px] font-medium">
          <span>{lang === "ar" ? "الاسم" : "Name"}</span>
          <span>{lang === "ar" ? "الملف" : "File#"}</span>
          <span>{lang === "ar" ? "الهاتف" : "Phone"}</span>
          <span>{lang === "ar" ? "إجراءات" : "Actions"}</span>
        </div>
        {["Fatima A.", "Omar H.", "Layla M."].map((name, i) => (
          <div key={name} className="grid grid-cols-4 gap-1 px-2 py-1 border-t text-[6px] items-center">
            <span className="font-medium">{name}</span>
            <span className="font-mono text-muted-foreground">P-{100 + i}</span>
            <span>05x xxx</span>
            <span className="flex gap-0.5">
              {i === 0 ? <Badge n={5} className="scale-[0.65]" /> : null}
              <div className="size-3 rounded bg-muted" />
              <div className="size-3 rounded bg-muted" />
            </span>
          </div>
        ))}
        <Badge n={4} className="absolute bottom-2 start-16 scale-75" />
      </div>
    </Shell>
  );
}

function ScenePatientsProfile({ lang }: { lang: Lang }) {
  const tabs = lang === "ar"
    ? ["نظرة عامة", "الجدول", "مواعيد", "علاجات", "فواتير"]
    : ["Overview", "Timeline", "Appts", "Treatments", "Invoices"];
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Profile header", ar: "رأس الملف" }, description: { en: "Name, file no, contact, insurance", ar: "الاسم والملف والتواصل والتأمين" } },
    { n: 2, label: { en: "Tab navigation", ar: "التبويبات" } },
    { n: 3, label: { en: "Timeline feed", ar: "الجدول الزمني" } },
    { n: 4, label: { en: "Family links", ar: "ربط العائلة" } },
    { n: 5, label: { en: "Open treatment chart", ar: "فتح مخطط العلاج" } },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "ملف المريض" : "Patient profile"} callouts={callouts}>
      <div className="relative rounded border p-2 mb-2 bg-muted/20">
        <Badge n={1} className="absolute -top-1 start-1" />
        <div className="text-[10px] font-bold">Fatima Al Mansoori</div>
        <div className="text-[6px] text-muted-foreground">P-102 · 050 xxx · Daman</div>
        <Badge n={5} className="absolute top-1 end-1 scale-75" />
        <div className="absolute top-1 end-6 rounded bg-primary/15 px-1 text-[5px] text-primary">{lang === "ar" ? "مخطط" : "Chart"}</div>
      </div>
      <div className="relative flex gap-0.5 mb-2 border-b pb-1">
        <Badge n={2} className="absolute -top-2 start-0 scale-75" />
        {tabs.map((t, i) => (
          <div key={t} className={`text-[6px] px-1 ${i === 1 ? "border-b border-primary font-medium text-primary" : "text-muted-foreground"}`}>{t}</div>
        ))}
      </div>
      <div className="relative space-y-1">
        <Badge n={3} className="absolute -start-1 top-0" />
        {[lang === "ar" ? "موعد مكتمل" : "Appt completed", lang === "ar" ? "علاج — حشوة" : "Treatment — Filling", lang === "ar" ? "فاتورة مدفوعة" : "Invoice paid"].map((e) => (
          <div key={e} className="flex gap-1 items-center text-[6px] border-s-2 border-primary/30 ps-1.5 py-0.5">
            <div className="size-1.5 rounded-full bg-primary/50" />
            {e}
          </div>
        ))}
      </div>
      <div className="relative mt-2 rounded border border-dashed p-1.5">
        <Badge n={4} className="absolute -top-1 start-1 scale-75" />
        <div className="text-[6px] text-muted-foreground">{lang === "ar" ? "أفراد العائلة: Omar (زوج)" : "Family: Omar (spouse)"}</div>
      </div>
    </Shell>
  );
}

function SceneTreatmentsChart({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Patient selector", ar: "اختيار المريض" } },
    { n: 2, label: { en: "FDI tooth chart", ar: "مخطط FDI" }, description: { en: "Click tooth for history & new treatment", ar: "انقر السن للتاريخ والعلاج الجديد" } },
    { n: 3, label: { en: "Treatment plans panel", ar: "لوحة خطط العلاج" } },
    { n: 4, label: { en: "Treatment form", ar: "نموذج العلاج" } },
    { n: 5, label: { en: "Status: planned → completed", ar: "الحالة: مخطط → مكتمل" } },
  ];
  const teeth = Array.from({ length: 16 });
  return (
    <Shell lang={lang} title={lang === "ar" ? "مخطط العلاج" : "Treatment chart"} callouts={callouts}>
      <div className="relative flex gap-1 mb-2">
        <Badge n={1} className="scale-75" />
        <div className="flex-1 h-4 rounded border text-[6px] px-1 flex items-center text-muted-foreground">{lang === "ar" ? "اختر مريضاً..." : "Select patient..."}</div>
      </div>
      <div className="relative grid grid-cols-2 gap-2">
        <div>
          <Badge n={2} className="absolute top-6 start-1 z-10" />
          <div className="grid grid-cols-8 gap-0.5">
            {teeth.map((_, i) => (
              <div key={i} className={`h-4 rounded-sm border text-[5px] flex items-center justify-center ${i === 10 ? "bg-primary/30 border-primary ring-1 ring-primary" : "bg-background"}`}>
                {i === 10 ? "36" : ""}
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <div className="relative rounded border p-1">
            <Badge n={3} className="absolute -top-1 -end-1 scale-[0.65]" />
            <div className="text-[6px] font-medium">{lang === "ar" ? "خطة علاج #2" : "Plan #2"}</div>
            <div className="text-[5px] text-success">{lang === "ar" ? "معتمدة" : "Approved"}</div>
          </div>
          <div className="relative rounded border p-1.5 space-y-1">
            <Badge n={4} className="absolute -top-1 start-0 scale-[0.65]" />
            <div className="text-[6px] font-medium">{lang === "ar" ? "سن 36 — حشوة" : "Tooth 36 — Filling"}</div>
            <div className="h-3 rounded border" />
            <Badge n={5} className="scale-[0.6]" />
            <div className="inline-block rounded bg-success/15 px-1 text-[5px] text-success">{lang === "ar" ? "مكتمل" : "Completed"}</div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function SceneInvoices({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Stats bar", ar: "شريط الإحصائيات" } },
    { n: 2, label: { en: "Bill from treatments", ar: "فوترة من العلاجات" } },
    { n: 3, label: { en: "Status filter", ar: "مرشح الحالة" } },
    { n: 4, label: { en: "Record payment", ar: "تسجيل دفعة" } },
    { n: 5, label: { en: "VAT 5% breakdown", ar: "تفصيل VAT 5%" } },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "الفواتير" : "Invoices"} callouts={callouts}>
      <div className="relative grid grid-cols-4 gap-1 mb-2">
        <Badge n={1} className="absolute -top-2 start-0 scale-75" />
        {[lang === "ar" ? "الإجمالي" : "Total", lang === "ar" ? "محصّل" : "Collected", lang === "ar" ? "مستحق" : "Due", lang === "ar" ? "مدفوعة" : "Paid"].map((l) => (
          <div key={l} className="rounded border p-1 text-center">
            <div className="text-[5px] text-muted-foreground">{l}</div>
            <div className="text-[8px] font-bold">AED</div>
          </div>
        ))}
      </div>
      <div className="flex gap-1 mb-2">
        <Badge n={2} className="scale-75" />
        <div className="rounded bg-primary/15 px-2 py-0.5 text-[6px] text-primary">{lang === "ar" ? "فوترة من العلاجات" : "Bill from treatments"}</div>
        <Badge n={3} className="scale-75" />
        <div className="rounded border px-1.5 py-0.5 text-[6px]">{lang === "ar" ? "لها رصيد" : "Has balance"}</div>
      </div>
      <div className="relative rounded border p-2">
        <div className="text-[7px] font-mono mb-1">INV-2026-0042</div>
        <div className="space-y-0.5 text-[6px]">
          <div className="flex justify-between"><span>{lang === "ar" ? "حشوة" : "Filling"}</span><span>500</span></div>
          <div className="flex justify-between text-muted-foreground"><span>VAT 5%</span><span>25</span></div>
          <div className="flex justify-between font-bold border-t pt-0.5"><span>{lang === "ar" ? "الإجمالي" : "Total"}</span><span>525</span></div>
        </div>
        <Badge n={5} className="absolute top-1 end-1 scale-[0.65]" />
        <Badge n={4} className="absolute bottom-1 end-1 scale-[0.65]" />
        <div className="absolute bottom-1 end-6 rounded bg-success/15 px-1 text-[5px] text-success">{lang === "ar" ? "دفع" : "Pay"}</div>
      </div>
    </Shell>
  );
}

function SceneInventory({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Overview / PO tabs", ar: "نظرة عامة / أوامر شراء" } },
    { n: 2, label: { en: "Low stock KPI", ar: "مؤشر النقص" } },
    { n: 3, label: { en: "Adjust stock", ar: "تعديل المخزون" } },
    { n: 4, label: { en: "Create purchase order", ar: "إنشاء أمر شراء" } },
    { n: 5, label: { en: "Stock movements log", ar: "سجل الحركات" } },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "المخزون" : "Inventory"} callouts={callouts}>
      <div className="flex gap-1 mb-2">
        <Badge n={1} className="scale-75" />
        <div className="rounded bg-primary/15 px-2 py-0.5 text-[6px]">{lang === "ar" ? "نظرة عامة" : "Overview"}</div>
        <div className="rounded px-2 py-0.5 text-[6px] text-muted-foreground">{lang === "ar" ? "أوامر الشراء" : "Purchase orders"}</div>
      </div>
      <div className="relative grid grid-cols-3 gap-1 mb-2">
        <Badge n={2} className="absolute -top-1 start-1 scale-75" />
        <div className="rounded border border-destructive/30 bg-destructive/5 p-1 col-span-1">
          <div className="text-[5px]">{lang === "ar" ? "نقص" : "Low"}</div>
          <div className="text-lg font-bold text-destructive">5</div>
        </div>
        <div className="col-span-2 rounded border p-1 space-y-0.5">
          {["Gloves", "Composite"].map((i) => (
            <div key={i} className="flex justify-between text-[6px]">
              <span>{i}</span><span className="text-destructive">2/10</span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex gap-1">
        <Badge n={3} className="scale-75" />
        <div className="rounded border px-2 py-0.5 text-[6px]">{lang === "ar" ? "تعديل" : "Adjust"}</div>
        <Badge n={4} className="scale-75" />
        <div className="rounded bg-primary/15 px-2 py-0.5 text-[6px]">{lang === "ar" ? "أمر شراء" : "PO"}</div>
      </div>
      <div className="relative mt-2 rounded border p-1">
        <Badge n={5} className="absolute -top-1 end-1 scale-[0.65]" />
        <div className="text-[6px] font-medium mb-0.5">{lang === "ar" ? "آخر الحركات" : "Recent movements"}</div>
        <div className="text-[5px] text-muted-foreground">+50 {lang === "ar" ? "استلام شراء" : "PO receipt"}</div>
      </div>
    </Shell>
  );
}

function SceneSetup({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Database migration", ar: "ترحيل قاعدة البيانات" } },
    { n: 2, label: { en: "Backup export", ar: "تصدير نسخة احتياطية" } },
    { n: 3, label: { en: "Clinic profile", ar: "ملف العيادة" } },
    { n: 4, label: { en: "Shafafiya / DOH", ar: "Shafafiya / DOH" } },
    { n: 5, label: { en: "Diagnosis codes", ar: "أكواد التشخيص" } },
  ];
  const tabs = lang === "ar"
    ? ["قاعدة البيانات", "الملف", "التأمين", "Shafafiya", "العلامة"]
    : ["Database", "Profile", "Insurance", "Shafafiya", "Branding"];
  return (
    <Shell lang={lang} title={lang === "ar" ? "إعداد النظام" : "System setup"} callouts={callouts}>
      <div className="flex gap-1 border-b pb-1 mb-2 flex-wrap">
        {tabs.map((t, i) => (
          <div key={t} className={`text-[6px] ${i === 0 ? "border-b border-primary text-primary font-medium" : "text-muted-foreground"}`}>{t}</div>
        ))}
      </div>
      <div className="space-y-2">
        <div className="relative rounded border p-2 flex items-center gap-2">
          <Badge n={1} className="scale-75" />
          <div className="size-6 rounded bg-primary/15" />
          <div className="flex-1">
            <div className="text-[7px] font-medium">{lang === "ar" ? "تشغيل الترحيل" : "Run migration"}</div>
            <div className="rounded bg-primary/20 h-2 w-16 mt-1" />
          </div>
        </div>
        <div className="relative rounded border p-2">
          <Badge n={2} className="absolute top-1 start-1 scale-[0.65]" />
          <div className="text-[7px]">{lang === "ar" ? "تصدير / استعادة JSON" : "Export / Restore JSON"}</div>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <div className="relative rounded border p-1 text-[6px]"><Badge n={3} className="scale-[0.55] absolute -top-0.5 -start-0.5" />{lang === "ar" ? "ملف" : "Profile"}</div>
          <div className="relative rounded border p-1 text-[6px]"><Badge n={4} className="scale-[0.55] absolute -top-0.5 -start-0.5" />DOH</div>
          <div className="relative rounded border p-1 text-[6px]"><Badge n={5} className="scale-[0.55] absolute -top-0.5 -start-0.5" />DX</div>
        </div>
      </div>
    </Shell>
  );
}

function SceneClaims({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Claim list & filters", ar: "قائمة ومرشحات" } },
    { n: 2, label: { en: "Validate DOH", ar: "التحقق DOH" } },
    { n: 3, label: { en: "Export XML", ar: "تصدير XML" } },
    { n: 4, label: { en: "Status workflow", ar: "مسار الحالة" } },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "المطالبات" : "Claims"} callouts={callouts}>
      <div className="relative rounded border overflow-hidden">
        <Badge n={1} className="absolute top-1 start-1 z-10 scale-75" />
        <div className="grid grid-cols-5 gap-1 bg-muted/40 px-2 py-1 text-[5px] font-medium">
          <span>#</span><span>{lang === "ar" ? "مريض" : "Patient"}</span><span>{lang === "ar" ? "مزود" : "Provider"}</span><span>{lang === "ar" ? "مبلغ" : "Amount"}</span><span>{lang === "ar" ? "حالة" : "Status"}</span>
        </div>
        <div className="grid grid-cols-5 gap-1 px-2 py-1 border-t text-[5px]">
          <span>CL-01</span><span>Ahmad</span><span>Daman</span><span>1200</span>
          <span className="rounded bg-warning/15 px-0.5 text-warning">{lang === "ar" ? "مراجعة" : "Review"}</span>
        </div>
      </div>
      <div className="flex gap-1 mt-2">
        <Badge n={2} className="scale-75" />
        <div className="rounded border px-2 py-0.5 text-[6px]">{lang === "ar" ? "تحقق DOH" : "Validate"}</div>
        <Badge n={3} className="scale-75" />
        <div className="rounded bg-primary/15 px-2 py-0.5 text-[6px]">XML</div>
      </div>
      <div className="relative mt-2 flex gap-0.5 text-[5px]">
        <Badge n={4} className="scale-[0.6]" />
        {["Draft", "Submitted", "Review", "Approved", "Paid"].map((s, i) => (
          <div key={s} className={`rounded px-1 py-0.5 ${i === 2 ? "bg-primary/20 font-medium" : "bg-muted"}`}>{s}</div>
        ))}
      </div>
    </Shell>
  );
}

function SceneReports({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Report type tabs", ar: "تبويبات التقارير" } },
    { n: 2, label: { en: "Date range", ar: "نطاق التاريخ" } },
    { n: 3, label: { en: "KPI summary", ar: "ملخص المؤشرات" } },
    { n: 4, label: { en: "Export CSV / Print", ar: "CSV / طباعة" } },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "التقارير" : "Reports"} callouts={callouts}>
      <div className="relative flex gap-0.5 mb-2 flex-wrap">
        <Badge n={1} className="absolute -top-2 start-0 scale-75" />
        {(lang === "ar" ? ["تشغيلي", "فواتير", "مواعيد", "مطالبات"] : ["Ops", "Invoices", "Appts", "Claims"]).map((t, i) => (
          <div key={t} className={`rounded px-1.5 py-0.5 text-[6px] ${i === 0 ? "bg-primary/15 text-primary" : ""}`}>{t}</div>
        ))}
      </div>
      <div className="relative flex gap-1 mb-2">
        <Badge n={2} className="scale-75" />
        <div className="h-4 flex-1 rounded border text-[5px] px-1 flex items-center">{lang === "ar" ? "من - إلى" : "From - To"}</div>
        <div className="rounded bg-primary px-2 py-0.5 text-[6px] text-primary-foreground">{lang === "ar" ? "توليد" : "Generate"}</div>
      </div>
      <div className="relative grid grid-cols-3 gap-1 mb-2">
        <Badge n={3} className="absolute -top-1 start-1 scale-75" />
        {[lang === "ar" ? "مواعيد" : "Appts", lang === "ar" ? "محصّل" : "Collected", lang === "ar" ? "مستحق" : "Due"].map((l) => (
          <div key={l} className="rounded border p-1 text-center">
            <div className="text-[5px]">{l}</div>
            <div className="text-[9px] font-bold">42</div>
          </div>
        ))}
      </div>
      <div className="flex gap-1 justify-end">
        <Badge n={4} className="scale-75" />
        <div className="rounded border px-2 py-0.5 text-[6px]">CSV</div>
        <div className="rounded border px-2 py-0.5 text-[6px]">{lang === "ar" ? "طباعة" : "Print"}</div>
      </div>
    </Shell>
  );
}

function SceneHr({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Leave balances", ar: "أرصدة الإجازة" } },
    { n: 2, label: { en: "Request leave form", ar: "طلب إجازة" } },
    { n: 3, label: { en: "Pending approvals", ar: "موافقات معلقة" } },
    { n: 4, label: { en: "Expiring documents", ar: "مستندات منتهية" } },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "الموارد البشرية" : "HR"} callouts={callouts}>
      <div className="relative grid grid-cols-3 gap-1 mb-2">
        <Badge n={1} className="absolute -top-1 start-1 scale-75" />
        {[
          { l: lang === "ar" ? "مستحق" : "Entitled", v: "30" },
          { l: lang === "ar" ? "مستخدم" : "Used", v: "12" },
          { l: lang === "ar" ? "متبقي" : "Left", v: "18" },
        ].map((x) => (
          <div key={x.l} className="rounded border p-1 text-center">
            <div className="text-[5px]">{x.l}</div>
            <div className="text-sm font-bold text-primary">{x.v}</div>
          </div>
        ))}
      </div>
      <div className="relative rounded border p-2 mb-2">
        <Badge n={2} className="absolute -top-1 end-1 scale-[0.65]" />
        <div className="text-[7px] font-medium mb-1">{lang === "ar" ? "طلب إجازة" : "Leave request"}</div>
        <div className="h-3 rounded border mb-1" />
        <div className="rounded bg-primary h-3 w-12 ms-auto" />
      </div>
      <div className="relative rounded border border-warning/30 bg-warning/5 p-1.5 text-[6px]">
        <Badge n={3} className="scale-[0.65] absolute -top-1 start-1" />
        {lang === "ar" ? "طلبان بانتظار الموافقة" : "2 requests pending approval"}
      </div>
    </Shell>
  );
}

function SceneGenericTable({ lang }: { lang: Lang }) {
  return (
    <Shell lang={lang} callouts={[
      { n: 1, label: { en: "Toolbar", ar: "شريط الأدوات" } },
      { n: 2, label: { en: "Data table", ar: "جدول البيانات" } },
      { n: 3, label: { en: "Row actions", ar: "إجراءات الصف" } },
    ]}>
      <div className="flex gap-1 mb-2"><Badge n={1} className="scale-75" /><div className="flex-1 h-4 rounded border" /><div className="rounded bg-primary w-12 h-4" /></div>
      <div className="relative rounded border"><Badge n={2} className="absolute top-1 start-1 scale-75" />
        {[1, 2, 3].map((r) => <div key={r} className="h-3 border-t flex items-center px-1 gap-1"><div className="flex-1 bg-muted/50 h-1.5 rounded" /><Badge n={r === 1 ? 3 : 0} className={r === 1 ? "scale-[0.5]" : "hidden"} /></div>)}
      </div>
    </Shell>
  );
}

function SceneAppointmentsWaitlist({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Waitlist tab", ar: "تبويب الانتظار" } },
    { n: 2, label: { en: "Add to waitlist", ar: "إضافة للانتظار" } },
    { n: 3, label: { en: "Preferred dentist / dates", ar: "الطبيب / التواريخ المفضلة" } },
    { n: 4, label: { en: "Book from waitlist", ar: "حجز من الانتظار" } },
    { n: 5, label: { en: "Remove entry", ar: "إزالة الإدخال" } },
  ];
  return (
    <Shell lang={lang} title={lang === "ar" ? "قائمة الانتظار" : "Waitlist"} callouts={callouts}>
      <div className="flex gap-1 mb-2">
        <div className="rounded px-2 py-0.5 text-[7px] text-muted-foreground">{lang === "ar" ? "التقويم" : "Calendar"}</div>
        <Badge n={1} className="scale-75" />
        <div className="rounded bg-primary/15 px-2 py-0.5 text-[7px] font-medium text-primary">{lang === "ar" ? "الانتظار" : "Waitlist"}</div>
        <div className="flex-1" />
        <Badge n={2} className="scale-75" />
        <div className="rounded bg-primary px-2 py-0.5 text-[6px] text-primary-foreground">+</div>
      </div>
      <div className="space-y-1.5">
        {[
          { name: lang === "ar" ? "سارة م." : "Sara M.", pref: lang === "ar" ? "د. أحمد · صباحاً" : "Dr. Ahmed · AM" },
          { name: lang === "ar" ? "خالد ع." : "Khalid A.", pref: lang === "ar" ? "أي طبيب · عاجل" : "Any dentist · Urgent" },
        ].map((row, i) => (
          <div key={row.name} className="relative rounded border p-2 flex justify-between items-center">
            {i === 0 ? <Badge n={3} className="absolute -top-1 start-1 scale-[0.65]" /> : null}
            <div>
              <div className="text-[7px] font-medium">{row.name}</div>
              <div className="text-[5px] text-muted-foreground">{row.pref}</div>
            </div>
            <div className="flex gap-0.5">
              {i === 0 ? <Badge n={4} className="scale-[0.55]" /> : null}
              <div className="rounded bg-success/15 px-1 text-[5px] text-success">{lang === "ar" ? "حجز" : "Book"}</div>
              <Badge n={5} className="scale-[0.55]" />
              <div className="rounded bg-destructive/10 px-1 text-[5px] text-destructive">×</div>
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function SceneDoctorsSchedule({ lang }: { lang: Lang }) {
  const callouts: CalloutItem[] = [
    { n: 1, label: { en: "Dentist selector", ar: "اختيار الطبيب" } },
    { n: 2, label: { en: "Weekly hours grid", ar: "شبكة الساعات الأسبوعية" } },
    { n: 3, label: { en: "Add schedule row", ar: "إضافة صف جدول" } },
    { n: 4, label: { en: "Leave / blocked dates", ar: "إجازات / تواريخ محجوبة" } },
  ];
  const days = lang === "ar" ? ["أحد", "إثن", "ثلث", "أرب", "خمي"] : ["Sun", "Mon", "Tue", "Wed", "Thu"];
  return (
    <Shell lang={lang} title={lang === "ar" ? "جدول الأطباء" : "Doctors schedule"} callouts={callouts}>
      <div className="relative flex gap-1 mb-2">
        <Badge n={1} className="scale-75" />
        <div className="flex-1 h-4 rounded border text-[6px] px-1 flex items-center">Dr. Sara</div>
      </div>
      <div className="relative rounded border overflow-hidden mb-2">
        <Badge n={2} className="absolute top-1 start-1 z-10 scale-75" />
        <div className="grid grid-cols-5 gap-px bg-muted/30 p-1">
          {days.map((d, i) => (
            <div key={d} className="text-center">
              <div className="text-[5px] font-medium mb-0.5">{d}</div>
              <div className={`rounded text-[5px] py-1 ${i < 4 ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"}`}>
                {i < 4 ? "9-17" : "—"}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex gap-1 mb-2">
        <Badge n={3} className="scale-75" />
        <div className="rounded border px-2 py-0.5 text-[6px]">+ {lang === "ar" ? "صف" : "Row"}</div>
      </div>
      <div className="relative rounded border border-warning/30 bg-warning/5 p-1.5 text-[6px]">
        <Badge n={4} className="absolute -top-1 end-1 scale-[0.65]" />
        {lang === "ar" ? "إجازة: 25–30 مارس" : "Leave: Mar 25–30"}
      </div>
    </Shell>
  );
}

const SCENES: Record<string, (lang: Lang) => JSX.Element> = {
  dashboard: SceneDashboard,
  "appointments-calendar": SceneAppointmentsCalendar,
  "appointments-book": SceneAppointmentsBook,
  "appointments-waitlist": SceneAppointmentsWaitlist,
  "doctors-schedule": SceneDoctorsSchedule,
  "patients-list": ScenePatientsList,
  "patients-profile": ScenePatientsProfile,
  "treatments-chart": SceneTreatmentsChart,
  invoices: SceneInvoices,
  inventory: SceneInventory,
  setup: SceneSetup,
  claims: SceneClaims,
  reports: SceneReports,
  hr: SceneHr,
  "generic-table": SceneGenericTable,
};

/** Map legacy mockup variant to default scene */
const LEGACY_MAP: Record<string, string> = {
  dashboard: "dashboard",
  patients: "patients-list",
  appointments: "appointments-calendar",
  treatments: "treatments-chart",
  invoices: "invoices",
  claims: "claims",
  inventory: "inventory",
  reports: "reports",
  setup: "setup",
  hr: "hr",
  "generic-table": "generic-table",
  "generic-form": "generic-table",
};

export function HelpIllustration({
  scene,
  lang,
  title,
  description,
}: {
  scene: string;
  lang: Lang;
  title?: HelpLocaleText;
  description?: HelpLocaleText;
}) {
  const resolved = SCENES[scene] ?? SCENES[LEGACY_MAP[scene] ?? "generic-table"];
  const Render = resolved ?? SceneGenericTable;
  return (
    <div className="space-y-1.5">
      {title ? <div className="text-sm font-semibold text-foreground">{pick(title, lang)}</div> : null}
      {description ? <p className="text-xs text-muted-foreground leading-relaxed">{pick(description, lang)}</p> : null}
      <Render lang={lang} />
    </div>
  );
}

/** @deprecated use HelpIllustration */
export function HelpUiMockup({ variant, label = "UI Preview", lang = "en" }: { variant: string; label?: string; lang?: Lang }) {
  return (
    <div className="my-3">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1.5 font-medium">{label}</div>
      <HelpIllustration scene={LEGACY_MAP[variant] ?? variant} lang={lang} />
    </div>
  );
}
