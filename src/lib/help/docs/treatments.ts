import type { PageHelpDoc } from "../page-help.types";
import { T } from "../help-utils";

export const treatmentsDocs: PageHelpDoc[] = [
  {
    id: "treatments",
    pageKey: "treatments",
    title: T("Treatments", "العلاجات"),
    purpose: T(
      "The Treatments module documents all clinical dental work in DCMS using the FDI tooth chart, per-tooth treatment records, multi-visit treatment plans, diagnosis/procedure codes, material usage, and billing linkage. Completed treatments feed Bill from Treatments on Invoices and insurance Claims via diagnosis codes configured in Setup.",
      "وحدة العلاجات توثّق كل العمل السني في DCMS بمخطط FDI وسجلات لكل سن وخطط علاج متعددة الزيارات وأكواد تشخيص/إجراء واستهلاك مواد وربط الفوترة. العلاجات المكتملة تغذي فوترة من العلاجات في الفواتير ومطالبات التأمين عبر أكواد الإعداد.",
    ),
    overview: T(
      "Select a patient from the dropdown or arrive via appointment/patient profile shortcut. The FDI tooth chart displays upper and lower arches — click a tooth to view history or add a new treatment. Tooth numbering follows international FDI notation (e.g. 36 for lower left first molar).\n\nThe treatment form captures diagnosis (from Setup codes), procedure, status (Planned, In Progress, Completed), estimated/actual cost, notes, linked appointment, and material consumption from Inventory. Treatment plans group multiple procedures across visits with workflow Draft → Proposed → Approved.\n\nUnassigned treatments can be bulk-assigned to an active plan. Completed unbilled treatments appear in Invoices → Bill from Treatments. Procedure codes must align with Setup → Diagnosis for DOH claim validation.\n\nMaterial usage optionally decrements inventory stock when documented. Treatment status Completed is required before billing and claim inclusion.",
      "اختر مريضاً من القائمة أو عبر اختصار الموعد/الملف. مخطط FDI يعرض الفكين — انقر سناً لعرض التاريخ أو إضافة علاج. الترقيم FDI الدولي (مثل 36 للضرس الأول أسفل يسار).\n\nنموذج العلاج يلتقط التشخيص (من أكواد الإعداد) والإجراء والحالة (مخطط، جاري، مكتمل) والتكلفة والملاحظات والموعد المرتبط واستهلاك المواد من المخزون. خطط العلاج تجمع إجراءات متعددة عبر زيارات بمسار مسودة → مقترحة → معتمدة.\n\nالعلاجات غير المعينة يمكن تعيينها دفعياً لخطة نشطة. المكتملة غير المفوترة تظهر في فوترة من العلاجات. أكواد الإجراء يجب أن تطابق الإعداد → التشخيص لتحقق DOH.\n\nاستهلاك المواد يخصم المخزون اختيارياً. حالة مكتمل مطلوبة قبل الفوترة والمطالبة.",
    ),
    visuals: [
      { scene: "treatments-chart", title: T("Treatment chart layout", "تخطيط مخطط العلاج"), description: T("Patient selector (1), FDI chart (2), plans panel (3), treatment form (4), status badge (5).", "اختيار المريض (1)، مخطط FDI (2)، لوحة الخطط (3)، نموذج العلاج (4)، شارة الحالة (5).") },
      { scene: "invoices", title: T("Billing linkage", "ربط الفوترة"), description: T("Completed treatments flow to Bill from Treatments with VAT 5%.", "العلاجات المكتملة تنتقل لفوترة من العلاجات مع VAT 5%.") },
      { scene: "claims", title: T("Insurance codes", "أكواد التأمين"), description: T("Diagnosis/procedure codes from Setup validate in DOH export.", "أكواد التشخيص/الإجراء من الإعداد تُتحقق في تصدير DOH.") },
    ],
    workflows: [
      {
        title: T("Record a single-tooth procedure", "تسجيل إجراء على سن واحد"),
        steps: [
          { label: T("Select patient", "اختر المريض"), detail: T("Use dropdown or deep-link from appointment (1).", "استخدم القائمة أو الانتقال من الموعد (1).") },
          { label: T("Click tooth on FDI chart", "انقر السن على مخطط FDI"), detail: T("Chart highlights selected tooth (2).", "المخطط يبرز السن المحدد (2).") },
          { label: T("Fill treatment form", "املأ نموذج العلاج"), detail: T("Diagnosis, procedure, cost, notes (4).", "التشخيص والإجراء والتكلفة والملاحظات (4).") },
          { label: T("Set status Completed", "اجعل الحالة مكتمل"), detail: T("Required for billing (5).", "مطلوب للفوترة (5).") },
          { label: T("Save treatment", "احفظ العلاج"), detail: T("Appears in patient timeline and bill-from list.", "يظهر في جدول المريض وقائمة الفوترة.") },
        ],
      },
      {
        title: T("Create and approve treatment plan", "إنشاء واعتماد خطة علاج"),
        steps: [
          { label: T("Create new plan", "أنشئ خطة جديدة"), detail: T("Plans panel → Create plan (3).", "لوحة الخطط → إنشاء خطة (3).") },
          { label: T("Add planned treatments", "أضف علاجات مخططة"), detail: T("Record procedures as Planned status on chart.", "سجّل إجراءات بحالة مخطط على المخطط.") },
          { label: T("Propose to patient", "اقترح على المريض"), detail: T("Change plan status to Proposed.", "غيّر حالة الخطة إلى مقترحة.") },
          { label: T("Obtain approval", "احصل على الموافقة"), detail: T("Set plan Approved before starting major work.", "اجعل الخطة معتمدة قبل بدء العمل الكبير.") },
          { label: T("Assign treatments to plan", "عيّن العلاجات للخطة"), detail: T("Link unassigned items via Assign to plan.", "اربط العناصر غير المعينة عبر تعيين للخطة.") },
          { label: T("Complete visits incrementally", "أكمل الزيارات تدريجياً"), detail: T("Mark each procedure Completed per visit; bill progressively.", "علّم كل إجراء مكتملاً لكل زيارة؛ فوتر تدريجياً.") },
        ],
      },
    ],
    fields: [
      { name: T("Patient selector", "اختيار المريض"), description: T("Searchable dropdown of all EMR patients. Locked when opened from profile or appointment.", "قائمة قابلة للبحث لجميع المرضى. تُقفل عند الفتح من الملف أو الموعد."), location: T("Top of Treatments page", "أعلى صفحة العلاجات"), callout: 1 },
      { name: T("FDI tooth chart", "مخطط أسنان FDI"), description: T("Interactive 32-tooth grid. Color indicates existing work; click to select tooth for new entry.", "شبكة 32 سناً تفاعلية. اللون يدل على عمل موجود؛ انقر لاختيار سن لإدخال جديد."), location: T("Left panel", "اللوحة اليسرى"), example: T("Tooth 36 selected", "السن 36 محدد"), callout: 2 },
      { name: T("Tooth history list", "قائمة تاريخ السن"), description: T("Chronological treatments for selected tooth when chart tooth is active.", "علاجات زمنية للسن المحدد عند تفعيل السن."), location: T("Below or beside chart", "أسفل أو بجانب المخطط") },
      { name: T("Treatment plans panel", "لوحة خطط العلاج"), description: T("Lists active plans with status badge (Draft, Proposed, Approved). Click to filter chart treatments.", "تعرض الخطط النشطة بشارة الحالة. انقر لتصفية علاجات المخطط."), location: T("Right panel top", "أعلى اللوحة اليمنى"), callout: 3 },
      { name: T("Plan status workflow", "مسار حالة الخطة"), description: T("Draft → Proposed → Approved → Completed/Cancelled. Approve before multi-visit major cases.", "مسودة → مقترحة → معتمدة → مكتملة/ملغاة. اعتمد قبل الحالات الكبيرة."), location: T("Plan detail modal", "نافذة تفاصيل الخطة"), example: T("Approved", "معتمدة") },
      { name: T("Treatment form — Diagnosis", "نموذج العلاج — التشخيص"), description: T("Dropdown from Setup → Diagnosis codes. Required for insurance claim XML.", "قائمة من الإعداد → أكواد التشخيص. مطلوبة لـ XML المطالبة."), location: T("Treatment form (4)", "نموذج العلاج (4)"), example: T("K02.1 — Caries", "K02.1 — تسوس") },
      { name: T("Treatment form — Procedure", "نموذج العلاج — الإجراء"), description: T("Procedure linked to diagnosis in Setup. Drives default cost and duration.", "إجراء مرتبط بالتشخيص في الإعداد. يحدد التكلفة والمدة الافتراضية."), location: T("Treatment form", "نموذج العلاج"), example: T("Composite filling — 1 surface", "حشوة مركبة — سطح واحد") },
      { name: T("Treatment status", "حالة العلاج"), description: T("Planned, In Progress, Completed, Cancelled. Only Completed unbilled items appear in Bill from Treatments.", "مخطط، جاري، مكتمل، ملغى. فقط المكتمل غير المفوتر يظهر في فوترة من العلاجات."), location: T("Treatment form footer", "ذيل نموذج العلاج"), callout: 5 },
      { name: T("Cost / fee", "التكلفة / الأتعاب"), description: T("Estimated or actual fee in AED. Flows to invoice line item before VAT 5%.", "تقدير أو فعلي بالدرهم. ينتقل لبند الفاتورة قبل VAT 5%."), location: T("Treatment form", "نموذج العلاج"), example: T("AED 500", "500 AED") },
      { name: T("Clinical notes", "ملاحظات سريرية"), description: T("Free-text operative notes stored in patient timeline.", "ملاحظات تشغيلية نصية في جدول المريض."), location: T("Treatment form", "نموذج العلاج") },
      { name: T("Linked appointment", "الموعد المرتبط"), description: T("Optional link to visit when opened from Appointments Document treatment.", "ربط اختياري بالزيارة عند الفتح من توثيق العلاج في المواعيد."), location: T("Treatment form", "نموذج العلاج") },
      { name: T("Material usage", "استهلاك المواد"), description: T("Select inventory SKU and quantity consumed; may trigger stock movement.", "اختر SKU وكمية مستهلكة؛ قد يُنشئ حركة مخزون."), location: T("Treatment form → Materials", "نموذج العلاج → المواد"), example: T("Composite resin — 1 unit", "حشوة مركبة — وحدة 1") },
      { name: T("Assign to plan", "تعيين للخطة"), description: T("Links standalone treatment rows to an approved plan for phased billing.", "يربط صفوف علاج مستقلة بخطة معتمدة للفوترة المرحلية."), location: T("Treatment list actions", "إجراءات قائمة العلاج") },
      { name: T("Billed indicator", "مؤشر الفوترة"), description: T("Shows when treatment already on issued invoice — prevents double billing.", "يظهر عند وجود العلاج على فاتورة صادرة — يمنع الفوترة المزدوجة."), location: T("Treatment list column", "عمود قائمة العلاج") },
      { name: T("Provider / dentist", "الطبيب / المزود"), description: T("Performing dentist for claim attribution; defaults to logged-in user if dentist role.", "الطبيب المنفّذ لإسناد المطالبة؛ افتراضياً المستخدم إن كان طبيباً."), location: T("Treatment form", "نموذج العلاج") },
    ],
    actions: [
      { label: T("Add treatment", "إضافة علاج"), description: T("Record new procedure on selected tooth.", "سجّل إجراءاً جديداً على السن المحدد."), location: T("Chart tooth click → Add", "نقر السن → إضافة"), steps: [T("Select tooth.", "اختر السن."), T("Fill form.", "املأ النموذج."), T("Save.", "احفظ.")], callout: 4 },
      { label: T("Create treatment plan", "إنشاء خطة علاج"), description: T("Start multi-visit plan container for grouped procedures.", "ابدأ حاوية خطة متعددة الزيارات."), location: T("Plans panel (3)", "لوحة الخطط (3)"), callout: 3 },
      { label: T("Approve plan", "اعتماد الخطة"), description: T("Move plan from Proposed to Approved after patient consent.", "انقل الخطة من مقترحة إلى معتمدة بعد موافقة المريض."), location: T("Plan actions", "إجراءات الخطة"), steps: [T("Open plan.", "افتح الخطة."), T("Change status Approved.", "غيّر الحالة معتمدة."), T("Save.", "احفظ.")] },
      { label: T("Assign to plan", "تعيين للخطة"), description: T("Bulk link unassigned treatments.", "ربط دفعي للعلاجات غير المعينة."), location: T("Treatment list toolbar", "شريط قائمة العلاج") },
      { label: T("Mark Completed", "تعليم مكتمل"), description: T("Set status for billing eligibility.", "حدد الحالة لأهلية الفوترة."), location: T("Treatment form (5)", "نموذج العلاج (5)"), callout: 5 },
      { label: T("Record material usage", "تسجيل استهلاك مواد"), description: T("Decrement inventory from clinical documentation.", "خصم المخزون من التوثيق السريري."), location: T("Treatment form → Materials", "نموذج → المواد") },
      { label: T("View tooth history", "عرض تاريخ السن"), description: T("See all past work on selected tooth before new procedure.", "اعرض كل العمل السابق على السن قبل إجراء جديد."), location: T("FDI chart click (2)", "نقر مخطط FDI (2)"), callout: 2 },
      { label: T("Cancel treatment", "إلغاء علاج"), description: T("Mark Cancelled if procedure not performed — excludes from billing.", "علّم ملغى إن لم يُنفّذ — يستثنى من الفوترة."), location: T("Treatment form status", "حالة النموذج") },
      { label: T("Open patient profile", "فتح ملف المريض"), description: T("Jump to EMR from patient selector menu.", "انتقل لـ EMR من قائمة اختيار المريض."), location: T("Patient selector", "اختيار المريض") },
      { label: T("Bill from treatments shortcut", "اختصار فوترة من العلاجات"), description: T("Navigate to Invoices with patient filter for unbilled completed items.", "انتقل للفواتير بمرشح المريض للعناصر المكتملة غير المفوترة."), location: T("Toolbar when unbilled exist", "شريط الأدوات عند وجود غير مفوتر") },
    ],
    examples: [
      {
        title: T("Complete composite filling on 36", "إكمال حشوة مركبة على 36"),
        context: T("Single-visit insured patient after appointment marked Completed.", "مريض مؤمّن زيارة واحدة بعد تعليم الموعد مكتمل."),
        steps: [
          T("Open from appointment Document treatment.", "افتح من توثيق العلاج في الموعد."),
          T("Click tooth 36 on FDI chart.", "انقر السن 36 على مخطط FDI."),
          T("Diagnosis K02.1, procedure composite 1-surface.", "تشخيص K02.1، إجراء حشوة مركبة سطح."),
          T("Record composite material from inventory.", "سجّل مادة مركبة من المخزون."),
          T("Set Completed, cost AED 500.", "اجعل مكتمل، التكلفة 500 AED."),
          T("Bill from treatments on Invoices.", "فوتر من العلاجات في الفواتير."),
        ],
        outcome: T("Treatment billed with VAT 5%; diagnosis code ready for claim.", "العلاج مفوتر بVAT 5%؛ كود التشخيص جاهز للمطالبة."),
      },
      {
        title: T("Multi-visit crown plan", "خطة تاج متعددة الزيارات"),
        context: T("Patient needs prep, impression, and seat visits over three appointments.", "المريض يحتاج تحضيراً وطبعة وتركيباً على ثلاث زيارات."),
        steps: [
          T("Create Treatment Plan #3 — Proposed.", "أنشئ خطة علاج #3 — مقترحة."),
          T("Add Planned treatments on tooth 46.", "أضف علاجات مخططة على السن 46."),
          T("Patient signs — set plan Approved.", "يوافق المريض — اجعل الخطة معتمدة."),
          T("Visit 1: prep → In Progress then Completed.", "زيارة 1: تحضير → جاري ثم مكتمل."),
          T("Visit 2–3: complete remaining; bill per visit or once.", "زيارة 2–3: أكمل الباقي؛ فوتر لكل زيارة أو مرة."),
        ],
        outcome: T("Phased documentation under approved plan; partial billing each visit.", "توثيق مرحلي ضمن خطة معتمدة؛ فوترة جزئية كل زيارة."),
      },
    ],
    tips: [
      { type: "tip", text: T("Completed unbilled treatments appear in Bill from Treatments — check before patient leaves.", "العلاجات المكتملة غير المفوترة في فوترة من العلاجات — تحقق قبل مغادرة المريض.") },
      { type: "warning", text: T("Approve treatment plans before starting major multi-visit work.", "اعتمد خطط العلاج قبل بدء عمل كبير متعدد الزيارات.") },
      { type: "error", text: T("Wrong diagnosis code causes DOH claim rejection — use Setup codes only.", "كود تشخيص خاطئ يرفض مطالبة DOH — استخدم أكواد الإعداد فقط.") },
      { type: "tip", text: T("Material usage links clinical work to inventory movements for audit.", "استهلاك المواد يربط العمل السريري بحركات المخزون للتدقيق.") },
      { type: "warning", text: T("Do not mark Completed until procedure finished — billing pulls Completed only.", "لا تعلّم مكتمل قبل انتهاء الإجراء — الفوترة تسحب المكتمل فقط.") },
      { type: "tip", text: T("FDI numbering matches UAE insurance and DOH exports.", "ترقيم FDI يطابق تأمين الإمارات وتصدير DOH.") },
      { type: "error", text: T("Billed treatments cannot be re-invoiced — void invoice first if correction needed.", "العلاجات المفوترة لا تُفوتر مجدداً — ألغِ الفاتورة أولاً للتصحيح.") },
    ],
    related: [
      { path: "/invoices", labelKey: "invoices", reason: T("Bill completed treatments with VAT 5%", "فوترة العلاجات المكتملة بVAT 5%") },
      { path: "/appointments", labelKey: "appointments", reason: T("Link treatments to completed visits", "ربط العلاجات بالزيارات المكتملة") },
      { path: "/setup", labelKey: "setup", reason: T("Diagnosis and procedure master codes", "أكواد التشخيص والإجراءات المرجعية") },
      { path: "/inventory", labelKey: "inventory", reason: T("Material consumption and stock", "استهلاك المواد والمخزون") },
      { path: "/claims", labelKey: "claims", reason: T("Procedure codes in DOH XML", "أكواد الإجراء في DOH XML") },
    ],
  },
];
