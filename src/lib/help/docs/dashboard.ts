import type { PageHelpDoc } from "../page-help.types";
import { T } from "../help-utils";

export const dashboardDocs: PageHelpDoc[] = [
  {
    id: "dashboard",
    pageKey: "dashboard",
    title: T("Dashboard", "لوحة التحكم"),
    purpose: T(
      "The Dashboard is your daily command center for DCMS (Dental Clinic Management System). It surfaces role-specific KPIs, operational alerts, and trend charts so you can spot issues before they affect patients or revenue. Use it to start each shift with a clear picture of appointments, collections, inventory, claims, and HR items that need attention.",
      "لوحة التحكم هي مركز القيادة اليومي لنظام DCMS (نظام إدارة العيادة السنية). تعرض مؤشرات أداء حسب دورك، تنبيهات تشغيلية، ومخططات اتجاه لتكتشف المشكلات قبل أن تؤثر على المرضى أو الإيرادات. استخدمها في بداية كل وردية للحصول على صورة واضحة عن المواعيد والتحصيل والمخزون والمطالبات وشؤون الموارد البشرية.",
    ),
    overview: T(
      "When you sign in, the Dashboard adapts its widgets to your system role — admin, dentist, receptionist, accountant, or inventory manager. KPI cards summarize patients registered, today's appointments, revenue collected, and outstanding invoice balances; clicking a card deep-links to the relevant module.\n\nAlert cards highlight actionable items: low-stock inventory SKUs below reorder level, insurance claims rejected by DOH validation, pending leave requests awaiting manager approval, and overdue issued/partial invoices. These alerts respect your page-access permissions.\n\nTrend panels show a 14-day revenue chart (from paid invoice amounts) and a 7-day appointment volume chart. The welcome banner displays your name, role subtitle, and quick-action buttons to add patients, book appointments, or create invoices without navigating the sidebar.\n\nYou can customize which widgets appear and their order via the widget customizer; your layout is saved per user in the browser. Voided invoices are excluded from outstanding-balance KPIs and alerts.",
      "عند تسجيل الدخول، تتكيف الودجات مع دورك — مدير، طبيب، استقبال، محاسب، أو مسؤول مخزون. بطاقات المؤشرات تلخص المرضى المسجلين ومواعيد اليوم والإيرادات المحصّلة والأرصدة المستحقة؛ النقر على بطاقة ينقلك للوحدة ذات الصلة.\n\nبطاقات التنبيه تُبرز عناصر تتطلب إجراء: أصناف مخزون دون حد إعادة الطلب، مطالبات تأمين مرفوضة بتحقق DOH، طلبات إجازة بانتظار موافقة المدير، وفواتير صادرة/جزئية متأخرة. هذه التنبيهات تحترم صلاحيات الوصول للصفحات.\n\nلوحات الاتجاه تعرض مخطط إيرادات 14 يوماً (من مبالغ الفواتير المدفوعة) ومخطط حجم مواعيد 7 أيام. شريط الترحيب يعرض اسمك ودورك وأزرار إجراءات سريعة لإضافة مرضى أو حجز مواعيد أو إنشاء فواتير دون التنقل من الشريط الجانبي.\n\nيمكنك تخصيص الودجات الظاهرة وترتيبها عبر مخصص الودجات؛ يُحفظ التخطيط لكل مستخدم في المتصفح. الفواتير الملغاة مستثناة من مؤشرات وإنذارات الرصيد المستحق.",
    ),
    visuals: [
      {
        scene: "dashboard",
        title: T("Main dashboard layout", "تخطيط لوحة التحكم الرئيسية"),
        description: T(
          "The welcome banner (1), KPI row (2), alert strip (3), revenue trend chart (4), and widget customizer button (5) form the default admin view.",
          "شريط الترحيب (1) وصف المؤشرات (2) وشريط التنبيهات (3) ومخطط الإيرادات (4) وزر تخصيص الودجات (5) يشكلون العرض الافتراضي للمدير.",
        ),
      },
      {
        scene: "reports",
        title: T("Cross-module KPIs", "مؤشرات متعددة الوحدات"),
        description: T(
          "Dashboard KPIs mirror the Operations Summary report — use Reports for drill-down with date filters and CSV export.",
          "مؤشرات لوحة التحكم تعكس تقرير الملخص التشغيلي — استخدم التقارير للتفصيل بمرشحات التاريخ وتصدير CSV.",
        ),
      },
      {
        scene: "invoices",
        title: T("Revenue and outstanding balance", "الإيرادات والرصيد المستحق"),
        description: T(
          "Revenue KPI reflects collected payments; outstanding balance sums issued and partial invoices with remaining balance.",
          "مؤشر الإيرادات يعكس المدفوعات المحصّلة؛ الرصيد المستحق يجمع الفواتير الصادرة والجزئية ذات المتبقي.",
        ),
      },
    ],
    workflows: [
      {
        title: T("Morning clinic readiness check", "فحص جاهزية العيادة الصباحي"),
        description: T(
          "Reception and clinical leads run this workflow at the start of each day to ensure schedules, stock, and billing are aligned.",
          "يشغّل الاستقبال والقيادة السريرية هذا المسار في بداية كل يوم لضمان توافق الجداول والمخزون والفوترة.",
        ),
        steps: [
          {
            label: T("Open Dashboard", "افتح لوحة التحكم"),
            detail: T(
              "Sign in and land on Dashboard — your role determines which widgets and alerts are visible.",
              "سجّل الدخول وستصل للوحة التحكم — دورك يحدد الودجات والتنبيهات الظاهرة.",
            ),
          },
          {
            label: T("Review today's appointments KPI", "راجع مؤشر مواعيد اليوم"),
            detail: T(
              "Click the appointments card to jump to the Calendar tab and confirm dentist columns match Doctors Schedule availability.",
              "انقر بطاقة المواعيد للانتقال لتبويب التقويم وتأكد أن أعمدة الأطباء تطابق جدول الأطباء.",
            ),
          },
          {
            label: T("Scan alert strip", "راجع شريط التنبيهات"),
            detail: T(
              "Address low-stock items, rejected DOH claims, pending leave, and overdue invoices in priority order.",
              "عالج نقص المخزون والمطالبات المرفوضة والإجازات المعلقة والفواتير المتأخرة حسب الأولوية.",
            ),
          },
          {
            label: T("Check revenue trend", "تحقق من اتجاه الإيرادات"),
            detail: T(
              "Compare the 14-day chart to your weekly target; dips may indicate unbilled completed treatments.",
              "قارن مخطط 14 يوماً بالهدف الأسبوعي؛ الانخفاض قد يعني علاجات مكتملة غير مفوترة.",
            ),
          },
          {
            label: T("Use quick actions if needed", "استخدم الإجراءات السريعة عند الحاجة"),
            detail: T(
              "Add walk-in patients or book same-day slots from the welcome banner without leaving the page.",
              "أضف مرضى بدون موعد أو احجز مواعيد اليوم من شريط الترحيب دون مغادرة الصفحة.",
            ),
          },
        ],
      },
      {
        title: T("Customize your widget layout", "تخصيص تخطيط الودجات"),
        steps: [
          {
            label: T("Open widget customizer", "افتح مخصص الودجات"),
            detail: T(
              "Click the customize button in the welcome banner area (callout 5).",
              "انقر زر التخصيص في منطقة شريط الترحيب (دليل 5).",
            ),
          },
          {
            label: T("Toggle widgets on/off", "فعّل/عطّل الودجات"),
            detail: T(
              "Hide charts or alerts you do not need; dentists often hide payroll-related panels.",
              "أخفِ المخططات أو التنبيهات غير اللازمة؛ الأطباء غالباً يخفون لوحات الرواتب.",
            ),
          },
          {
            label: T("Reorder panels", "أعد ترتيب اللوحات"),
            detail: T(
              "Drag widgets to prioritize alerts above charts or vice versa.",
              "اسحب الودجات لإعطاء الأولوية للتنبيهات فوق المخططات أو العكس.",
            ),
          },
          {
            label: T("Save automatically", "يُحفظ تلقائياً"),
            detail: T(
              "Layout persists per user in local storage — repeat on each browser or device you use.",
              "يُحفظ التخطيط لكل مستخدم في التخزين المحلي — كرر على كل متصفح أو جهاز.",
            ),
          },
        ],
      },
    ],
    fields: [
      {
        name: T("Welcome banner", "شريط الترحيب"),
        description: T(
          "Displays your display name, role subtitle (e.g. Receptionist), and contextual greeting. Houses quick-action buttons for common tasks.",
          "يعرض اسمك المعروض وعنوان دورك (مثل موظف استقبال) وتحية سياقية. يضم أزرار إجراءات سريعة للمهام الشائعة.",
        ),
        location: T("Top of Dashboard, full-width gradient card", "أعلى لوحة التحكم، بطاقة متدرجة بعرض كامل"),
        example: T("Welcome, Sara Al Nuaimi — Receptionist", "مرحباً، سara النعيمي — استقبال"),
        callout: 1,
      },
      {
        name: T("KPI cards — Patients", "بطاقة المؤشر — المرضى"),
        description: T(
          "Total active patient records in the system. Clicking navigates to the Patients list with filters cleared.",
          "إجمالي سجلات المرضى النشطة في النظام. النقر ينقل لقائمة المرضى بمرشحات فارغة.",
        ),
        location: T("First row below welcome banner", "الصف الأول أسفل شريط الترحيب"),
        example: T("128 patients", "128 مريضاً"),
        callout: 2,
      },
      {
        name: T("KPI cards — Appointments today", "بطاقة المؤشر — مواعيد اليوم"),
        description: T(
          "Count of appointments scheduled for the current calendar date across all dentists. Includes confirmed and pending statuses.",
          "عدد المواعيد المجدولة للتاريخ الحالي لجميع الأطباء. يشمل الحالات المؤكدة والمعلقة.",
        ),
        location: T("KPI row, second card", "صف المؤشرات، البطاقة الثانية"),
        example: T("24 today", "24 اليوم"),
        callout: 2,
      },
      {
        name: T("KPI cards — Revenue collected", "بطاقة المؤشر — الإيرادات المحصّلة"),
        description: T(
          "Sum of payments recorded in the selected period (typically current month). VAT-inclusive amounts from invoice payment ledger.",
          "مجموع المدفوعات المسجلة في الفترة المختارة (عادة الشهر الحالي). مبالغ شاملة VAT من سجل مدفوعات الفواتير.",
        ),
        location: T("KPI row, third card", "صف المؤشرات، البطاقة الثالثة"),
        example: T("AED 45,200 collected", "45,200 AED محصّل"),
        callout: 2,
      },
      {
        name: T("KPI cards — Outstanding balance", "بطاقة المؤشر — الرصيد المستحق"),
        description: T(
          "Total remaining balance on issued and partial invoices. Draft and void invoices are excluded from this figure.",
          "إجمالي المتبقي على الفواتير الصادرة والجزئية. مسودات والفواتير الملغاة مستثناة.",
        ),
        location: T("KPI row, fourth card", "صف المؤشرات، البطاقة الرابعة"),
        example: T("AED 8,350 due", "8,350 AED مستحق"),
        callout: 2,
      },
      {
        name: T("Alert strip — Low stock", "شريط التنبيه — نقص المخزون"),
        description: T(
          "Lists inventory SKUs where quantity on hand is at or below reorder level. Visible to admin and inventory roles.",
          "يعرض أصناف المخزون التي الكمية فيها عند أو دون حد إعادة الطلب. يظهر للمدير ومسؤول المخزون.",
        ),
        location: T("Below KPI row, warning-styled banner", "أسفل صف المؤشرات، شريط تحذيري"),
        example: T("3 items below reorder level", "3 أصناف دون حد إعادة الطلب"),
        callout: 3,
      },
      {
        name: T("Alert strip — Rejected claims", "شريط التنبيه — مطالبات مرفوضة"),
        description: T(
          "Insurance claims in Rejected status after DOH/Shafafiya validation or payer response. Accountant and admin see this alert.",
          "مطالبات تأمين بحالة مرفوضة بعد تحقق DOH/Shafafiya أو رد الدافع. يراه المحاسب والمدير.",
        ),
        location: T("Alert strip, clickable row", "شريط التنبيه، صف قابل للنقر"),
        example: T("2 claims need correction", "مطالبتان تحتاجان تصحيحاً"),
        callout: 3,
      },
      {
        name: T("Alert strip — Pending leave", "شريط التنبيه — إجازات معلقة"),
        description: T(
          "Leave requests awaiting manager approval. Links to HR Management → Leave tab for admins.",
          "طلبات إجازة بانتظار موافقة المدير. يربط بإدارة HR → تبويب الإجازات للمديرين.",
        ),
        location: T("Alert strip", "شريط التنبيه"),
        example: T("4 leave requests pending", "4 طلبات إجازة معلقة"),
        callout: 3,
      },
      {
        name: T("Alert strip — Overdue invoices", "شريط التنبيه — فواتير متأخرة"),
        description: T(
          "Issued or partial invoices past due date with remaining balance. Helps front desk follow up on patient payments.",
          "فواتير صادرة أو جزئية تجاوزت تاريخ الاستحقاق مع رصيد متبقٍ. يساعد الاستقبال في متابعة المدفوعات.",
        ),
        location: T("Alert strip", "شريط التنبيه"),
        example: T("5 invoices overdue", "5 فواتير متأخرة"),
        callout: 3,
      },
      {
        name: T("Revenue trend chart", "مخطط اتجاه الإيرادات"),
        description: T(
          "Bar chart of daily collected revenue for the last 14 days. Data sourced from invoice payment records, not draft invoices.",
          "مخطط أعمدة للإيرادات اليومية المحصّلة لآخر 14 يوماً. البيانات من مدفوعات الفواتير وليس المسودات.",
        ),
        location: T("Middle panel, left or full width depending on layout", "لوحة وسطى، يسار أو عرض كامل حسب التخطيط"),
        example: T("Peak on Thursday: AED 6,200", "ذروة الخميس: 6,200 AED"),
        callout: 4,
      },
      {
        name: T("Appointment volume chart", "مخطط حجم المواعيد"),
        description: T(
          "7-day bar chart of scheduled appointment count. Useful for spotting quiet days and staffing gaps.",
          "مخطط أعمدة 7 أيام لعدد المواعيد المجدولة. مفيد لاكتشاف الأيام الهادئة وفجوات الت staffing.",
        ),
        location: T("Middle panel, adjacent to revenue chart", "لوحة وسطى، بجانب مخطط الإيرادات"),
        example: T("Tuesday: 18 appointments", "الثلاثاء: 18 موعداً"),
      },
      {
        name: T("Widget customizer", "مخصص الودجات"),
        description: T(
          "Opens a panel to show, hide, and reorder dashboard widgets. Each user's preferences are stored independently.",
          "يفتح لوحة لإظهار وإخفاء وإعادة ترتيب ودجات لوحة التحكم. تفضيلات كل مستخدم تُحفظ ب independently.",
        ),
        location: T("Welcome banner, top-right icon/button", "شريط الترحيب، أيقونة/زر أعلى اليمين"),
        callout: 5,
      },
      {
        name: T("Quick action — Add patient", "إجراء سريع — إضافة مريض"),
        description: T(
          "Shortcut to open the new patient form. Same fields as Patients → Add Patient including Emirates ID and insurance.",
          "اختصار لفتح نموذج مريض جديد. نفس حقول المرضى → إضافة مريض بما فيها الهوية والتأمين.",
        ),
        location: T("Welcome banner action row", "صف الإجراءات في شريط الترحيب"),
        example: T("+ Patient", "+ مريض"),
        callout: 1,
      },
      {
        name: T("Quick action — Book appointment", "إجراء سريع — حجز موعد"),
        description: T(
          "Opens the quick-book side panel on Appointments with conflict detection and optional recurring series.",
          "يفتح لوحة الحجز السريع في المواعيد مع كشف التعارض وسلسلة متكررة اختيارية.",
        ),
        location: T("Welcome banner action row", "صف الإجراءات في شريط الترحيب"),
        example: T("+ Appointment", "+ موعد"),
        callout: 1,
      },
      {
        name: T("Role-based visibility", "الظهور حسب الدور"),
        description: T(
          "Widgets and alerts respect the page-access matrix configured in HR Management. Inventory alerts hide from dentists by default.",
          "الودجات والتنبيهات تحترم مصفوفة الصلاحيات في إدارة HR. تنبيهات المخزون مخفية عن الأطباء افتراضياً.",
        ),
        location: T("Entire Dashboard — controlled by Setup roles and Page Access", "لوحة التحكم كاملة — تُتحكم عبر الأدوار وصلاحيات الصفحات"),
        example: T("Accountant sees claims alerts; inventory sees stock alerts", "المحاسب يرى تنبيهات المطالبات؛ المخزون يرى تنبيهات الأصناف"),
      },
    ],
    actions: [
      {
        label: T("Customize widgets", "تخصيص الودجات"),
        description: T(
          "Open the widget panel to toggle KPI cards, charts, and alert sections on or off and drag to reorder.",
          "افتح لوحة الودجات لتفعيل/تعطيل بطاقات المؤشرات والمخططات والتنبيهات واسحب لإعادة الترتيب.",
        ),
        location: T("Welcome banner → customize icon (5)", "شريط الترحيب → أيقونة التخصيص (5)"),
        steps: [
          T("Click the customize button in the banner.", "انقر زر التخصيص في الشريط."),
          T("Toggle widgets using checkboxes.", "فعّل/عطّل الودجات بالخانات."),
          T("Drag panels to reorder.", "اسحب اللوحات لإعادة الترتيب."),
          T("Close panel — changes save automatically.", "أغلق اللوحة — التغييرات تُحفظ تلقائياً."),
        ],
        callout: 5,
      },
      {
        label: T("Jump to module from KPI", "الانتقال للوحدة من المؤشر"),
        description: T(
          "Click any KPI card to navigate directly to Patients, Appointments, Invoices, or filtered invoice list.",
          "انقر أي بطاقة مؤشر للانتقال مباشرة للمرضى أو المواعيد أو الفواتير أو قائمة مفلترة.",
        ),
        location: T("KPI row (2)", "صف المؤشرات (2)"),
        steps: [
          T("Identify the KPI you need.", "حدد المؤشر المطلوب."),
          T("Click the card body.", "انقر جسم البطاقة."),
          T("Land on the related page with context applied.", "تصل للصفحة ذات الصلة بسياق مطبّق."),
        ],
        callout: 2,
      },
      {
        label: T("Resolve low-stock alert", "معالجة تنبيه نقص المخزون"),
        description: T(
          "Click the low-stock alert to open Inventory with low-stock filter or create a purchase order.",
          "انقر تنبيه النقص لفتح المخزون بمرشح النقص أو إنشاء أمر شراء.",
        ),
        location: T("Alert strip (3)", "شريط التنبيه (3)"),
        steps: [
          T("Click the low-stock alert row.", "انقر صف تنبيه النقص."),
          T("Review SKUs and reorder levels.", "راجع الأصناف وحدود إعادة الطلب."),
          T("Create PO or adjust stock as needed.", "أنشئ أمر شراء أو عدّل المخزون."),
        ],
        callout: 3,
      },
      {
        label: T("Fix rejected claims", "إصلاح المطالبات المرفوضة"),
        description: T(
          "Navigate from alert to Claims list filtered by Rejected status; validate DOH and re-export XML.",
          "انتقل من التنبيه لقائمة المطالبات مفلترة بمرفوض؛ تحقق DOH وأعد تصدير XML.",
        ),
        location: T("Alert strip → Claims", "شريط التنبيه → المطالبات"),
        steps: [
          T("Click rejected-claims alert.", "انقر تنبيه المطالبات المرفوضة."),
          T("Open claim and review validation errors.", "افتح المطالبة وراجع أخطاء التحقق."),
          T("Correct Emirates ID, diagnosis codes, or amounts.", "صحّح الهوية أو أكواد التشخيص أو المبالغ."),
          T("Re-validate and export DOH XML.", "أعد التحقق وصدّر DOH XML."),
        ],
      },
      {
        label: T("Approve pending leave", "الموافقة على إجازات معلقة"),
        description: T(
          "Managers click the leave alert to open HR Management Leave tab for approve/reject actions.",
          "المديرون ينقرون تنبيه الإجازة لفتح تبويب الإجازات في إدارة HR للموافقة/الرفض.",
        ),
        location: T("Alert strip → Employees / Leave", "شريط التنبيه → الموظفون / الإجازات"),
        steps: [
          T("Click pending leave alert.", "انقر تنبيه الإجازات المعلقة."),
          T("Review dates and remaining balance.", "راجع التواريخ والرصيد المتبقي."),
          T("Approve or reject with optional note.", "وافق أو ارفض مع ملاحظة اختيارية."),
        ],
      },
      {
        label: T("Follow up overdue invoices", "متابعة الفواتير المتأخرة"),
        description: T(
          "Open invoices with balance filter from alert; call patients or record partial payments at desk.",
          "افتح الفواتير بمرشح الرصيد من التنبيه؛ اتصل بالمرضى أو سجّل مدفوعات جزئية.",
        ),
        location: T("Alert strip → Invoices (Has balance)", "شريط التنبيه → الفواتير (لها رصيد)"),
        steps: [
          T("Click overdue invoices alert.", "انقر تنبيه الفواتير المتأخرة."),
          T("Sort by due date.", "رتّب حسب تاريخ الاستحقاق."),
          T("Open invoice detail and record payment or send reminder.", "افتح تفاصيل الفاتورة وسجّل دفعة أو أرسل تذكيراً."),
        ],
      },
      {
        label: T("Add patient (quick action)", "إضافة مريض (إجراء سريع)"),
        description: T(
          "Create a new EMR record from the banner without navigating away from Dashboard.",
          "أنشئ سجل EMR جديد من الشريط دون مغادرة لوحة التحكم.",
        ),
        location: T("Welcome banner (1)", "شريط الترحيب (1)"),
        steps: [
          T("Click + Patient in banner.", "انقر + مريض في الشريط."),
          T("Fill name, phone, optional Emirates ID.", "املأ الاسم والهاتف والهوية اختيارياً."),
          T("Save — patient appears in Patients list.", "احفظ — يظهر المريض في القائمة."),
        ],
        callout: 1,
      },
      {
        label: T("Book appointment (quick action)", "حجز موعد (إجراء سريع)"),
        description: T(
          "Opens Appointments quick-book with patient search, dentist selection, and 30-minute slot grid.",
          "يفتح الحجز السريع مع بحث المريض واختيار الطبيب وشبكة فترات 30 دقيقة.",
        ),
        location: T("Welcome banner (1)", "شريط الترحيب (1)"),
        steps: [
          T("Click + Appointment.", "انقر + موعد."),
          T("Search patient and pick dentist/time.", "ابحث عن المريض واختر الطبيب/الوقت."),
          T("Save — appointment appears on calendar.", "احفظ — يظهر الموعد في التقويم."),
        ],
        callout: 1,
      },
      {
        label: T("Create invoice (quick action)", "إنشاء فاتورة (إجراء سريع)"),
        description: T(
          "Shortcut to new manual invoice or Bill from Treatments workflow for completed unbilled procedures.",
          "اختصار لفاتورة يدوية جديدة أو فوترة من العلاجات للإجراءات المكتملة غير المفوترة.",
        ),
        location: T("Welcome banner (1)", "شريط الترحيب (1)"),
        steps: [
          T("Click + Invoice in banner.", "انقر + فاتورة في الشريط."),
          T("Choose manual invoice or bill from treatments.", "اختر فاتورة يدوية أو فوترة من العلاجات."),
          T("Issue with VAT 5% and record payment if paid at desk.", "أصدر مع VAT 5% وسجّل الدفع إن دُفع عند المكتب."),
        ],
      },
      {
        label: T("Analyze revenue trend", "تحليل اتجاه الإيرادات"),
        description: T(
          "Hover or inspect the 14-day chart; cross-check with Reports → Invoices for date-range detail.",
          "مرّر أو افحص مخطط 14 يوماً؛ قارن مع التقارير → الفواتير لتفصيل النطاق.",
        ),
        location: T("Revenue chart panel (4)", "لوحة مخطط الإيرادات (4)"),
        steps: [
          T("Note dips or spikes in the chart.", "لاحظ الانخفاضات أو الذروات."),
          T("Open Reports with matching date range.", "افتح التقارير بنطاق تاريخ مطابق."),
          T("Export CSV for accountant review.", "صدّر CSV لمراجعة المحاسب."),
        ],
        callout: 4,
      },
      {
        label: T("Switch language", "تبديل اللغة"),
        description: T(
          "Dashboard labels follow the global EN/AR toggle in the app header; help panel respects the same language.",
          "تسميات لوحة التحكم تتبع مفتاح EN/AR في رأس التطبيق؛ لوحة المساعدة تحترم نفس اللغة.",
        ),
        location: T("App header language switch", "مفتاح اللغة في رأس التطبيق"),
      },
    ],
    examples: [
      {
        title: T("Receptionist start-of-day routine", "روتين بداية اليوم للاستقبال"),
        context: T(
          "Monday 8:00 AM — reception opens clinic; 22 appointments scheduled, one dentist on leave.",
          "الاثنين 8:00 — يفتح الاستقبال العيادة؛ 22 موعداً مجدولاً وطبيب في إجازة.",
        ),
        steps: [
          T("Open Dashboard and confirm appointments KPI shows 22.", "افتح لوحة التحكم وتأكد أن مؤشر المواعيد يظهر 22."),
          T("Check alert strip — no low stock; 1 pending leave for Dr. Ali.", "راجع التنبيهات — لا نقص مخزون؛ إجازة معلقة للد. علي."),
          T("Click appointments KPI → verify Dr. Sara's column in calendar.", "انقر مؤشر المواعيد → تحقق من عمود الد. سara في التقويم."),
          T("Process Send Reminders for 24h due appointments.", "شغّل إرسال التذكيرات للمواعيد المستحقة 24 ساعة."),
          T("Use + Patient for two walk-ins before first slot.", "استخدم + مريض لاثنين بدون موعد قبل أول فترة."),
        ],
        outcome: T(
          "Clinic is ready; walk-ins registered and reminders queued without missing schedule conflicts.",
          "العيادة جاهزة؛ المرضى بدون موعد مسجلون والتذكيرات في الطابور دون تعارض جداول.",
        ),
      },
      {
        title: T("Accountant weekly collections review", "مراجعة المحصلات الأسبوعية للمحاسب"),
        context: T(
          "End of week — compare dashboard revenue to bank deposits and outstanding patient balances.",
          "نهاية الأسبوع — مقارنة إيرادات اللوحة بالإيداعات البنكية والأرصدة المستحقة.",
        ),
        steps: [
          T("Note revenue KPI and 14-day chart peak days.", "سجّل مؤشر الإيرادات وأيام ذروة مخطط 14 يوماً."),
          T("Click outstanding balance KPI → filter Has balance.", "انقر مؤشر الرصيد المستحق → رشّح «لها رصيد»."),
          T("Open Reports → Invoices for the week; export CSV.", "افتح التقارير → الفواتير للأسبوع؛ صدّر CSV."),
          T("Cross-check rejected-claims alert and open Claims.", "قارن تنبيه المطالبات المرفوضة وافتح المطالبات."),
          T("Create DOH XML batch for validated submitted claims.", "أنشئ دفعة DOH XML للمطالبات المقدمة المُتحقق منها."),
        ],
        outcome: T(
          "Collections reconciled; overdue list prioritized for Monday follow-up calls.",
          "التحصيلات مطابقة؛ قائمة المتأخرات مُرتّبة لمكالمات متابعة الاثنين.",
        ),
      },
      {
        title: T("Inventory manager responds to stock alert", "مسؤول المخزون يستجيب لتنبيه النقص"),
        context: T(
          "Dashboard shows 5 SKUs below reorder level including composite resin and gloves.",
          "اللوحة تظهر 5 أصناف دون حد إعادة الطلب بما فيها حشوة مركبة وقفازات.",
        ),
        steps: [
          T("Click low-stock alert → Inventory Overview.", "انقر تنبيه النقص → نظرة عامة المخزون."),
          T("Select items and Create Purchase Order.", "حدد الأصناف وأنشئ أمر شراء."),
          T("Assign supplier with TRN from Suppliers module.", "عيّن مورداً بTRN من وحدة الموردين."),
          T("Submit PO; when shipment arrives, Receive PO to update stock.", "قدّم أمر الشراء؛ عند وصول الشحنة استلم PO لتحديث المخزون."),
          T("Verify Dashboard alert clears after quantities update.", "تحقق أن تنبيه اللوحة يختفي بعد تحديث الكميات."),
        ],
        outcome: T(
          "Stock replenished; movement logged; clinical team has materials for the week.",
          "المخزون مُجدّد؛ الحركة مسجّلة؛ الفريق السريري لديه مواد للأسبوع.",
        ),
      },
    ],
    tips: [
      {
        type: "tip",
        title: T("Save your layout once", "احفظ تخطيطك مرة واحدة"),
        text: T(
          "Customize widgets on first login — your preferred KPI order persists per browser profile.",
          "خصّص الودجات عند أول دخول — ترتيب المؤشرات المفضل يُحفظ لكل ملف متصفح.",
        ),
      },
      {
        type: "warning",
        title: T("Outstanding balance scope", "نطاق الرصيد المستحق"),
        text: T(
          "Voided and draft invoices are excluded from outstanding KPIs — only issued and partial statuses count.",
          "الفواتير الملغاة والمسودات مستثناة من مؤشر المستحق — فقط الصادرة والجزئية تُحسب.",
        ),
      },
      {
        type: "tip",
        title: T("Click alerts, don't ignore", "انقر التنبيهات ولا تتجاهلها"),
        text: T(
          "Every alert row is clickable and deep-links to the filtered module view.",
          "كل صف تنبيه قابل للنقر وينقلك للعرض المفلتر في الوحدة.",
        ),
      },
      {
        type: "error",
        title: T("Missing page access", "صلاحية صفحة ناقصة"),
        text: T(
          "If a KPI card opens an empty or forbidden page, ask admin to update Page Access in HR Management.",
          "إذا فتحت بطاقة مؤشر صفحة فارغة أو محظورة، اطلب من المدير تحديث صلاحيات الصفحات في إدارة HR.",
        ),
      },
      {
        type: "warning",
        title: T("Revenue vs. billed", "الإيرادات مقابل المفوتر"),
        text: T(
          "Revenue chart shows collections, not issued invoice totals — uncollected issued invoices appear in outstanding KPI only.",
          "مخطط الإيرادات يعرض التحصيل وليس إجمالي الفواتير الصادرة — الفواتير الصادرة غير المحصّلة تظهر في مؤشر المستحق فقط.",
        ),
      },
      {
        type: "tip",
        title: T("Role-specific focus", "تركيز حسب الدور"),
        text: T(
          "Dentists can hide billing widgets; accountants should keep claims and invoice alerts visible.",
          "الأطباء يمكنهم إخفاء ودجات الفوترة؛ المحاسبون يبقون تنبيهات المطالبات والفواتير ظاهرة.",
        ),
      },
      {
        type: "tip",
        title: T("Pair with Reports", "اربط مع التقارير"),
        text: T(
          "Use Dashboard for at-a-glance status; use Reports → Operations Summary for exportable period analysis.",
          "استخدم اللوحة للنظرة السريعة؛ استخدم التقارير → الملخص التشغيلي لتحليل الفترة القابل للتصدير.",
        ),
      },
    ],
    related: [
      {
        path: "/reports",
        labelKey: "reports",
        reason: T("Exportable KPI drill-down with date filters and CSV", "تفصيل المؤشرات قابل للتصدير بمرشحات التاريخ وCSV"),
      },
      {
        path: "/appointments",
        labelKey: "appointments",
        reason: T("Today's schedule, waitlist, and reminders", "جدول اليوم وقائمة الانتظار والتذكيرات"),
      },
      {
        path: "/invoices",
        labelKey: "invoices",
        reason: T("Outstanding balances, VAT billing, and payments", "الأرصدة المستحقة والفوترة بVAT والمدفوعات"),
      },
      {
        path: "/inventory",
        labelKey: "inventory",
        reason: T("Resolve low-stock alerts and purchase orders", "معالجة تنبيهات النقص وأوامر الشراء"),
      },
      {
        path: "/claims",
        labelKey: "claims",
        reason: T("Fix rejected DOH/Shafafiya insurance claims", "إصلاح مطالبات التأمين المرفوضة DOH/Shafafiya"),
      },
    ],
  },
];
