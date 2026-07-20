import type { PageHelpDoc } from "../page-help.types";
import { T } from "../help-utils";

export const hrDocs: PageHelpDoc[] = [
  {
    id: "hr",
    pageKey: "hr",
    title: T("My HR Portal", "بوابة الموارد البشرية"),
    purpose: T(
      "My HR Portal is the employee self-service area in DCMS where staff view leave balances, submit leave requests, check attendance records, and manage personal documents (passport, visa, certificates). Managers with appropriate access see pending approvals routed from this module to HR Management.",
      "بوابة HR هي منطقة الخدمة الذاتية للموظف في DCMS لعرض أرصدة الإجازات وتقديم طلبات الإجازة ومراجعة الحضور وإدارة المستندات الشخصية (جواز، تأشيرة، شهادات). المديرون ذوو الصلاحية يرون الموافقات المعلقة الموجّهة لإدارة HR.",
    ),
    overview: T(
      "Upon opening HR Portal, employees see leave balance cards: entitled days per policy, used days in current cycle, and remaining balance. The leave request form captures type (annual, sick, unpaid, etc.), start/end dates, half-day options, and reason text submitted to their reporting manager.\n\nAttendance tab shows daily present/absent/late status as recorded by admin in HR Management — read-only for most staff. Documents tab lists uploaded files with expiry dates; expiring documents panel warns before passport or visa lapse.\n\nPending approvals section appears for users with manager role showing team leave requests awaiting action. Upload document supports passport, visa, Emirates ID copy, and professional certificates.\n\nLeave balances sync with HR Management configuration; approved leave blocks dentist availability in Doctors Schedule when integrated. Check expiring documents tab monthly for compliance.",
      "عند فتح بوابة HR، يرى الموظف بطاقات رصيد الإجازة: المستحق حسب السياسة والمستخدم في الدورة والمتبقي. نموذج طلب الإجازة يلتقط النوع (سنوية، مرضية، بدون راتب...) وتواريخ البداية/النهاية وخيارات نصف يوم والسبب للمدير.\n\nتبويب الحضور يعرض حاضر/غائب/متأخر كما سجّله المدير في إدارة HR — للقراءة لمعظم الموظفين. تبويب المستندات يعرض الملفات المرفوعة مع تواريخ الانتهاء؛ لوحة المنتهية تحذر قبل انتهاء الجواز أو التأشيرة.\n\nقسم الموافقات المعلقة يظهر للمديرين لطلبات الفريق. رفع مستند يدعم جواز وتأشيرة ونسخة هوية وشهادات مهنية.\n\nأرصدة الإجازة تتزامن مع إعداد إدارة HR؛ الإجازة المعتمدة تحجب توفر الطبيب في جدول الأطباء عند التكامل. راجع المستندات المنتهية شهرياً.",
    ),
    visuals: [
      { scene: "hr", title: T("HR portal layout", "تخطيط بوابة HR"), description: T("Leave balances (1), request form (2), pending approvals (3), expiring docs (4).", "أرصدة (1)، نموذج طلب (2)، موافقات معلقة (3)، مستندات منتهية (4).") },
      { scene: "generic-table", title: T("Attendance history", "تاريخ الحضور"), description: T("Daily status table read-only for staff.", "جدول حالة يومي للقراءة للموظف.") },
      { scene: "dashboard", title: T("Leave alerts", "تنبيهات الإجازة"), description: T("Dashboard shows pending leave for managers.", "اللوحة تعرض إجازات معلقة للمديرين.") },
    ],
    workflows: [
      {
        title: T("Submit annual leave request", "تقديم طلب إجازة سنوية"),
        steps: [
          { label: T("Check remaining balance", "تحقق من الرصيد المتبقي"), detail: T("Balance cards (1).", "بطاقات الرصيد (1).") },
          { label: T("Open leave request form", "افتح نموذج الطلب"), detail: T("Form panel (2).", "لوحة النموذج (2).") },
          { label: T("Select dates and type", "اختر التواريخ والنوع"), detail: T("Annual leave; avoid clinic peak days if possible.", "إجازة سنوية؛ تجنب ذروة العيادة إن أمكن.") },
          { label: T("Submit for approval", "قدّم للموافقة"), detail: T("Routes to manager in HR Management.", "يُوجّه للمدير في إدارة HR.") },
          { label: T("Track status", "تتبع الحالة"), detail: T("Pending until manager approves.", "معلق حتى موافقة المدير.") },
        ],
      },
    ],
    fields: [
      { name: T("Leave balances — Entitled", "أرصدة — مستحق"), description: T("Total annual leave days per policy for employee.", "إجمالي أيام الإجازة السنوية حسب السياسة."), location: T("Top KPI row", "صف المؤشرات"), example: T("30 days", "30 يوماً"), callout: 1 },
      { name: T("Leave balances — Used", "أرصدة — مستخدم"), description: T("Approved leave consumed in current cycle.", "إجازة معتمدة مستهلكة في الدورة."), callout: 1 },
      { name: T("Leave balances — Remaining", "أرصدة — متبقي"), description: T("Available days for new requests.", "أيام متاحة لطلبات جديدة."), callout: 1 },
      { name: T("Leave type", "نوع الإجازة"), description: T("Annual, sick, unpaid, emergency — may affect payroll.", "سنوية، مرضية، بدون راتب، طارئة — قد تؤثر على الراتب."), location: T("Request form (2)", "نموذج الطلب (2)"), callout: 2 },
      { name: T("Start / End date", "تاريخ البداية / النهاية"), description: T("Inclusive date range; half-day options if enabled.", "نطاق شامل؛ نصف يوم إن مفعّل."), location: T("Request form", "نموذج الطلب"), callout: 2 },
      { name: T("Leave reason", "سبب الإجازة"), description: T("Optional text for manager review.", "نص اختياري لمراجعة المدير."), location: T("Request form", "نموذج الطلب") },
      { name: T("Request status", "حالة الطلب"), description: T("Pending, Approved, Rejected.", "معلق، معتمد، مرفوض.") },
      { name: T("Pending approvals list", "قائمة الموافقات المعلقة"), description: T("Manager view of team requests (3).", "عرض المدير لطلبات الفريق (3)."), callout: 3 },
      { name: T("Attendance records", "سجلات الحضور"), description: T("Daily Present/Absent/Late as marked by admin.", "حاضر/غائب/متأخر يومياً كما سجّل المدير."), location: T("Attendance tab", "تبويب الحضور") },
      { name: T("Document upload", "رفع مستند"), description: T("Passport, visa, certificates with optional expiry.", "جواز، تأشيرة، شهادات مع انتهاء اختياري."), location: T("Documents tab", "تبويب المستندات") },
      { name: T("Expiring documents alert", "تنبيه مستندات منتهية"), description: T("Warns N days before document expiry (4).", "يحذر قبل N يوماً من الانتهاء (4)."), callout: 4 },
      { name: T("Employee ID link", "رابط معرف الموظف"), description: T("Ties portal user to HR Management employee record.", "يربط مستخدم البوابة بسجل الموظف في الإدارة.") },
    ],
    actions: [
      { label: T("Request leave", "طلب إجازة"), description: T("Submit new leave for manager approval.", "قدّم إجازة جديدة لموافقة المدير."), location: T("Request form (2)", "نموذج (2)"), steps: [T("Fill form.", "املأ النموذج."), T("Submit.", "قدّم.")], callout: 2 },
      { label: T("Upload document", "رفع مستند"), description: T("Add passport/visa/certificate.", "أضف جواز/تأشيرة/شهادة."), location: T("Documents tab", "تبويب المستندات") },
      { label: T("View attendance", "عرض الحضور"), description: T("Read-only monthly attendance.", "حضور شهري للقراءة."), location: T("Attendance tab", "تبويب الحضور") },
      { label: T("Cancel pending request", "إلغاء طلب معلق"), description: T("Withdraw before manager action.", "اسحب قبل إجراء المدير."), location: T("My requests list", "قائمة طلباتي") },
      { label: T("Approve leave (manager)", "الموافقة (مدير)"), description: T("From pending panel or HR Management.", "من اللوحة المعلقة أو إدارة HR."), location: T("Pending (3)", "المعلقة (3)"), callout: 3 },
      { label: T("Download document", "تنزيل مستند"), description: T("Retrieve uploaded file.", "استرجع الملف المرفوع."), location: T("Documents list", "قائمة المستندات") },
      { label: T("Check expiring docs", "راجع المنتهية"), description: T("Renew before expiry.", "جدّد قبل الانتهاء."), location: T("Expiring panel (4)", "لوحة المنتهية (4)"), callout: 4 },
      { label: T("View leave history", "عرض تاريخ الإجازات"), description: T("Past approved/rejected requests.", "طلبات سابقة معتمدة/مرفوضة."), location: T("Leave history section", "قسم التاريخ") },
    ],
    examples: [
      {
        title: T("Dentist requests leave before holiday", "طبيب يطلب إجازة قبل العيد"),
        context: T("Dr. Ali needs 5 days annual leave; 18 days remaining.", "الد. علي يحتاج 5 أيام؛ 18 متبقية."),
        steps: [
          T("Open HR Portal — verify 18 remaining.", "افتح البوابة — تحقق 18 متبقية."),
          T("Submit Annual leave Dec 20–24.", "قدّم سنوية 20–24 ديسمبر."),
          T("Manager approves in HR Management.", "المدير يوافق في إدارة HR."),
          T("Doctors Schedule shows leave block.", "جدول الأطباء يظهر ح block إجازة."),
        ],
        outcome: T("Leave approved; appointments blocked for those dates.", "إجازة معتمدة؛ المواعيد محجوبة لتلك التواريخ."),
      },
    ],
    tips: [
      { type: "tip", text: T("Check expiring documents tab to renew passport/visa before expiry.", "راجع المستندات المنتهية لتجديد الجواز/التأشيرة.") },
      { type: "warning", text: T("Submit leave early — manager approval required before Doctors Schedule updates.", "قدّم الإجازة مبكراً — موافقة المدير مطلوبة قبل تحديث جدول الأطباء.") },
      { type: "tip", text: T("Sick leave may require certificate upload in Documents tab.", "الإجازة المرضية قد تتطلب رفع شهادة في المستندات.") },
    ],
    related: [
      { path: "/employees", labelKey: "employees_access", reason: T("Manager approval and admin HR", "موافقة المدير وHR الإداري") },
      { path: "/doctors-schedule", labelKey: "doctors_schedule", reason: T("Approved leave affects availability", "الإجازة المعتمدة تؤثر على التوفر") },
      { path: "/payroll", labelKey: "payroll", reason: T("Unpaid leave may affect payroll deductions", "الإجازة بدون راتب قد تؤثر على الخصومات") },
    ],
  },
  {
    id: "employees",
    pageKey: "employees",
    title: T("HR Management", "إدارة الموارد البشرية"),
    purpose: T(
      "HR Management is the admin console for staff lifecycle in DCMS — employee records linked to system users, leave approval, daily attendance marking, organization structure, and the page-access matrix controlling which roles see Dashboard, Setup, Audit, and clinical modules.",
      "إدارة HR هي وحدة تحكم المدير لدورة حياة المو staff في DCMS — سجلات م linked بمستخدمي النظام وموافقة الإجازات وتسجيل الحضور اليومي والهيكل التنظيمي ومصفوفة صلاحيات الصفحات التي تتحكم بظهور اللوحة والإعداد والتدقيق والوحدات السريرية.",
    ),
    overview: T(
      "Tabs include Overview (HR KPIs), Users (link employees to login accounts and roles), Leave (approve/reject pending requests), Attendance (mark daily Present/Absent/Late per employee), Organization (departments/reporting lines), and Page Access (matrix of roles vs pages).\n\nApproving leave updates employee balance and may insert doctor leave into Doctors Schedule. Attendance feeds payroll context for deductions. Page Access overrides default role grants from Setup — restrict Setup and Audit to admin in production.\n\nCreate employee records before assigning system users. Roles map to SystemRole enum: admin, dentist, receptionist, accountant, inventory. Page access changes take effect on next login.\n\nPending leave count appears on Dashboard for managers.",
      "التبويبات: نظرة عامة (مؤشرات HR)، المستخدمون (ربط الموظفين بحسابات الدخول والأدوار)، الإجازات (موافقة/رفض)، الحضور (تسجيل يومي)، الهيكل (أقسام/خطوط إبلاغ)، صلاحيات الصفحات (مصفوفة أدوار مقابل صفحات).\n\nاعتماد الإجازة يحدّث الرصيد وقد يُدخل إجازة طبيب في جدول الأطباء. الحضور يغذي سياق الرواتب. صلاحيات الصفحات تتجاوز منح الإعداد الافتراضية — قيّد الإعداد والتدقيق على المدير في الإنتاج.\n\nأنشئ سجلات موظفين قبل ربط مستخدمي النظام. الأدوار: admin، dentist، receptionist، accountant، inventory. التغييرات تسري عند الدخول التالي.\n\nعدد الإجازات المعلقة يظهر في اللوحة للمديرين.",
    ),
    visuals: [
      { scene: "hr", title: T("Leave management", "إدارة الإجازات"), description: T("Balances and pending pattern mirrors employee portal.", "نمط الأرصدة والمعلقة يعكس بوابة الموظف.") },
      { scene: "generic-table", title: T("Attendance grid", "شبكة الحضور"), description: T("Daily status table for all staff.", "جدول حالة يومي لكل المو staff.") },
      { scene: "setup", title: T("Roles configuration", "إعداد الأدوار"), description: T("Default roles in Setup; Page Access overrides here.", "أدوار افتراضية في الإعداد؛ الصلاحيات تتجاوز هنا.") },
    ],
    workflows: [
      {
        title: T("Approve leave and update schedule", "اعتماد إجازة وتحديث الجدول"),
        steps: [
          { label: T("Open Leave tab", "افتح تبويب الإجازات"), detail: T("See pending requests.", "اعرض الطلبات المعلقة.") },
          { label: T("Review dates and balance", "راجع التواريخ والرصيد"), detail: T("Ensure sufficient remaining days.", "تأكد من أيام متبقية كافية.") },
          { label: T("Approve or reject", "وافق أو ارفض"), detail: T("Optional rejection note.", "ملاحظة رفض اختيارية.") },
          { label: T("Verify Doctors Schedule", "تحقق من جدول الأطباء"), detail: T("Dentist leave dates blocked.", "تواريخ إجازة الطبيب محجوبة.") },
        ],
      },
      {
        title: T("Configure page access for receptionist", "ضبط صلاحيات الاستقبال"),
        steps: [
          { label: T("Open Page Access tab", "افتح صلاحيات الصفحات"), detail: T("Matrix view.", "عرض مصفوفة.") },
          { label: T("Select receptionist role", "اختر دور الاستقبال"), detail: T("Row in matrix.", "صف في المصفوفة.") },
          { label: T("Enable patients, appointments, invoices", "فعّل المرضى والمواعيد والفواتير"), detail: T("Clinical front desk set.", "مجموعة مكتب أمامي.") },
          { label: T("Disable setup, audit, payroll", "عطّل الإعداد والتدقيق والرواتب"), detail: T("Security best practice.", "أفضل ممارسة أمنية.") },
          { label: T("Save matrix", "احفظ المصفوفة"), detail: T("Users re-login to apply.", "إعادة دخول لتطبيق.") },
        ],
      },
    ],
    fields: [
      { name: T("Employee record", "سجل الموظف"), description: T("Name, job title, department, hire date, linked user account.", "الاسم والمسمى والقسم وتاريخ التعيين وحساب م linked."), location: T("Users / Overview tabs", "تبوibات المستخدمين/النظرة") },
      { name: T("System role", "دور النظام"), description: T("admin, dentist, receptionist, accountant, inventory.", "admin، dentist، receptionist، accountant، inventory.") },
      { name: T("Leave approval queue", "طابور موافقة الإجازة"), description: T("Pending requests with employee, dates, type.", "طلبات معلقة بالموظف والتواريخ والنوع."), location: T("Leave tab", "تبويب الإجازات") },
      { name: T("Attendance date grid", "شبكة تاريخ الحضور"), description: T("Mark status per employee per day.", "علّم الحالة لكل موظف كل يوم."), location: T("Attendance tab", "تبويب الحضور") },
      { name: T("Organization chart", "الهيكل التنظيمي"), description: T("Departments and reporting manager links.", "أقسام وروابط المدير."), location: T("Organization tab", "تبويب الهيكل") },
      { name: T("Page access matrix", "مصفوفة صلاحيات الصفحات"), description: T("Checkboxes per role per PageKey.", "خانات لكل دور لكل PageKey."), location: T("Page Access tab", "تبويب الصلاحيات") },
      { name: T("Leave entitlement override", "تجاوز استحقاق الإجازة"), description: T("Per-employee annual days if different from default.", "أيام سنوية لكل موظف إن اختلفت.") },
      { name: T("User account link", "رابط حساب المستخدم"), description: T("Login email tied to employee.", "بريد الدخول مربوط بالموظف.") },
      { name: T("Active / terminated status", "نشط / منتهي"), description: T("Terminated excluded from payroll generation.", "المنتهي مستثنى من توليد الرواتب.") },
      { name: T("Document expiry tracking", "تتبع انتهاء المستندات"), description: T("Admin view of team expiring passports/visas.", "عرض المدير لجوازات/تأشيرات الفريق المنتهية.") },
    ],
    actions: [
      { label: T("Approve leave", "موافقة إجازة"), description: T("Accept pending request.", "اقبل الطلب المعلق."), location: T("Leave tab", "تبويب الإجازات") },
      { label: T("Reject leave", "رفض إجازة"), description: T("Decline with optional reason.", "ارفض مع سبب اختياري."), location: T("Leave tab", "تبويب الإجازات") },
      { label: T("Mark attendance", "تسجيل الحضور"), description: T("Set Present/Absent/Late for date.", "حدد حاضر/غائب/متأخر للتاريخ."), location: T("Attendance tab", "تبويب الحضور") },
      { label: T("Edit page access", "تعديل صلاحيات الصفحات"), description: T("Toggle role-page permissions.", "بدّل صلاحيات دور-صفحة."), location: T("Page Access tab", "تبويب الصلاحيات") },
      { label: T("Add employee", "إضافة موظف"), description: T("Create HR record.", "أنشئ سجل HR."), location: T("Users tab", "تبويب المستخدمين") },
      { label: T("Link user account", "ربط حساب مستخدم"), description: T("Assign login to employee.", "عيّن دخولاً للموظف."), location: T("User edit", "تعديل المستخدم") },
      { label: T("Set organization structure", "ضبط الهيكل"), description: T("Departments and managers.", "أقسام ومديرون."), location: T("Organization tab", "تبويب الهيكل") },
      { label: T("Bulk mark attendance", "تسجيل حضور جماعي"), description: T("Mark all present for date.", "علّم الكل حاضراً لتاريخ."), location: T("Attendance toolbar", "شريط الحضور") },
      { label: T("Export attendance CSV", "تصدير حضور CSV"), description: T("Monthly report.", "تقرير شهري."), location: T("Attendance tab", "تبويب الحضور") },
      { label: T("View employee documents", "عرض مستندات الموظف"), description: T("Admin review of uploads.", "مراجعة المدير للمرفوعات."), location: T("Employee detail", "تفاصيل الموظف") },
    ],
    examples: [
      {
        title: T("Lock down production access", "تقييد صلاحيات الإنتاج"),
        context: T("New clinic go-live; only admin sees Setup and Audit.", "إطلاق عيادة؛ المدير فقط يرى الإعداد والتدقيق."),
        steps: [
          T("Page Access → disable Setup for all except admin.", "الصلاحيات → عطّل الإعداد للجميع except المدير."),
          T("Disable Audit for non-admin.", "عطّل التدقيق لغير المدير."),
          T("Receptionist: patients, appointments, invoices only.", "الاستقبال: مرضى ومواعيد وفواتير فقط."),
          T("Staff re-login.", "إعادة دخول المو staff."),
        ],
        outcome: T("Least-privilege access aligned with UAE clinic security practice.", "صلاحيات minimum aligned مع ممارسة أمن العيادة."),
      },
    ],
    tips: [
      { type: "warning", text: T("Restrict Setup and Audit to admin role only in production.", "قيّد الإعداد والتدقيق على المدير في الإنتاج.") },
      { type: "tip", text: T("Approve dentist leave before patients book — check Doctors Schedule sync.", "اعتمد إجازة الطبيب قبل حجز المرضى — تحقق من جدول الأطباء.") },
      { type: "error", text: T("Page access matrix overrides defaults — document your matrix after changes.", "مصفوفة الصلاحيات تتجاوز الافتراض — وثّق المصفوفة بعد التغيير.") },
    ],
    related: [
      { path: "/payroll", labelKey: "payroll", reason: T("Monthly payroll from employee records", "الرواتب الشهرية من سجلات الموظفين") },
      { path: "/hr", labelKey: "hr", reason: T("Employee self-service portal", "بوابة الخدمة الذاتية") },
      { path: "/doctors-schedule", labelKey: "doctors_schedule", reason: T("Leave affects dentist availability", "الإجازة تؤثر على توفر الأطباء") },
      { path: "/setup", labelKey: "setup", reason: T("Default role definitions", "تعريفات الأدوار الافتراضية") },
    ],
  },
  {
    id: "payroll",
    pageKey: "payroll",
    title: T("Payroll", "الرواتب"),
    purpose: T(
      "Payroll generates and manages monthly salary runs for clinic staff — basic salary, allowances, deductions, and net pay per employee. Accountants use it to produce draft payroll by period, review adjustments, mark as paid, and export breakdowns for bank transfer processing.",
      "الرواتب تولّد وتدير دورات الرواتب الشهرية لطاقم العيادة — الأساسي والبدلات والخصومات والصافي لكل موظف. المحاسبون يُنتجون مسودات بالفترة ويراجعون التعديلات ويحدّدون كمدفوعة ويصدّرون التفصيل للتحويل البنكي.",
    ),
    overview: T(
      "Select period (YYYY-MM) and Generate payroll to create draft rows for all active employees from HR records. Side panel shows employee breakdown: basic, housing/transport allowances, unpaid leave deductions, other deductions, gross, net pay.\n\nEdit draft lines before marking paid — adjustments for overtime or penalties. Mark paid finalizes status for the period; regenerate blocked if already paid unless admin reverses. Export CSV for bank WPS or external accounting.\n\nPayroll respects terminated employee exclusion and attendance-derived deductions when configured. Net pay = basic + allowances - deductions. Period locking prevents duplicate generation for same month.\n\nCoordinate with HR Management for salary component updates on employee records.",
      "اختر الفترة (YYYY-MM) وولّد الرواتب لإنشاء مسودات لكل الموظفين النشطين من سجلات HR. اللوحة الجانبية تعرض التفصيل: أساسي وبدلات سكن/مواصلات وخصومات إجازة بدون راتب وخصومات أخرى وإجمالي وصافي.\n\nعدّل مسودات قبل التحديد كمدفوعة — تعديلات overtime أو جزاءات. التحديد كمدفوعة ينهي الحالة؛ إعادة التوليد محظورة إن دُفعت. تصدير CSV لـ WPS أو محاسبة خارجية.\n\nالرواتب تستثني الم terminated وتطبّق خصومات الحضور عند الت configure. الصافي = أساسي + بدلات - خصومات. قفل الفترة يمنع توليداً مكرراً.\n\nنسّق مع إدارة HR لتحديث مكونات الراتب.",
    ),
    visuals: [
      { scene: "generic-table", title: T("Payroll period table", "جدول فترة الرواتب"), description: T("Employee rows with basic, deductions, net.", "صفوف موظفين بالأساسي والخصومات والصافي.") },
      { scene: "hr", title: T("Employee source data", "مصدر بيانات الموظف"), description: T("Salaries from HR Management records.", "الرواتب من سجلات إدارة HR.") },
      { scene: "reports", title: T("Export for accounting", "تصدير للمحاسبة"), description: T("CSV export similar to Reports workflow.", "تصدير CSV مشابه لمسار التقارير.") },
    ],
    workflows: [
      {
        title: T("Monthly payroll run", "دورة رواتب شهرية"),
        steps: [
          { label: T("Select period", "اختر الفترة"), detail: T("YYYY-MM e.g. 2026-03.", "YYYY-MM مثل 2026-03.") },
          { label: T("Generate payroll", "ولّد الرواتب"), detail: T("Creates draft for active staff.", "ينشئ مسودة للنشطين.") },
          { label: T("Review each employee panel", "راجع لوحة كل موظف"), detail: T("Verify basic, allowances, deductions.", "تحقق الأساسي والبدلات والخصومات.") },
          { label: T("Adjust if needed", "عدّل إن لزم"), detail: T("Edit draft lines.", "عدّل مسودات.") },
          { label: T("Mark paid", "حدّد كمدفوع"), detail: T("After bank transfer.", "بعد التحويل البنكي.") },
          { label: T("Export CSV archive", "صدّر CSV للأرشيف"), detail: T("Store for audit.", "احفظ للتدقيق.") },
        ],
      },
    ],
    fields: [
      { name: T("Period (YYYY-MM)", "الفترة"), description: T("Payroll month identifier; one run per period typical.", "معرف شهر الراتب؛ دورة واحدة typical."), example: T("2026-03", "2026-03") },
      { name: T("Basic salary", "الراتب الأساسي"), description: T("Contract base from employee record.", "الأساس من سجل الموظف."), example: T("AED 12,000", "12,000 AED") },
      { name: T("Allowances", "البدلات"), description: T("Housing, transport, other fixed allowances.", "سكن، مواصلات، بدلات ثابتة.") },
      { name: T("Deductions", "الخصومات"), description: T("Unpaid leave, advances, penalties.", "إجازة بدون راتب، سلف، جزاءات.") },
      { name: T("Gross pay", "إجمالي الراتب"), description: T("Basic + allowances before deductions.", "أساسي + بدلات قبل الخصومات.") },
      { name: T("Net pay", "صافي الراتب"), description: T("Final transfer amount.", "مبلغ التحويل النهائي."), example: T("AED 11,400", "11,400 AED") },
      { name: T("Payroll status", "حالة الرواتب"), description: T("Draft or Paid for period.", "مسودة أو مدفوعة للفترة.") },
      { name: T("Employee headcount", "عدد الموظفين"), description: T("Active employees in run.", "موظفون نشطون في الدورة.") },
      { name: T("Side panel breakdown", "تفصيل اللوحة الجانبية"), description: T("Line-by-line salary components.", "مكونات الراتب سطراً بسطر.") },
      { name: T("Payment date", "تاريخ الدفع"), description: T("When marked paid.", "عند التحديد كمدفوع.") },
    ],
    actions: [
      { label: T("Generate payroll", "توليد الرواتب"), description: T("Create draft rows for period.", "أنشئ مسودات للفترة."), location: T("Toolbar", "شريط الأدوات"), steps: [T("Pick period.", "اختر الفترة."), T("Generate.", "ولّد.")] },
      { label: T("Edit draft line", "تعديل مسودة"), description: T("Adjust amounts before paid.", "عدّل المبالغ قبل الدفع."), location: T("Row click → panel", "نقر صف → لوحة") },
      { label: T("Mark paid", "تحديد كمدفوع"), description: T("Finalize period.", "أنهِ الفترة."), location: T("Period actions", "إجراءات الفترة") },
      { label: T("Export CSV", "تصدير CSV"), description: T("Bank/accounting export.", "تصدير بنك/محاسبة."), location: T("Toolbar", "شريط الأدوات") },
      { label: T("View employee detail", "عرض تفاصيل موظف"), description: T("Breakdown in side panel.", "تفصيل في اللوحة."), location: T("Table row", "صف الجدول") },
      { label: T("Regenerate draft", "إعادة توليد مسودة"), description: T("If not yet paid — refreshes from HR.", "إن لم تُدفع — يحدّث من HR."), location: T("Draft period", "فترة مسودة") },
      { label: T("Print payslip", "طباعة قسيمة"), description: T("Employee payslip if supported.", "قسيمة موظف إن وُجدت."), location: T("Employee panel", "لوحة الموظف") },
      { label: T("Compare to prior month", "قارن بالشهر السابق"), description: T("Review variance.", "راجع الفروق."), location: T("Period selector", "محدد الفترة") },
    ],
    examples: [
      {
        title: T("March 2026 payroll", "رواتب مارس 2026"),
        context: T("12 active employees; one unpaid leave deduction.", "12 موظفاً؛ خصم إجازة بدون راتب واحدة."),
        steps: [
          T("Generate 2026-03.", "ولّد 2026-03."),
          T("Review deduction for Dr. Sara unpaid day.", "راجع خصم يوم الد. سara."),
          T("Export CSV for bank.", "صدّر CSV للبنك."),
          T("Mark paid after transfer.", "حدّد مدفوعة بعد التحويل."),
        ],
        outcome: T("Period closed; audit trail in payroll status.", "الفترة مغلقة؛ مسار في حالة الرواتب."),
      },
    ],
    tips: [
      { type: "warning", text: T("Verify attendance and leave in HR Management before generating.", "تحقق الحضور والإجازة في إدارة HR قبل التوليد.") },
      { type: "tip", text: T("Export CSV before Mark paid as archive copy.", "صدّر CSV قبل التحديد كمدفوعة نسخة أرشيف.") },
      { type: "error", text: T("Mark paid is difficult to reverse — review drafts carefully.", "التحديد كمدفوعة صعب التراجع — راجع المسودات.") },
    ],
    related: [
      { path: "/employees", labelKey: "employees_access", reason: T("Salary components and active staff", "مكونات الراتب والموظفون النشطون") },
      { path: "/hr", labelKey: "hr", reason: T("Leave affecting deductions", "الإجازة المؤثرة على الخصومات") },
      { path: "/reports", labelKey: "reports", reason: T("Financial reporting context", "سياق التقارير المالية") },
    ],
  },
];
