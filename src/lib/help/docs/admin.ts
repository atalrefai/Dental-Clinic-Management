import type { PageHelpDoc } from "../page-help.types";
import { T } from "../help-utils";

export const adminDocs: PageHelpDoc[] = [
  {
    id: "doctors-schedule",
    pageKey: "doctors-schedule",
    title: T("Doctors Schedule", "جدول الأطباء"),
    purpose: T(
      "Doctors Schedule defines when each dentist is available for appointment booking — weekly working hours per weekday and explicit leave date ranges. The Appointments module uses this data for availability checks, conflict prevention, and graying out unavailable slots when patients or reception attempt to book.",
      "جدول الأطباء يحدد متى يكون كل طبيب متاحاً لحجز المواعيد — ساعات عمل أسبوعية لكل يوم وفترات إجازة صريحة. وحدة المواعيد تستخدم هذه البيانات للتحقق من التوفر ومنع التعارض وتظليل الفترات غير المتاحة.",
    ),
    overview: T(
      "Select a dentist from the list to edit their schedule. Add weekly rows specifying weekday, start time, and end time (e.g. Mon–Thu 09:00–17:00, Fri 09:00–13:00). Multiple rows per day allowed for split shifts.\n\nDoctor Leave section blocks date ranges — annual leave, conferences, sick days. Leave approved in HR Management may sync here for dentists. Appointments cannot be booked during leave; recurring series skip leave dates automatically.\n\nMissing schedule entries may allow bookings outside intended clinic hours — always configure every active dentist. Changes apply immediately to Calendar availability. Coordinate with Appointments when clinic hours change seasonally.\n\nReceptionists and admins typically maintain schedules; dentists may view own schedule read-only depending on page access.",
      "اختر طبيباً من القائمة لتعديل جدوله. أضف صفوفاً أسبوعية بيوم ووقت بداية ونهاية (مثل الاثنين–الخميس 09–17، الجمعة 09–13). صفوف متعددة لليوم للورديات المن split.\n\nقسم إجازة الطبيب يحجب نطاقات تواريخ — سنوية، مؤتمرات، مرض. الإجازة المعتمدة في HR قد تتزامن هنا. لا يمكن الحجز أثناء الإجازة؛ السلاسل المتكررة تتخطى أيام الإجازة.\n\nغياب الجدول قد يسمح بحجوزات خارج الساعات — اضبط كل طبيب نشط. التغييرات فورية على توفر التقويم. نسّق مع المواعيد عند تغيير ساعات العيادة.\n\nالاستقبال والمديرون ي Maintained الجداول؛ الأطباء قد يرون جداولهم للقراءة.",
    ),
    visuals: [
      { scene: "doctors-schedule", title: T("Weekly schedule editor", "محرر الجدول الأسبوعي"), description: T("Dentist selector (1), weekly grid (2), add row (3), leave blocks (4).", "اختيار الطبيب (1)، شبكة أسبوعية (2)، إضافة صف (3)، كتل إجازة (4).") },
      { scene: "appointments-calendar", title: T("Calendar impact", "تأثير التقويم"), description: T("Dentist columns (2) respect schedule windows.", "أعمدة الأطباء (2) تحترم نوافذ الجدول.") },
      { scene: "hr", title: T("Leave integration", "تكامل الإجازة"), description: T("HR approved leave may block dates here.", "إجازة HR المعتمدة قد تحجب تواريخ هنا.") },
    ],
    workflows: [
      {
        title: T("Set clinic hours for new dentist", "ضبط ساعات طبيب جديد"),
        steps: [
          { label: T("Select dentist", "اختر الطبيب"), detail: T("From dentist dropdown list.", "من قائمة الأطباء.") },
          { label: T("Add weekly schedule rows", "أضف صفوف أسبوعية"), detail: T("Mon–Thu 9–17, Fri 9–13 typical UAE clinic.", "الاثنين–الخميس 9–17، الجمعة 9–13 typical.") },
          { label: T("Save schedule", "احفظ الجدول"), detail: T("Immediate effect on Appointments.", "تأثير فوري على المواعيد.") },
          { label: T("Test book slot", "اختبر حجز فترة"), detail: T("Verify conflict outside hours blocked.", "تحقق أن الحجز خارج الساعات م blocked.") },
        ],
      },
      {
        title: T("Add conference leave", "إضافة إجازة مؤتمر"),
        steps: [
          { label: T("Open Doctor Leave", "افتح إجازة الطبيب"), detail: T("Leave section for selected dentist.", "قسم الإجازة للطبيب المحدد.") },
          { label: T("Add date range", "أضف نطاق تاريخ"), detail: T("Start and end inclusive.", "بداية ونهاية شاملة.") },
          { label: T("Save leave", "احفظ الإجازة"), detail: T("Calendar shows unavailable.", "التقويم يظهر غير متاح.") },
          { label: T("Reschedule affected appointments", "أعد جدولة المواعيد المتأثرة"), detail: T("If any existed before leave added.", "إن وُجدت قبل الإجازة.") },
        ],
      },
    ],
    fields: [
      { name: T("Dentist selector", "اختيار الطبيب"), description: T("Choose which dentist schedule to edit.", "اختر جدول أي طبيب للتعديل."), location: T("Page top", "أعلى الصفحة") },
      { name: T("Weekly schedule row", "صف الجدول الأسبوعي"), description: T("Weekday + start/end time defining bookable window.", "يوم + بداية/نهاية يحددان نافذة الحجز."), example: T("Tuesday 09:00–17:00", "الثلاثاء 09:00–17:00"), callout: 2 },
      { name: T("Weekday", "يوم الأسبوع"), description: T("Monday through Sunday selection.", "الاثنين إلى الأحد.") },
      { name: T("Start time / End time", "وقت البداية / النهاية"), description: T("Clinic local time; 30-min slot alignment.", "توقيت محلي؛ محاذاة فترات 30 د.") },
      { name: T("Doctor leave range", "نطاق إجازة الطبيب"), description: T("Inclusive dates when dentist unavailable.", "تواريخ شاملة لعدم توفر الطبيب."), example: T("2026-08-01 to 2026-08-14", "2026-08-01 إلى 2026-08-14") },
      { name: T("Leave reason note", "ملاحظة سبب الإجازة"), description: T("Annual, sick, conference — internal reference.", "سنوية، مرض، مؤتمر — مرجع داخلي.") },
      { name: T("Split shift support", "دعم وردية من split"), description: T("Multiple rows same weekday for morning/evening.", "صفوف متعددة لنفس اليوم صباح/مساء.") },
      { name: T("Schedule table", "جدول الجدولة"), description: T("All weekly rows listed with edit/delete.", "كل الصفوف الأسبوعية مع تعديل/حذف."), callout: 2 },
      { name: T("Leave table", "جدول الإجازات"), description: T("Past and future leave entries.", "إدخالات إجازة سابقة ومستقبلية.") },
      { name: T("Active dentist filter", "مرشح طبيب نشط"), description: T("Show only dentists with user accounts.", "أطباء بحسابات فقط.") },
    ],
    actions: [
      { label: T("Add schedule row", "إضافة صف جدول"), description: T("Define hours for weekday.", "حدد ساعات يوم."), location: T("Weekly schedule toolbar", "شريط الجدول"), steps: [T("Click Add.", "انقر إضافة."), T("Pick day and times.", "اختر اليوم والأوقات."), T("Save.", "احفظ.")] },
      { label: T("Edit schedule row", "تعديل صف"), description: T("Change hours.", "غيّر الساعات."), location: T("Row actions (3)", "إجراءات الصف (3)"), callout: 3 },
      { label: T("Delete schedule row", "حذف صف"), description: T("Remove weekday window.", "أزل نافذة يوم."), location: T("Row actions", "إجراءات الصف") },
      { label: T("Add leave", "إضافة إجازة"), description: T("Block dates from booking.", "احجب التواريخ عن الحجز."), location: T("Leave section", "قسم الإجازة") },
      { label: T("Remove leave", "إزالة إجازة"), description: T("Delete leave range.", "احذف نطاق إجازة."), location: T("Leave row actions", "إجراءات صف الإجازة") },
      { label: T("Copy schedule to dentist", "نسخ جدول لطبيب"), description: T("Duplicate hours if supported.", "كرر الساعات إن وُجد."), location: T("Toolbar", "شريط الأدوات") },
      { label: T("View on calendar", "عرض على التقويم"), description: T("Open Appointments to verify.", "افتح المواعيد للتحقق."), location: T("Link to /appointments", "رابط للمواعيد") },
      { label: T("Sync from HR leave", "مزامنة من HR"), description: T("Verify approved leave appears.", "تحقق ظهور الإجازة المعتمدة."), location: T("After HR approval", "بعد موافقة HR") },
    ],
    examples: [
      {
        title: T("Set clinic hours", "ضبط ساعات العيادة"),
        context: T("Two dentists starting Monday at new Dubai branch.", "طبيبان يبدآن الاثنين في فرع دبي."),
        steps: [
          T("Select Dr. Sara — Mon–Thu 9–17, Fri 9–13.", "الد. سara — اثنين–خميس 9–17، جمعة 9–13."),
          T("Select Dr. Ali — Sun–Wed 10–18.", "الد. علي — أحد–أربع 10–18."),
          T("Save both schedules.", "احفظ كلا الجدولين."),
          T("Book test appointments in Appointments.", "احجز مواعيد اختبار."),
        ],
        outcome: T("Calendar columns reflect availability; off-hours booking blocked.", "أعمدة التقويم تعكس التوفر؛ الحجز خارج الساعات م blocked."),
      },
    ],
    tips: [
      { type: "error", text: T("Missing schedule may allow bookings outside intended hours — always configure schedules.", "غياب الجدول قد يسمح بحجوزات خارج الساعات — اضبط الجداول دائماً.") },
      { type: "tip", text: T("Update schedule before publishing recurring hygiene recall slots.", "حدّث الجدول قبل نشر فترات recall المتكررة.") },
      { type: "warning", text: T("Adding leave does not auto-move existing appointments — reschedule manually.", "إضافة إجازة لا تنقل المواعيد — أعد الجدولة يدوياً.") },
    ],
    related: [
      { path: "/appointments", labelKey: "appointments", reason: T("Booking uses this availability", "الحجز يستخدم هذا التوفر") },
      { path: "/employees", labelKey: "employees_access", reason: T("Leave approval sync", "مزامنة موافقة الإجازة") },
      { path: "/hr", labelKey: "hr", reason: T("Employee leave requests", "طلبات إجازة الموظفين") },
    ],
  },
  {
    id: "reports",
    pageKey: "reports",
    title: T("Reports", "التقارير"),
    purpose: T(
      "Reports generates filtered operational and financial analytics across DCMS modules — Operations Summary, Invoices, Appointments, Claims, and Inventory. Use it for management review, accountant reconciliation, CSV export to Excel, and print-friendly period snapshots beyond Dashboard at-a-glance KPIs.",
      "التقارير تولّد تحليلات تشغيلية ومالية م filtered عبر وحدات DCMS — الملخص التشغيلي والفواتير والمواعيد والمطالبات والمخزون. للمراجعة الإدارية ومطابقة المحاسب وتصدير CSV للإكسل ولمح snapshots للطباعة beyond مؤشرات اللوحة.",
    ),
    overview: T(
      "Report type tabs switch dataset: Operations Summary combines cross-module KPIs (appointments count, revenue collected, outstanding, claims status); Invoices details billing; Appointments utilization; Claims submission stats; Inventory valuation and movement.\n\nSet date range From–To and click Generate. KPI summary cards appear above detail table. Export CSV downloads filtered rows; Print opens browser print view with report header.\n\nOperations Summary aligns with Dashboard metrics but allows arbitrary periods for board meetings. Invoices report supports VAT 5% totals reconciliation. Claims report aids DOH batch tracking.\n\nReports respect page access — accountants see financial tabs; inventory role sees inventory tab.",
      "تبويبات نوع التقرير تبدّل مجموعة البيانات: الملخص التشغيلي يجمع مؤشرات متعددة؛ الفواتير تفصيل الفوترة؛ المواعيد الاست utilization؛ المطالبات إحصائيات التقديم؛ المخزون التقييم والحركة.\n\nحدّد نطاق من–إلى وانقر توليد. بطاقات KPI فوق الجدول. CSV ينزّل الصفوف؛ الطباعة تفتح عرض طباعة.\n\nالملخص التشغيلي يطابق اللوحة لكن بفترات arbitrary. تقرير الفواتير يدعم مطابقة VAT 5%. تقرير المطالبات ي aid دفعات DOH.\n\nالتقارير تحترم الصلاحيات — المحاسب يرى المالية؛ المخزون يرى المخزون.",
    ),
    visuals: [
      { scene: "reports", title: T("Reports layout", "تخطيط التقارير"), description: T("Type tabs (1), date range (2), KPI summary (3), Export/Print (4).", "تبويبات (1)، نطاق (2)، KPI (3)، تصدير/طباعة (4).") },
      { scene: "dashboard", title: T("Dashboard comparison", "مقارنة اللوحة"), description: T("Ops summary mirrors Dashboard with custom dates.", "الملخص يعكس اللوحة بتواريخ مخصصة.") },
      { scene: "invoices", title: T("Invoices report", "تقرير الفواتير"), description: T("VAT and collection detail.", "تفصيل VAT والتحصيل.") },
    ],
    workflows: [
      {
        title: T("Monthly management pack", "حزمة إدارية شهرية"),
        steps: [
          { label: T("Operations Summary tab", "تبويب الملخص"), detail: T("Select prior month dates (2).", "اختر تواريخ الشهر السابق (2).") },
          { label: T("Generate", "توليد"), detail: T("Review KPI cards (3).", "راجع بطاقات KPI (3).") },
          { label: T("Switch to Invoices tab", "بدّل للفواتير"), detail: T("Same date range.", "نفس نطاق التاريخ.") },
          { label: T("Export CSV both", "صدّر CSV لكل"), detail: T("Archive for directors (4).", "أرشف للمديرين (4).") },
          { label: T("Print Ops summary", "اطبع الملخص"), detail: T("Board meeting handout.", "ورقة اجتماع.") },
        ],
      },
    ],
    fields: [
      { name: T("Report type tabs", "تبويبات نوع التقرير"), description: T("Ops, Invoices, Appointments, Claims, Inventory.", "تشغيلي، فواتير، مواعيد، مطالبات، مخزون."), callout: 1 },
      { name: T("Date range From / To", "نطاق التاريخ"), description: T("Inclusive filter on transaction/appointment dates.", "مرشح شامل على تواريخ المعاملات/المواعيد."), callout: 2 },
      { name: T("Generate button", "زر التوليد"), description: T("Runs query with current filters.", "ينفّذ الاستعلام بالمرشحات.") },
      { name: T("KPI summary cards", "بطاقات KPI"), description: T("High-level counts and totals for period.", "عدد وإجماليات عالية للفترة."), callout: 3 },
      { name: T("Detail data table", "جدول البيانات"), description: T("Row-level report output.", "مخرجات على مستوى الصف.") },
      { name: T("Export CSV", "تصدير CSV"), description: T("Excel-compatible download.", "تنزيل متوافق Excel."), callout: 4 },
      { name: T("Print", "طباعة"), description: T("Print stylesheet view.", "عرض أنماط الطباعة."), callout: 4 },
      { name: T("Appointments report metrics", "مetrics المواعيد"), description: T("Completed, cancelled, no-show counts.", "مكتمل، ملغى، عدم حضور.") },
      { name: T("Claims report metrics", "مetrics المطالبات"), description: T("Submitted, rejected, paid amounts.", "مقدمة، مرفوضة، مدفوعة.") },
      { name: T("Inventory report metrics", "مetrics المخزون"), description: T("Stock value, low stock list.", "قيمة مخزون، قائمة نقص.") },
    ],
    actions: [
      { label: T("Generate report", "توليد التقرير"), description: T("Run with filters.", "شغّل بالمرشحات."), location: T("Date bar", "شريط التاريخ"), steps: [T("Set dates.", "حدد التواريخ."), T("Generate.", "ولّد.")] },
      { label: T("Export CSV", "تصدير CSV"), description: T("Download data.", "نزّل البيانات."), location: T("(4)", "(4)"), callout: 4 },
      { label: T("Print", "طباعة"), description: T("Print view.", "عرض طباعة."), location: T("(4)", "(4)"), callout: 4 },
      { label: T("Switch report tab", "تبديل تبويب"), description: T("Change dataset.", "غيّر مجموعة البيانات."), location: T("(1)", "(1)"), callout: 1 },
      { label: T("Compare periods", "قارن فترات"), description: T("Run twice with different ranges.", "شغّل مرتين بنطاقين."), location: T("Date range", "نطاق التاريخ") },
    ],
    examples: [
      {
        title: T("Quarterly VAT reconciliation", "مطابقة VAT ربع سنوية"),
        context: T("Accountant needs Q1 invoice VAT totals.", "المحاسب يحتاج VAT Q1."),
        steps: [
          T("Invoices tab, Jan–Mar 2026.", "تبويب الفواتير، ين–مار 2026."),
          T("Generate and note VAT 5% total.", "ولّد وسجّل إجمالي VAT 5%."),
          T("Export CSV for tax advisor.", "صدّر CSV للمستشار."),
        ],
        outcome: T("VAT figure matches payment ledger sum.", "رقم VAT يطابق مجموع سجل المدفوعات."),
      },
    ],
    tips: [
      { type: "tip", text: T("Operations Summary best starting point for owner weekly review.", "الملخص التشغيلي أفضل بداية للمراجعة الأسبوعية.") },
      { type: "tip", text: T("Export CSV before Print for editable analysis.", "صدّر CSV قبل الطباعة للتحليل.") },
    ],
    related: [
      { path: "/dashboard", labelKey: "dashboard", reason: T("Live KPIs vs period reports", "مؤشرات حية مقابل تقارير فترة") },
      { path: "/invoices", labelKey: "invoices", reason: T("Source billing data", "مصدر بيانات الفوترة") },
      { path: "/audit", labelKey: "audit_log", reason: T("Investigate anomalies in report totals", "تحقيق شذوذ في الإجماليات") },
    ],
  },
  {
    id: "audit",
    pageKey: "audit",
    title: T("Audit Log", "سجل التدقيق"),
    purpose: T(
      "Audit Log provides a read-only compliance trail of who changed what and when across DCMS entities — patients, invoices, claims, setup changes, and HR actions. Administrators use it for troubleshooting unexpected data changes, regulatory evidence, and security investigations.",
      "سجل التدقيق يوفّر مسار امتثال للقراءة فقط لمن غيّر ماذا ومتى عبر كيانات DCMS — مرضى وفواتير ومطالبات وتغييرات إعداد وHR. المديرون يستخدمونه لاستكشاف تغييرات غير متوقعة ودليل تنظيمي وتحقيقات أمنية.",
    ),
    overview: T(
      "Filter audit entries by date range, entity type (patient, invoice, claim, user, etc.), action (create, update, delete), and user account. Each row shows timestamp, user, entity identifier, action verb, and Meta JSON with field-level change details.\n\nExport CSV for external auditors or long-term archive. Audit log is append-only — no edits or deletes from UI. Correlates with Notifications and Reports when investigating discrepancies.\n\nRestrict Audit page to admin role via Page Access in production. High-volume clinics should export monthly and truncate only via DBA if policy allows — prefer JSON backup in Setup.\n\nUse entity filter when patient record unexpectedly changed insurance or invoice voided.",
      "رشّح إدخالات التدقيق بالتاريخ ونوع الكيان (مريض، فاتورة، مطالبة...) والإجراء (إنشاء، تحديث، حذف) والمستخدم. كل صف يعرض الوقت والمستخدم ومعرف الكيان والفعل وMeta JSON بتفاصيل التغيير.\n\nصدّر CSV للمدققين الخارجيين. السجل append-only — لا تعديل من الواجهة. يرتبط بالإشعارات والتقارير عند التحقيق.\n\nقيّد صفحة التدقيق على المدير في الإنتاج. العيادات عالية الحجم تصدّر شهرياً. استخدم مرشح الكيان عند تغيير تأمين أو إلغاء فاتورة غير متوقع.",
    ),
    visuals: [
      { scene: "generic-table", title: T("Audit table", "جدول التدقيق"), description: T("Filters (1), log table (2), row detail (3).", "مرشحات (1)، جدول (2)، تفاصيل (3).") },
      { scene: "setup", title: T("Setup changes tracked", "تتبع تغييرات الإعداد"), description: T("Migration and backup actions logged.", "ترحيل ونسخ احتياطي مسجّلان.") },
      { scene: "patients-profile", title: T("Patient change example", "مثال تغيير مريض"), description: T("EID updates appear as patient entity updates.", "تحديثات الهوية كتحديثات كيان مريض.") },
    ],
    workflows: [
      {
        title: T("Investigate unexpected invoice void", "تحقيق إلغاء فاتورة غير متوقع"),
        steps: [
          { label: T("Filter entity Invoice", "رشّح كيان فاتورة"), detail: T("Narrow log scope.", "ضيّق نطاق السجل.") },
          { label: T("Filter action delete/void", "رشّح إجراء void"), detail: T("Find void events.", "اعثر على أحداث الإلغاء.") },
          { label: T("Open Meta JSON", "افتح Meta JSON"), detail: T("See user and invoice ID.", "اعرض المستخدم ومعرف الفاتورة.") },
          { label: T("Correlate user with HR record", "اربط المستخدم بسجل HR"), detail: T("Identify staff member.", "حدّد الموظف.") },
        ],
      },
    ],
    fields: [
      { name: T("Timestamp", "الطابع الزمني"), description: T("UTC or local server time of action.", "وقت الخادم للإجراء.") },
      { name: T("User", "المستخدم"), description: T("Login account performing action.", "حساب الدخول المنفّذ.") },
      { name: T("Entity type", "نوع الكيان"), description: T("patient, invoice, claim, appointment, etc.", "مريض، فاتورة، مطالبة، موعد...") },
      { name: T("Entity ID", "معرف الكيان"), description: T("Record primary key reference.", "مرجع المفتاح الأساسي.") },
      { name: T("Action", "الإجراء"), description: T("create, update, delete, login, export.", "إنشاء، تحديث، حذف، دخول، تصدير.") },
      { name: T("Meta JSON", "Meta JSON"), description: T("Structured change payload with before/after values.", "حمولة تغيير structured بقيم قبل/بعد."), callout: 2 },
      { name: T("Date filter", "مرشح التاريخ"), description: T("From–To on timestamp.", "من–إلى على الوقt.") },
      { name: T("Entity filter", "مرشح الكيان"), description: T("Dropdown of entity types.", "قائمة أنواع الكيان.") },
      { name: T("User filter", "مرشح المستخدم"), description: T("Specific account audit trail.", "مسار حساب محدد.") },
      { name: T("Action filter", "مرشح الإجراء"), description: T("Narrow to updates only.", "تحديثات فقط.") },
    ],
    actions: [
      { label: T("Filter log", "تصفية السجل"), description: T("Apply date/entity/user filters.", "طبّق مرشحات."), location: T("Toolbar (1)", "شريط (1)"), callout: 1 },
      { label: T("Export CSV", "تصدير CSV"), description: T("Download filtered audit.", "نزّل التدقيق الم filtered."), location: T("Toolbar", "شريط الأدوات") },
      { label: T("Expand Meta JSON", "توسيع Meta"), description: T("View change details.", "اعرض تفاصيل التغيير."), location: T("Row detail (3)", "تفاصيل (3)"), callout: 3 },
      { label: T("Clear filters", "مسح المرشحات"), description: T("Reset to full log.", "إعادة للسجل الكامل."), location: T("Filters", "المرشحات") },
    ],
    examples: [
      {
        title: T("Trace Emirates ID correction", "تتبع تصحيح الهوية"),
        context: T("Claim rejected; need who changed patient EID.", "مطالبة مرفوضة؛ من غيّر الهوية."),
        steps: [
          T("Filter patient entity, patient ID.", "رشّح كيان مريض، المعرف."),
          T("Find update actions on EID field.", "اعثر تحديثات حقل الهوية."),
          T("Note user and timestamp.", "سجّل المستخدم والوقt."),
        ],
        outcome: T("Accountability established; re-validate claim.", "المس accountability مح established؛ أعد التحقق."),
      },
    ],
    tips: [
      { type: "tip", text: T("Use audit log to investigate unexpected data changes.", "استخدم السجل للتحقيق في تغييرات غير متوقعة.") },
      { type: "warning", text: T("Restrict Audit to admin — contains sensitive change history.", "قيّد التدقيق على المدير — تاريخ حساس.") },
      { type: "tip", text: T("Export monthly for ISO/compliance archive.", "صدّر شهرياً لأرchive ISO.") },
    ],
    related: [
      { path: "/setup", labelKey: "setup", reason: T("Setup changes appear in audit", "تغييرات الإعداد في التدقيق") },
      { path: "/employees", labelKey: "employees_access", reason: T("Map user IDs to staff", "ربط معرفات المستخدمين بالمو staff") },
      { path: "/reports", labelKey: "reports", reason: T("Cross-check financial anomalies", "مقارنة شذوذ مالي") },
    ],
  },
  {
    id: "notifications",
    pageKey: "notifications",
    title: T("Notifications", "الإشعارات"),
    purpose: T(
      "Notifications monitors the DCMS messaging pipeline for appointment SMS reminders (24h and 2h), test messages, and delivery status. Administrators retry failed sends, send test notifications to verify provider configuration, and export logs for troubleshooting patient contact issues.",
      "الإشعارات تراقب مسار الرسائل في DCMS لتذكيرات SMS (24 و2 ساعة) والرسائل التجريبية وحالة التسليم. المديرون يعيدون المحاولة للفاشل ويرسلون تجريبياً للتحقق من الإعداد ويصدّرون السجلات لاستكشاف مشاكل الاتصال.",
    ),
    overview: T(
      "Notification log lists outbound messages with timestamp, recipient phone, template type (reminder_24h, reminder_2h, test), status (queued, sent, failed), and error message if failed. Filter by date, status, and type.\n\nSend test validates end-to-end pipeline before go-live. Retry failed re-queues failed rows from selected date range — useful after fixing SMS provider credentials in environment config.\n\nExport CSV for vendor support tickets. Reminders triggered from Appointments → Send Reminders batch job. Patient phone from EMR required — invalid numbers fail fast.\n\nPlaceholder email channel may appear in log for future expansion; SMS primary for UAE clinics.",
      "سجل الإشعارات يعرض الرسائل الصادرة بالوقt والهاتف ونوع القالب (reminder_24h، reminder_2h، test) والحالة (في الطابور، مرسل، فاشل) ورسالة الخطأ. رشّح بالتاريخ والحالة والنوع.\n\nإرسال تجريبي يتحقق end-to-end قبل الإطلاق. إعادة المحاولة تعيد الفاشل من نطاق تاريخ — بعد إصلاح credentials SMS.\n\nCSV للدعم. التذكيرات من المواعيد → إرسال التذكيرات. هاتف EMR مطلوب.\n\nالبريد placeholder للتوسع؛ SMS أساسي لعيادات الإمارات.",
    ),
    visuals: [
      { scene: "generic-table", title: T("Notification log", "سجل الإشعارات"), description: T("Filters (1), table (2), actions (3).", "مرشحات (1)، جدول (2)، إجراءات (3).") },
      { scene: "appointments-calendar", title: T("Reminder source", "مصدر التذكير"), description: T("Send Reminders from Appointments.", "إرسال التذكيرات من المواعيد.") },
      { scene: "patients-list", title: T("Phone source", "مصدر الهاتف"), description: T("Patient phone in EMR (4).", "هاتف المريض في EMR (4).") },
    ],
    workflows: [
      {
        title: T("Fix failed reminder batch", "إصلاح دفعة تذكير فاشلة"),
        steps: [
          { label: T("Filter status failed", "رشّح حالة فاشل"), detail: T("Yesterday's batch.", "دفعة أمس.") },
          { label: T("Review error messages", "راجع رسائل الخطأ"), detail: T("Invalid phone vs provider error.", "هاتف invalid vs خطأ مزود.") },
          { label: T("Fix patient phones in EMR", "صحّح الهواتف في EMR"), detail: T("If invalid number.", "إن رقم invalid.") },
          { label: T("Retry failed", "أعد المحاولة"), detail: T("Re-queue messages.", "أعد للطابور.") },
          { label: T("Verify sent status", "تحقق حالة مرسل"), detail: T("Refresh log.", "حدّث السجل.") },
        ],
      },
    ],
    fields: [
      { name: T("Notification ID", "معرف الإشعار"), description: T("Unique log row.", "صف فريد.") },
      { name: T("Recipient phone", "هاتف الم recipient"), description: T("E.164 format preferred.", "صيغة E.164 م preferred.") },
      { name: T("Template type", "نوع القالب"), description: T("reminder_24h, reminder_2h, test.", "reminder_24h، reminder_2h، test.") },
      { name: T("Status", "الحالة"), description: T("queued, sent, failed.", "في الطابور، مرسل، فاشل.") },
      { name: T("Error message", "رسالة الخطأ"), description: T("Provider rejection reason.", "سبب رفض المزود.") },
      { name: T("Related appointment", "الموعد المرتبط"), description: T("Appointment ID for reminders.", "معرف الموعد للتذكيرات.") },
      { name: T("Sent timestamp", "وقt الإرسال"), description: T("When provider accepted.", "عند قبول المزود.") },
      { name: T("Created timestamp", "وقt الإنشاء"), description: T("When queued.", "عند الطابور.") },
      { name: T("Retry count", "عدد المحاولات"), description: T("Automatic retry attempts.", "محاولات تلقائية.") },
      { name: T("Message preview", "معاينة الرسالة"), description: T("Rendered SMS body text.", "نص SMS الم rendered.") },
    ],
    actions: [
      { label: T("Send test", "إرسال تجريبي"), description: T("Verify pipeline.", "تحقق المسار."), location: T("Toolbar", "شريط الأدوات"), steps: [T("Enter test phone.", "أدخل هاتف اختبار."), T("Send.", "أرسل."), T("Check sent status.", "تحقق الحالة.")] },
      { label: T("Retry failed", "إعادة المحاولة"), description: T("Re-queue failures.", "أعد الفاشل."), location: T("Toolbar", "شريط الأدوات") },
      { label: T("Export CSV", "تصدير CSV"), description: T("Log export.", "تصدير السجل."), location: T("Toolbar", "شريط الأدوات") },
      { label: T("Filter by status", "تصفية بالحالة"), description: T("failed, sent.", "فاشل، مرسل."), location: T("Filters (1)", "مرشحات (1)"), callout: 1 },
      { label: T("Open related appointment", "فتح الموعد"), description: T("From log row link.", "من رابط الصف."), location: T("Log table", "جدول السجل") },
      { label: T("Open patient record", "فتح سجل المريض"), description: T("Fix phone number.", "صحّح الهاتف."), location: T("Via appointment", "عبر الموعد") },
    ],
    examples: [
      {
        title: T("Pre-go-live SMS test", "اختبار SMS قبل الإطلاق"),
        context: T("Clinic launching; verify Twilio/local SMS gateway.", "إطلاق عيادة؛ تحقق بوابة SMS."),
        steps: [
          T("Send test to admin mobile.", "أرسل تجريبي لجوال المدير."),
          T("Confirm sent in log.", "أكد مرسل في السجل."),
          T("Run Send Reminders for tomorrow.", "شغّل التذكيرات للغد."),
          T("Monitor queued → sent.", "راقب طابور → مرسل."),
        ],
        outcome: T("Reminder pipeline verified before patient volume.", "مسار التذكير verified قبل حجم المرضى."),
      },
    ],
    tips: [
      { type: "tip", text: T("Run Send test after any SMS provider config change.", "شغّل تجريبي بعد أي تغيير إعداد SMS.") },
      { type: "warning", text: T("Failed reminders often mean missing/invalid patient phone — fix in Patients module.", "الفاشل غالباً هاتف missing/invalid — صحّح في المرضى.") },
      { type: "tip", text: T("Export failed batch CSV when opening provider support ticket.", "صدّر CSV الفاشل عند تذكرة دعم.") },
    ],
    related: [
      { path: "/appointments", labelKey: "appointments", reason: T("Send Reminders trigger", "مُشغّل إرسال التذكيرات") },
      { path: "/patients", labelKey: "patients", reason: T("Phone numbers for SMS", "أرقام الهاتف لـ SMS") },
      { path: "/setup", labelKey: "setup", reason: T("Clinic contact settings", "إعدادات اتصال العيادة") },
    ],
  },
  {
    id: "setup",
    pageKey: "setup",
    title: T("System Setup", "إعداد النظام"),
    purpose: T(
      "System Setup is the DCMS administration hub for database migration, JSON backup/restore, clinic profile, insurance providers, Shafafiya/DOH identifiers, branding, roles, specialties, materials catalog, and diagnosis/procedure codes. First-time installation and ongoing master-data maintenance happen here — errors propagate to Claims, Invoices VAT printouts, and Treatments billing.",
      "إعداد النظام هو مركز إدارة DCMS لترحيل قاعدة البيانات ونسخ/استعادة JSON وملف العيادة ومزودي التأmين ومعرفات Shafafiya/DOH والعلامة والأدوار والتخصصات وكتalog المواد وأكواد التشخيص/الإجراء. التثبيت الأول وصيانة البيانات المرجعية هنا — الأخطاء تنتقل للمطالبات وطباعة VAT والفوترة.",
    ),
    overview: T(
      "Database tab: Run migration creates/updates all MySQL tables (safe to re-run on upgrades). Export backup downloads full JSON snapshot; Restore requires typing RESTORE BACKUP confirmation — irreversible overwrite. Rollback (danger) DROP ALL DATA — never on production without off-site backup.\n\nClinic Profile: legal name, address, phone, email, TRN, logo. Insurance tab: payer list with Shafafiya payer IDs matching Claims. Shafafiya tab: facility ID, sender/receiver IDs for DOH XML export. Branding: colors/logo for invoice print.\n\nRoles, Specialties, Materials, Diagnosis tabs maintain reference data. Diagnosis codes link procedures for Treatments and DOH validation. Seed demo data adds sample patients/appointments for training.\n\nEnsure MySQL running (docker compose up) before first migration.",
      "تبويب قاعدة البيانات: تشغيل الترحيل ينشئ/يحدّث جداول MySQL (آمن للتكرار). تصدير نسخة JSON كاملة؛ الاستعادة تتطلب كتابة RESTORE BACKUP — overwrite irreversible. Rollback (خطر) DROP ALL DATA — never إنتاج بدون نسخة خارجية.\n\nملف العيادة: اسم قانوني وعنوان وهاتف وبريد وTRN وشعار. التأمين: قائمة دافعين بمعرفات Shafafiya. Shafafiya: معرف منشأة ومرسل/مستقبل لـ DOH XML. العلامة: ألوان/شعار للفاتورة.\n\nالأدوار والتخصصات والمواد والتشخيص: بيانات مرجعية. أكواد التشخيص تربط الإجراءات للعلاجات وتحقق DOH. بيانات تجريبية لعينات للتدريب.\n\nتأكد MySQL (docker compose up) قبل أول ترحيل.",
    ),
    visuals: [
      { scene: "setup", title: T("Setup tabs", "تبويبات الإعداد"), description: T("Migration (1), backup (2), profile (3), DOH (4), diagnosis (5).", "ترحيل (1)، نسخ (2)، ملف (3)، DOH (4)، تشخيص (5).") },
      { scene: "claims", title: T("DOH export dependency", "اعتماد تصdير DOH"), description: T("Shafafiya settings required for XML.", "إعدادات Shafafiya مطلوبة لـ XML.") },
      { scene: "invoices", title: T("Clinic branding", "علامة العيادة"), description: T("TRN and logo on printed invoices.", "TRN وشعار على الفواتير.") },
    ],
    workflows: [
      {
        title: T("First-time installation", "التثبيت لأول مرة"),
        steps: [
          { label: T("Start MySQL", "شغّل MySQL"), detail: T("docker compose up -d.", "docker compose up -d.") },
          { label: T("Run migration", "شغّل الترحيل"), detail: T("Database tab (1).", "تبويب قاعدة البيانات (1).") },
          { label: T("Configure Clinic Profile", "اضبط ملف العيادة"), detail: T("TRN, name, contact (3).", "TRN، اسم، تواصل (3).") },
          { label: T("Add insurance providers", "أضف مزودي التأمين"), detail: T("Daman, ADNIC with payer IDs.", "ضمان، ADNIC بمعرفات.") },
          { label: T("Configure Shafafiya", "اضبط Shafafiya"), detail: T("Facility and sender IDs (4).", "معرف المنشأة والمرسل (4).") },
          { label: T("Import diagnosis codes", "استورد أكواد التشخيص"), detail: T("Or seed defaults (5).", "أو بذور افتراضية (5).") },
          { label: T("Optional seed demo", "بيانات تجريبية اختيارية"), detail: T("Training environment only.", "بيئة تدريب فقط.") },
        ],
      },
      {
        title: T("Weekly backup routine", "روتين نسخ أسبوعي"),
        steps: [
          { label: T("Export backup JSON", "صدّر JSON"), detail: T("Backup tab (2).", "تبويب النسخ (2).") },
          { label: T("Store off-site", "احفظ خارجياً"), detail: T("Cloud storage encrypted.", "تخزين سحابي مشفر.") },
          { label: T("Document backup date", "وثّق التاريخ"), detail: T("Runbook for disaster recovery.", "دليل است recovery.") },
        ],
      },
    ],
    fields: [
      { name: T("Run migration", "تشغيل الترحيل"), description: T("Creates/updates schema — idempotent on upgrades.", "ينشئ/يحدّث الم schema — idempotent."), location: T("Database tab", "تبويب قاعدة البيانات"), callout: 1 },
      { name: T("Export backup", "تصدير نسخة"), description: T("Full JSON database export.", "تصدير JSON كامل."), callout: 2 },
      { name: T("Restore backup", "استعادة نسخة"), description: T("Type RESTORE BACKUP to confirm overwrite.", "اكتب RESTORE BACKUP للتأكيد."), callout: 2 },
      { name: T("Rollback (danger)", "Rollback (خطر)"), description: T("DROP ALL DATA — dev only.", "DROP ALL DATA — تطوير فقط.") },
      { name: T("Clinic legal name", "الاسم القانوني"), description: T("On invoices and claims.", "على الفواتير والمطالبات."), callout: 3 },
      { name: T("Clinic TRN", "TRN العيادة"), description: T("UAE tax registration on VAT invoices.", "TRN على فواتير VAT."), callout: 3 },
      { name: T("Insurance provider entry", "إدخال مزود تأمين"), description: T("Name + Shafafiya payer ID.", "اسم + معرف دافع Shafafiya.") },
      { name: T("Shafafiya facility ID", "معرف منشأة Shafafiya"), description: T("DOH facility identifier.", "معرف منشأة DOH."), callout: 4 },
      { name: T("Shafafiya sender/receiver", "مرسل/مستقبل Shafafiya"), description: T("XML header routing IDs.", "معرفات توجيه XML."), callout: 4 },
      { name: T("Diagnosis code", "كود تشخيص"), description: T("ICD-style linked to procedures.", "ICD-style م linked للإجراءات."), callout: 5 },
      { name: T("Procedure code", "كود إجراء"), description: T("Dental procedure for billing/claims.", "إجراء أسنان للفوترة/المطالبات."), callout: 5 },
      { name: T("Role permissions default", "صلاحيات دور افتراضية"), description: T("Overridden in HR Page Access.", "تُتجاوز في صلاحيات HR.") },
      { name: T("Material catalog item", "صنف كتalog مواد"), description: T("Links to Inventory SKUs.", "يربط SKU المخزون.") },
      { name: T("Specialty / service preset", "تخصص / خدمة مسبقة"), description: T("Appointment duration defaults.", "افتراضات مدة الموعد.") },
      { name: T("Seed demo data", "بيانات تجريبية"), description: T("Sample patients and appointments.", "مرضى ومواعيد نموذجية.") },
    ],
    actions: [
      { label: T("Run migration", "تشغيل الترحيل"), description: T("Initialize or upgrade DB.", "تهيئة أو ترقية DB."), location: T("Database (1)", "قاعدة البيانات (1)"), callout: 1 },
      { label: T("Export backup", "تصدير نسخة"), description: T("JSON snapshot.", "لقطة JSON."), location: T("Database (2)", "قاعدة البيانات (2)"), callout: 2 },
      { label: T("Restore backup", "استعادة"), description: T("Overwrite with backup.", "overwrite بالنسخة."), location: T("Database (2)", "قاعدة البيانات (2)") },
      { label: T("Seed demo data", "بيانات تجريبية"), description: T("Non-production samples.", "عينات غير إنتاج."), location: T("Database tab", "تبويب قاعدة البيانات") },
      { label: T("Save clinic profile", "حفظ ملف العيادة"), description: T("Update TRN and contact.", "حدّث TRN والتواصل."), location: T("Profile (3)", "الملف (3)"), callout: 3 },
      { label: T("Add insurance provider", "إضافة مزود"), description: T("Payer for claims.", "دافع للمطالبات."), location: T("Insurance tab", "تبويب التأمين") },
      { label: T("Save Shafafiya settings", "حفظ Shafafiya"), description: T("DOH XML IDs.", "معرفات DOH XML."), location: T("Shafafiya (4)", "Shafafiya (4)"), callout: 4 },
      { label: T("Add diagnosis code", "إضافة كود تشخيص"), description: T("Clinical/billing code.", "كود سريري/فوترة."), location: T("Diagnosis (5)", "التشخiص (5)"), callout: 5 },
      { label: T("Upload logo", "رفع شعار"), description: T("Invoice branding.", "علامة الفاتورة."), location: T("Branding tab", "تبويب العلامة") },
      { label: T("Rollback", "Rollback"), description: T("DROP ALL — dev disaster reset only.", "DROP ALL — reset تطوير فقط."), location: T("Database danger zone", "منطقة الخطر") },
    ],
    examples: [
      {
        title: T("Configure for Daman claims", "إعداد لمطالبات ضمان"),
        context: T("Clinic starting Daman billing.", "عيادة تبدأ فوترة ضمان."),
        steps: [
          T("Insurance tab → add Daman with payer ID.", "التأمين → أضف ضمان بمعرف الدافع."),
          T("Shafafiya tab → facility ID from DOH.", "Shafafiya → معرف المنشأة من DOH."),
          T("Diagnosis → verify K02.x codes.", "التشخيص → تحقق K02.x."),
          T("Test claim validate on sample invoice.", "اختبر تحقق مطالبة على فاتورة."),
        ],
        outcome: T("DOH validation passes; XML export succeeds.", "تحقق DOH ينجح؛ تصdير XML ينجح."),
      },
    ],
    tips: [
      { type: "error", title: T("Never Rollback on production", "لا Rollback في الإنتاج"), text: T("Without backup — total data loss.", "بدون نسخة — فقدان كامل.") },
      { type: "tip", title: T("Weekly backup", "نسخ أسبوعي"), text: T("Export backup weekly and store off-site.", "صدّر أسبوعياً واحفظ خارجياً.") },
      { type: "warning", text: T("Restore overwrites all data — confirm RESTORE BACKUP carefully.", "الاستعادة overwrite كل البيانات — أكد RESTORE BACKUP.") },
      { type: "error", text: T("Wrong Shafafiya ID blocks all DOH exports.", "معرف Shafafiya خاطئ يمنع كل تصdير DOH.") },
      { type: "tip", text: T("Re-run migration after pulling app updates.", "أعد الترحيل بعد سحب تحديثات التطبيق.") },
      { type: "warning", text: T("Seed demo only on training DB — never mixed with production.", "البذور للتدريب فقط — لا مع الإنتاج.") },
    ],
    related: [
      { path: "/audit", labelKey: "audit_log", reason: T("Setup changes logged", "تغييرات الإعداد مسجّلة") },
      { path: "/claims", labelKey: "claims", reason: T("DOH/Shafafiya dependency", "اعتماد DOH/Shafafiya") },
      { path: "/treatments", labelKey: "treatments", reason: T("Diagnosis codes used clinically", "أكواد التشخيص سريرياً") },
      { path: "/invoices", labelKey: "invoices", reason: T("Clinic TRN on VAT invoices", "TRN العيادة على VAT") },
    ],
  },
];
