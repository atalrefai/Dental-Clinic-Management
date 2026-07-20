import type { PageHelpDoc } from "../page-help.types";
import { T } from "../help-utils";

export const patientsDocs: PageHelpDoc[] = [
  {
    id: "patients",
    pageKey: "patients",
    title: T("Patients", "المرضى"),
    purpose: T(
      "The Patients module is the EMR hub for your dental clinic — register demographics, contact details, Emirates ID, insurance, and family links in one searchable list. Every appointment, treatment, invoice, and insurance claim in DCMS references a patient record, so accurate data here prevents billing errors and DOH claim rejections.",
      "وحدة المرضى هي مركز EMR لعيادتك — سجّل البيانات الديموغرافية والتواصل والهوية الإماراتية والتأمين وروابط العائلة في قائمة قابلة للبحث. كل موعد وعلاج وفاتورة ومطالبة في DCMS مرتبطة بسجل مريض، لذا الدقة هنا تمنع أخطاء الفوترة ورفض مطالبات DOH.",
    ),
    overview: T(
      "The Patients list shows all registered patients in a sortable table with search and filters. Search by full name, Arabic name, phone, Emirates ID, file number, or insurance member ID. The Add Patient button opens a form with required fields (name, phone) and optional clinical/administrative data.\n\nEach patient receives an auto-generated file number (e.g. P-102) used across appointments and invoices. Insurance provider and policy number link the patient to Claims submission — values must match Setup → Insurance providers.\n\nRow actions let you open the full profile, edit demographics, or delete (admin only, with audit log entry). From the list you can jump directly to the 3D treatment chart for clinical documentation.\n\nFamily linking connects spouse, child, or guardian records for household billing and quick navigation between related profiles. Duplicate Emirates ID warnings appear on save to reduce claim rejection risk.",
      "قائمة المرضى تعرض جميع المسجلين في جدول قابل للفرز مع بحث ومرشحات. ابحث بالاسم الكامل أو العربي أو الهاتف أو الهوية أو رقم الملف أو معرف العضو التأميني. زر إضافة مريض يفتح نموذجاً بحقول مطلوبة (الاسم، الهاتف) وبيانات سريرية/إدارية اختيارية.\n\nكل مريض يحصل على رقم ملف تلقائي (مثل P-102) يُستخدم في المواعيد والفواتير. مزود التأمين ورقم الوثيقة يربطان المريض بتقديم المطالبات — يجب أن تطابقا الإعداد → مزودي التأمين.\n\nإجراءات الصف تفتح الملف الكامل أو تعديل البيانات أو الحذف (مدير فقط، مع إدخال في سجل التدقيق). من القائمة يمكنك الانتقال مباشرة لمخطط العلاج ثلاثي الأبعاد.\n\nربط العائلة يربط الزوج/الابن/الوصي للفوترة المنزلية والتنقل السريع بين الملفات. تحذيرات تكرار الهوية تظهر عند الحفظ لتقليل رفض المطالبات.",
    ),
    visuals: [
      {
        scene: "patients-list",
        title: T("Patients list view", "عرض قائمة المرضى"),
        description: T(
          "Search bar (1), Add Patient (2), data table (3) with file/phone/EID columns (4), and row actions (5).",
          "شريط البحث (1)، إضافة مريض (2)، جدول البيانات (3) بأعمدة الملف/الهاتف/الهوية (4)، وإجراءات الصف (5).",
        ),
      },
      {
        scene: "patients-profile",
        title: T("Patient profile preview", "معاينة ملف المريض"),
        description: T(
          "Opening a row leads to profile header (1), tabs (2), timeline (3), family links (4), and treatment chart shortcut (5).",
          "فتح الصف يؤدي لرأس الملف (1)، التبويبات (2)، الجدول الزمني (3)، روابط العائلة (4)، واختصار مخطط العلاج (5).",
        ),
      },
      {
        scene: "appointments-book",
        title: T("Booking from patient context", "الحجز من سياق المريض"),
        description: T(
          "Patient autocomplete in appointments uses the same search index as the Patients list.",
          "إكمال المريض التلقائي في المواعيد يستخدم نفس فهرس البحث في قائمة المرضى.",
        ),
      },
    ],
    workflows: [
      {
        title: T("Register a new patient", "تسجيل مريض جديد"),
        steps: [
          {
            label: T("Click Add Patient", "انقر إضافة مريض"),
            detail: T("Opens the registration form from list toolbar (callout 2).", "يفتح نموذج التسجيل من شريط القائمة (دليل 2)."),
          },
          {
            label: T("Enter required demographics", "أدخل البيانات المطلوبة"),
            detail: T("Full name, phone; add Arabic name for bilingual printouts.", "الاسم الكامل والهاتف؛ أضف الاسم العربي للطباعة ثنائية اللغة."),
          },
          {
            label: T("Add Emirates ID and DOB", "أضف الهوية وتاريخ الميلاد"),
            detail: T("Required for insurance claims and DOH XML export.", "مطلوبة لمطالبات التأمين وتصدير DOH XML."),
          },
          {
            label: T("Configure insurance if applicable", "اضبط التأمين إن وُجد"),
            detail: T("Select provider from Setup list; enter member/policy number.", "اختر المزود من قائمة الإعداد؛ أدخل رقم العضو/الوثيقة."),
          },
          {
            label: T("Save and note file number", "احفظ وسجّل رقم الملف"),
            detail: T("System assigns P-xxx; use for walk-in chart labels.", "النظام يعيّن P-xxx؛ استخدمه لتسميات المرضى بدون موعد."),
          },
        ],
      },
      {
        title: T("Find and open existing patient", "البحث عن مريض وفتح ملفه"),
        steps: [
          {
            label: T("Use search bar", "استخدم شريط البحث"),
            detail: T("Type name, phone, EID, or file number — results filter live.", "اكتب الاسم أو الهاتف أو الهوية أو رقم الملف — النتائج تُفلتر فوراً."),
          },
          {
            label: T("Apply filters if needed", "طبّق مرشحات إن لزم"),
            detail: T("Filter by insurance provider or registration date range.", "رشّح بمزود التأمين أو نطاق تاريخ التسجيل."),
          },
          {
            label: T("Click row or View profile", "انقر الصف أو عرض الملف"),
            detail: T("Opens patient profile with timeline and linked records.", "يفتح ملف المريض مع الجدول الزمني والسجلات المرتبطة."),
          },
          {
            label: T("Review insurance before claim", "راجع التأمين قبل المطالبة"),
            detail: T("Confirm provider and EID match payer portal records.", "تأكد أن المزود والهوية يطابقان بوابة الدافع."),
          },
        ],
      },
    ],
    fields: [
      {
        name: T("Search bar", "شريط البحث"),
        description: T(
          "Full-text search across name, Arabic name, phone, Emirates ID, file number, and email. Minimum two characters recommended for performance.",
          "بحث نصي كامل عبر الاسم والاسم العربي والهاتف والهوية ورقم الملف والبريد. يُفضّل حرفان على الأقل للأداء.",
        ),
        location: T("Top toolbar above patient table", "شريط أدوات أعلى جدول المرضى"),
        example: T("Search: Fatima or 050 or 784-", "بحث: فاطمة أو 050 أو 784-"),
        callout: 1,
      },
      {
        name: T("Add Patient button", "زر إضافة مريض"),
        description: T(
          "Primary action to create a new EMR record. Available to roles with patients page access.",
          "الإجراء الرئيسي لإنشاء سجل EMR. متاح للأدوار ذات صلاحية صفحة المرضى.",
        ),
        location: T("Toolbar, right side", "شريط الأدوات، يمين"),
        callout: 2,
      },
      {
        name: T("Patient table", "جدول المرضى"),
        description: T(
          "Paginated list of all patients with sortable columns. Click column headers to sort ascending/descending.",
          "قائمة مرقّمة بجميع المرضى بأعمدة قابلة للفرز. انقر رؤوس الأعمدة للفرز تصاعدياً/تنازلياً.",
        ),
        location: T("Main content area", "منطقة المحتوى الرئيسية"),
        callout: 3,
      },
      {
        name: T("File number", "رقم الملف"),
        description: T(
          "System-generated unique identifier (P-xxx). Displayed on invoices, appointment cards, and claim XML.",
          "معرف فريد يولده النظام (P-xxx). يظهر على الفواتير وبطاقات المواعيد وXML المطالبة.",
        ),
        location: T("Table column File#", "عمود الملف في الجدول"),
        example: T("P-102", "P-102"),
        callout: 4,
      },
      {
        name: T("Phone number", "رقم الهاتف"),
        description: T(
          "Primary contact for SMS appointment reminders (24h and 2h). Use UAE format with country code.",
          "جهة الاتصال الرئيسية لتذكيرات SMS (24 و2 ساعة). استخدم صيغة الإمارات مع رمز الدولة.",
        ),
        location: T("Table column and registration form", "عمود الجدول ونموذج التسجيل"),
        example: T("+971 50 123 4567", "+971 50 123 4567"),
        callout: 4,
      },
      {
        name: T("Emirates ID", "الهوية الإماراتية"),
        description: T(
          "784-YYYY-XXXXXXX-X format. Validated for duplicates on save. Required for DOH/Shafafiya claim export.",
          "صيغة 784-YYYY-XXXXXXX-X. تُتحقق من التكرار عند الحفظ. مطلوبة لتصدير مطالبات DOH/Shafafiya.",
        ),
        location: T("Registration form, Insurance section", "نموذج التسجيل، قسم التأمين"),
        example: T("784-1990-1234567-1", "784-1990-1234567-1"),
        callout: 4,
      },
      {
        name: T("Full name / Arabic name", "الاسم الكامل / العربي"),
        description: T(
          "Legal English name for claims and Arabic name for bilingual patient communications and printouts.",
          "الاسم الإنجليزي القانوني للمطالبات والاسم العربي للتواصل والطباعة ثنائية اللغة.",
        ),
        location: T("Registration form, top section", "نموذج التسجيل، القسم العلوي"),
        example: T("Fatima Al Mansoori / فاطمة المنصوري", "Fatima Al Mansoori / فاطمة المنصوري"),
      },
      {
        name: T("Date of birth / Gender", "تاريخ الميلاد / الجنس"),
        description: T(
          "Used for age calculations, pediatric chart defaults, and insurance eligibility checks.",
          "يُستخدم لحساب العمر وافتراضات مخطط الأطفال وفحوص أهلية التأمين.",
        ),
        location: T("Registration form, demographics", "نموذج التسجيل، البيانات الديموغرافية"),
        example: T("1990-03-15, Female", "1990-03-15، أنثى"),
      },
      {
        name: T("Insurance provider", "مزود التأمين"),
        description: T(
          "Dropdown from Setup → Insurance providers (Daman, ADNIC, etc.). Must match payer ID in claims.",
          "قائمة من الإعداد → مزودي التأمين (ضمان، ADNIC، إلخ). يجب أن يطابق معرف الدافع في المطالبات.",
        ),
        location: T("Registration form, Insurance tab", "نموذج التسجيل، تبويب التأمين"),
        example: T("Daman — Enhanced", "ضمان — محسّن"),
      },
      {
        name: T("Insurance member / policy number", "رقم العضو / الوثيقة"),
        description: T(
          "Member ID on insurance card. Included in DOH XML Header segment.",
          "رقم العضو على بطاقة التأمين. يُضمّن في مقطع Header في DOH XML.",
        ),
        location: T("Registration form, Insurance tab", "نموذج التسجيل، تبويب التأمين"),
        example: T("MEM-8844221", "MEM-8844221"),
      },
      {
        name: T("Medical notes / allergies", "ملاحظات طبية / حساسية"),
        description: T(
          "Free-text clinical alerts visible on profile and treatment chart. Review before procedures.",
          "تنبيهات سريرية نصية ظاهرة في الملف ومخطط العلاج. راجعها قبل الإجراءات.",
        ),
        location: T("Registration form, Clinical section", "نموذج التسجيل، القسم السريري"),
        example: T("Penicillin allergy; diabetic", "حساسية بنسلين؛ سكري"),
      },
      {
        name: T("Row actions", "إجراءات الصف"),
        description: T(
          "View profile, Edit, Delete (admin), Open treatment chart. Each action respects role permissions.",
          "عرض الملف، تعديل، حذف (مدير)، فتح مخطط العلاج. كل إجراء يحترم صلاحيات الدور.",
        ),
        location: T("Last column of each table row", "آخر عمود في كل صف"),
        callout: 5,
      },
      {
        name: T("Family link", "ربط العائلة"),
        description: T(
          "Relationship type (spouse, child, parent) linking two patient records for navigation and optional shared billing.",
          "نوع العلاقة (زوج، ابن، والد) يربط سجلين للتنقل والفوترة المشتركة اختيارياً.",
        ),
        location: T("Patient profile → Overview → Family section", "ملف المريض → نظرة عامة → قسم العائلة"),
        example: T("Omar (spouse) → click to open P-108", "عمر (زوج) → انقر لفتح P-108"),
      },
      {
        name: T("Registration date filter", "مرشح تاريخ التسجيل"),
        description: T(
          "Filter list to patients registered within a date range for marketing or audit purposes.",
          "رشّح القائمة للمرضى المسجلين ضمن نطاق تاريخ لأغراض تسويقية أو تدقيق.",
        ),
        location: T("Filters panel next to search", "لوحة المرشحات بجانب البحث"),
        example: T("Registered: Jan 2026 – Mar 2026", "مسجل: يناير 2026 – مارس 2026"),
      },
      {
        name: T("Insurance provider filter", "مرشح مزود التأمين"),
        description: T(
          "Show only patients enrolled with a specific payer — useful before batch claim preparation.",
          "اعرض فقط المرضى المسجلين لدى دافع محدد — مفيد قبل إعداد دفعة مطالبات.",
        ),
        location: T("Filters panel", "لوحة المرشحات"),
        example: T("Provider: Daman only", "المزود: ضمان فقط"),
      },
    ],
    actions: [
      {
        label: T("Add Patient", "إضافة مريض"),
        description: T("Create a new EMR record with demographics, insurance, and optional clinical notes.", "أنشئ سجل EMR جديد بالبيانات والتأمين وملاحظات سريرية اختيارية."),
        location: T("List toolbar (2)", "شريط القائمة (2)"),
        steps: [T("Click + Patient.", "انقر + مريض."), T("Complete required fields.", "أكمل الحقول المطلوبة."), T("Save.", "احفظ.")],
        callout: 2,
      },
      {
        label: T("Search patients", "بحث المرضى"),
        description: T("Live filter the table by any indexed patient field.", "فلترة الجدول فوراً بأي حقل مفهرس."),
        location: T("Search bar (1)", "شريط البحث (1)"),
        steps: [T("Type query.", "اكتب الاستعلام."), T("Click matching row.", "انقر الصف المطابق.")],
        callout: 1,
      },
      {
        label: T("Open profile", "فتح الملف"),
        description: T("View full patient history with timeline, tabs, and linked records.", "عرض تاريخ المريض الكامل مع الجدول والتبويبات والسجلات."),
        location: T("Row action or click name", "إجراء الصف أو النقر على الاسم"),
        steps: [T("Click View or patient name.", "انقر عرض أو اسم المريض."), T("Review tabs as needed.", "راجع التبويبات حسب الحاجة.")],
        callout: 5,
      },
      {
        label: T("Edit patient", "تعديل المريض"),
        description: T("Update demographics, insurance, or medical notes; changes audit-logged.", "حدّث البيانات أو التأمين أو الملاحظات؛ التغييرات تُسجّل في التدقيق."),
        location: T("Row actions → Edit", "إجراءات الصف → تعديل"),
        steps: [T("Open edit form.", "افتح نموذج التعديل."), T("Update fields.", "حدّث الحقول."), T("Save — verify no EID duplicate warning.", "احفظ — تحقق من عدم تحذير تكرار الهوية.")],
      },
      {
        label: T("Open treatment chart", "فتح مخطط العلاج"),
        description: T("Jump to Treatments page with patient pre-selected and FDI tooth chart loaded.", "انتقل لصفحة العلاجات مع المريض محدداً ومخطط FDI."),
        location: T("Row actions → Chart icon", "إجراءات الصف → أيقونة المخطط"),
        steps: [T("Click chart action.", "انقر إجراء المخطط."), T("Select tooth and document treatment.", "اختر السن ووثّق العلاج.")],
      },
      {
        label: T("Delete patient", "حذف المريض"),
        description: T("Admin-only; removes record if no blocking dependencies (use with caution).", "للمدير فقط؛ يحذف السجل إن لم توجد تبعيات مانعة (بحذر)."),
        location: T("Row actions → Delete", "إجراءات الصف → حذف"),
        steps: [T("Confirm deletion dialog.", "أكد حوار الحذف."), T("Check Audit Log for entry.", "تحقق من سجل التدقيق.")],
      },
      {
        label: T("Export patient list", "تصدير قائمة المرضى"),
        description: T("Download filtered patient data as CSV for external reporting.", "نزّل بيانات المرضى المفلترة CSV للتقارير الخارجية."),
        location: T("Toolbar → Export", "شريط الأدوات → تصدير"),
        steps: [T("Apply filters if needed.", "طبّق المرشحات."), T("Click Export CSV.", "انقر تصدير CSV.")],
      },
      {
        label: T("Book appointment for patient", "حجز موعد للمريض"),
        description: T("From profile or list, open Appointments quick-book with patient pre-filled.", "من الملف أو القائمة، افتح الحجز السريع مع المريض معبأ مسبقاً."),
        location: T("Profile header action", "إجراء رأس الملف"),
        steps: [T("Click Book appointment.", "انقر حجز موعد."), T("Select dentist, time, chair.", "اختر الطبيب والوقت والكرسي."), T("Save.", "احفظ.")],
      },
      {
        label: T("Create invoice for patient", "إنشاء فاتورة للمريض"),
        description: T("Start manual invoice or Bill from Treatments from profile actions.", "ابدأ فاتورة يدوية أو فوترة من العلاجات من إجراءات الملف."),
        location: T("Profile → Invoices tab → New", "الملف → تبويب الفواتير → جديد"),
        steps: [T("Open Invoices tab.", "افتح تبويب الفواتير."), T("New invoice or bill treatments.", "فاتورة جديدة أو فوترة علاجات."), T("Issue with VAT 5%.", "أصدر مع VAT 5%.")],
      },
      {
        label: T("Link family member", "ربط فرد عائلة"),
        description: T("Search and connect another patient with relationship type.", "ابحث واربط مريضاً آخر بنوع العلاقة."),
        location: T("Profile → Overview → Link family", "الملف → نظرة عامة → ربط عائلة"),
        steps: [T("Click Link family member.", "انقر ربط فرد عائلة."), T("Search patient and set relationship.", "ابحث عن المريض وحدد العلاقة."), T("Save link.", "احفظ الرابط.")],
      },
      {
        label: T("Upload document", "رفع مستند"),
        description: T("Attach X-rays, consent forms, or insurance cards to patient Documents tab.", "أرفق أشعة أو موافقات أو بطاقات تأمين في تبويب المستندات."),
        location: T("Profile → Documents tab", "الملف → تبويب المستندات"),
        steps: [T("Open Documents tab.", "افتح تبويب المستندات."), T("Upload file with label.", "ارفع ملفاً بتسمية."), T("Save.", "احفظ.")],
      },
      {
        label: T("Filter by insurance", "تصفية حسب التأمين"),
        description: T("Narrow list before monthly claim batch preparation.", "ضيّق القائمة قبل إعداد دفعة مطالبات شهرية."),
        location: T("Filters panel", "لوحة المرشحات"),
        steps: [T("Select insurance provider.", "اختر مزود التأمين."), T("Review filtered count.", "راجع العدد المفلتر.")],
      },
    ],
    examples: [
      {
        title: T("Register walk-in before first visit", "تسجيل مريض بدون موعد قبل الزيارة"),
        context: T("Patient arrives without prior record; reception needs EMR before dentist sees them.", "المريض يصل بدون سجل؛ الاستقبال يحتاج EMR قبل أن يراه الطبيب."),
        steps: [
          T("Click Add Patient from list or Dashboard quick action.", "انقر إضافة مريض من القائمة أو إجراء سريع في اللوحة."),
          T("Enter name Ahmad Khalid, phone +971 50 xxx.", "أدخل الاسم أحمد خالد، الهاتف +971 50 xxx."),
          T("Add Emirates ID and Daman insurance member ID.", "أضف الهوية ورقم عضو ضمان."),
          T("Save — note file P-215 assigned.", "احفظ — لاحظ الملف P-215."),
          T("Book same-day appointment from profile.", "احجز موعد اليوم من الملف."),
          T("Dentist opens treatment chart via row action.", "الطبيب يفتح مخطط العلاج عبر إجراء الصف."),
        ],
        outcome: T("Patient registered, scheduled, and ready for clinical documentation and later billing.", "المريض مسجل ومجدول وجاهز للتوثيق السريري والفوترة لاحقاً."),
      },
      {
        title: T("Prepare insurance patient for claim", "تجهيز مريض تأمين للمطالبة"),
        context: T("Accountant needs complete demographics before creating claim from invoice.", "المحاسب يحتاج بيانات كاملة قبل إنشاء مطالبة من الفاتورة."),
        steps: [
          T("Search patient by EID 784-1985-xxxxxxx-x.", "ابحث بالهوية 784-1985-xxxxxxx-x."),
          T("Open profile — verify insurance provider ADNIC.", "افتح الملف — تحقق من مزود ADNIC."),
          T("Confirm member number matches card scan in Documents.", "تأكد أن رقم العضو يطابق البطاقة في المستندات."),
          T("Check Timeline for completed treatments linked to invoice.", "راجع الجدول للعلاجات المكتملة المرتبطة بالفاتورة."),
          T("Edit if EID typo found — save without duplicate warning.", "عدّل إن وُجد خطأ في الهوية — احفظ دون تحذير تكرار."),
        ],
        outcome: T("Patient data validated; claim passes DOH pre-export validation.", "بيانات المريض مُتحقق منها؛ المطالبة تجتاز تحقق DOH."),
      },
      {
        title: T("Link family for household billing", "ربط عائلة للفوترة المنزلية"),
        context: T("Mother brings child; both need separate EMR but linked profiles.", "الأم تجلب الطفل؛ كلاهما يحتاج EMR منفصل لكن ملفات مرتبطة."),
        steps: [
          T("Register child Layla with own phone guardian field.", "سجّل الطفلة ليلى مع حقل ولي الهاتف."),
          T("Open mother Fatima profile P-102.", "افتح ملف الأم فاطمة P-102."),
          T("Link family → search Layla → relationship Child.", "ربط عائلة → ابحث ليلى → علاقة ابنة."),
          T("From child profile verify reverse link to mother.", "من ملف الطفلة تحقق من الرابط العكسي للأم."),
          T("Book appointments for each; invoices remain separate.", "احجز مواعيد لكل؛ الفواتير تبقى منفصلة."),
        ],
        outcome: T("Family navigation enabled; each patient retains independent billing and claims.", "التنقل العائلي مفعّل؛ كل مريض يحتفظ بفوترة ومطالبات مستقلة."),
      },
    ],
    tips: [
      { type: "tip", title: T("Timeline tab", "تبويب الجدول الزمني"), text: T("Use Timeline in profile for chronological view of all appointments, treatments, invoices, and claims.", "استخدم الجدول الزمني في الملف للعرض الزمني لكل المواعيد والعلاجات والفواتير والمطالبات.") },
      { type: "error", title: T("Duplicate Emirates ID", "تكرار الهوية"), text: T("Duplicate EID causes DOH claim rejection — always verify before saving insurance patients.", "تكرار الهوية يرفض مطالبة DOH — تحقق دائماً قبل حفظ مرضى التأمين.") },
      { type: "warning", title: T("Delete cautiously", "احذر من الحذف"), text: T("Deleting patients with appointments or invoices may be blocked — prefer marking inactive if supported.", "حذف مرضى لهم مواعيد أو فواتير قد يُمنع — يُفضّل التعليم كغير نشط إن وُجد.") },
      { type: "tip", text: T("Arabic name improves bilingual invoice and claim printouts.", "الاسم العربي يحسّن طباعة الفواتير والمطالبات ثنائية اللغة.") },
      { type: "tip", text: T("File number P-xxx appears on appointment calendar blocks for quick identification.", "رقم الملف P-xxx يظهر على كتل المواعيد للتعريف السريع.") },
      { type: "warning", text: T("Insurance provider must exist in Setup before selection in patient form.", "مزود التأمين يجب أن يكون في الإعداد قبل الاختيار في نموذج المريض.") },
      { type: "tip", text: T("Clickable timeline entries deep-link to source appointment, treatment, or invoice.", "إدخالات الجدول الزمني قابلة للنقر وتنتقل للموعد أو العلاج أو الفاتورة.") },
      { type: "error", text: T("Missing phone blocks SMS reminders — confirm mobile on every registration.", "غياب الهاتف يمنع تذكيرات SMS — أكد الجوال في كل تسجيل.") },
    ],
    related: [
      { path: "/appointments", labelKey: "appointments", reason: T("Book and manage visits for registered patients", "حجز وإدارة زيارات المرضى المسجلين") },
      { path: "/treatments", labelKey: "treatments", reason: T("FDI tooth chart and treatment plans per patient", "مخطط FDI وخطط العلاج لكل مريض") },
      { path: "/invoices", labelKey: "invoices", reason: T("Bill patients with VAT 5% and payment tracking", "فوترة المرضى بVAT 5% وتتبع المدفوعات") },
      { path: "/claims", labelKey: "claims", reason: T("Insurance claims require complete patient EID and policy data", "مطالبات التأمين تتطلب هوية وبيانات وثيقة كاملة") },
      { path: "/setup", labelKey: "setup", reason: T("Configure insurance providers and diagnosis codes used in patient records", "اضبط مزودي التأمين وأكواد التشخيص المستخدمة في سجلات المرضى") },
    ],
  },
  {
    id: "patients-detail",
    title: T("Patient Profile", "ملف المريض"),
    purpose: T(
      "The Patient Profile is the single-pane view of one patient's complete clinical and administrative history in DCMS. It consolidates demographics, insurance, timeline activity, appointments, treatments, invoices, documents, and family links so dentists and front desk staff never hunt across modules during a visit.",
      "ملف المريض هو العرض الموحد لتاريخ المريض السريري والإداري الكامل في DCMS. يجمع البيانات والتأمين والنشاط الزمني والمواعيد والعلاجات والفواتير والمستندات وروابط العائلة حتى لا يبحث الفريق عبر الوحدات أثناء الزيارة.",
    ),
    overview: T(
      "Opening a patient from the list loads the profile header with name, file number, phone, email, insurance summary, and action buttons (Edit, Book appointment, Open treatment chart, New invoice).\n\nTab navigation includes Overview (demographics and family), Timeline (chronological feed), Appointments (past and upcoming), Treatments (list view linked to chart), Invoices (patient-specific billing history), and Documents (uploaded files).\n\nTimeline entries are clickable — each event deep-links to the source appointment, treatment record, invoice, or claim. Family links show related patients with relationship labels; click to switch profiles without returning to the list.\n\nUse this page before every clinical session to review medical notes, allergies, and unbilled completed treatments. Insurance data displayed here flows directly into DOH XML when creating claims from linked invoices.",
      "فتح مريض من القائمة يحمّل رأس الملف بالاسم ورقم الملف والهاتف والبريد وملخص التأمين وأزرار الإجراء (تعديل، حجز موعد، مخطط العلاج، فاتورة جديدة).\n\nالتبويبات: نظرة عامة (البيانات والعائلة)، الجدول الزمني (تسلسل زمني)، المواعيد (السابقة والقادمة)، العلاجات (قائمة مرتبطة بالمخطط)، الفواتير (تاريخ الفوترة)، المستندات (ملفات مرفوعة).\n\nإدخالات الجدول الزمني قابلة للنقر — كل حدث ينقل للموعد أو العلاج أو الفاتورة أو المطالبة. روابط العائلة تعرض المرضى المرتبطين؛ انقر للتبديل دون العودة للقائمة.\n\nاستخدم هذه الصفحة قبل كل جلسة سريرية لمراجعة الملاحظات والحساسية والعلاجات المكتملة غير المفوترة. بيانات التأمين هنا تنتقل مباشرة إلى DOH XML عند إنشاء مطالبات من الفواتير.",
    ),
    visuals: [
      {
        scene: "patients-profile",
        title: T("Profile layout", "تخطيط الملف"),
        description: T("Header (1), tabs (2), timeline (3), family box (4), chart button (5).", "الرأس (1)، التبويبات (2)، الجدول (3)، صندوق العائلة (4)، زر المخطط (5)."),
      },
      {
        scene: "treatments-chart",
        title: T("Treatment chart access", "الوصول لمخطط العلاج"),
        description: T("Chart button opens FDI tooth map with this patient pre-selected.", "زر المخطط يفتح خريطة FDI مع المريض محدداً."),
      },
      {
        scene: "invoices",
        title: T("Patient invoices tab", "تبويب فواتير المريض"),
        description: T("Shows issued/partial/paid invoices with VAT 5% totals for this patient only.", "يعرض الفواتير الصادرة/الجزئية/المدفوعة بإجماليات VAT 5% لهذا المريض فقط."),
      },
    ],
    workflows: [
      {
        title: T("Clinical pre-session review", "مراجعة سريرية قبل الجلسة"),
        steps: [
          { label: T("Open from appointment", "افتح من الموعد"), detail: T("Click patient name on calendar appointment block.", "انقر اسم المريض على كتلة الموعد.") },
          { label: T("Check Overview allergies", "راجع حساسيات نظرة عامة"), detail: T("Read medical notes and allergy flags.", "اقرأ الملاحظات الطبية وعلامات الحساسية.") },
          { label: T("Scan Timeline", "راجع الجدول الزمني"), detail: T("Review recent treatments and outstanding invoices.", "راجع العلاجات الأخيرة والفواتير المفتوحة.") },
          { label: T("Open treatment chart", "افتح مخطط العلاج"), detail: T("Click Chart button (5) to document today's procedure.", "انقر زر المخطط (5) لتوثيق إجراء اليوم.") },
          { label: T("Complete appointment after treatment", "أكمل الموعد بعد العلاج"), detail: T("Return to Appointments and mark visit Completed.", "عد للمواعيد وعلّم الزيارة مكتملة.") },
        ],
      },
      {
        title: T("Front desk checkout flow", "مسار مغادرة الاستقبال"),
        steps: [
          { label: T("Open Invoices tab", "افتح تبويب الفواتير"), detail: T("See partial/unpaid invoices for patient.", "اعرض الفواتير الجزئية/غير المدفوعة.") },
          { label: T("Bill from treatments if needed", "فوترة من العلاجات إن لزم"), detail: T("Pull completed unbilled procedures from today's visit.", "اسحب الإجراءات المكتملة غير المفوترة من زيارة اليوم.") },
          { label: T("Issue invoice with VAT", "أصدر فاتورة مع VAT"), detail: T("Confirm 5% VAT line items.", "أكد بنود VAT 5%.") },
          { label: T("Record payment at desk", "سجّل الدفع عند المكتب"), detail: T("Cash, card, or transfer with reference.", "نقدي أو بطاقة أو تحويل مع مرجع.") },
          { label: T("Create claim if insured", "أنشئ مطالبة إن مؤمّن"), detail: T("From invoice detail → Create claim.", "من تفاصيل الفاتورة → إنشاء مطالبة.") },
        ],
      },
    ],
    fields: [
      { name: T("Profile header", "رأس الملف"), description: T("Shows display name, file number, primary phone, email, and insurance badge (provider name).", "يعرض الاسم ورقم الملف والهاتف والبريد وشارة التأmين (اسم المزود)."), location: T("Top of profile page", "أعلى صفحة الملف"), example: T("Fatima Al Mansoori · P-102 · Daman", "فاطمة المنصوري · P-102 · ضمان"), callout: 1 },
      { name: T("Tab navigation", "التبويبات"), description: T("Switch between Overview, Timeline, Appointments, Treatments, Invoices, Documents without losing patient context.", "بدّل بين نظرة عامة والجدول والمواعيد والعلاجات والفواتير والمستندات دون فقدان سياق المريض."), location: T("Below header, horizontal tab bar", "أسفل الرأس، شريط تبويبات أفقي"), callout: 2 },
      { name: T("Timeline feed", "الجدول الزمني"), description: T("Chronological list of appointments, treatments, invoices, claims, and notes. Each row links to source record.", "قائمة زمنية للمواعيد والعلاجات والفواتير والمطالبات والملاحظات. كل صف يربط السجل المصدر."), location: T("Timeline tab", "تبويب الجدول الزمني"), callout: 3 },
      { name: T("Family links panel", "لوحة روابط العائلة"), description: T("Lists linked patients with relationship (spouse, child). Click name to open their profile.", "يعرض المرضى المرتبطين بالعلاقة (زوج، ابن). انقر الاسم لفتح ملفهم."), location: T("Overview tab, Family section", "تبويب نظرة عامة، قسم العائلة"), example: T("Omar (spouse) — P-108", "عمر (زوج) — P-108"), callout: 4 },
      { name: T("Open treatment chart button", "زر فتح مخطط العلاج"), description: T("Navigates to Treatments module with patient selector locked to this record.", "ينقل لوحدة العلاجات مع قفل اختيار المريض على هذا السجل."), location: T("Profile header, right actions", "رأس الملف، إجراءات يمين"), callout: 5 },
      { name: T("Demographics block", "كتلة البيانات"), description: T("Date of birth, gender, nationality, address, Emirates ID — editable via Edit patient.", "تاريخ الميلاد والجنس والجنسية والعنوان والهوية — قابلة للتعديل عبر تعديل المريض."), location: T("Overview tab", "تبويب نظرة عامة") },
      { name: T("Insurance summary", "ملخص التأمين"), description: T("Provider name, member ID, policy expiry. Used when generating claims.", "اسم المزود ورقم العضو وانتهاء الوثيقة. يُستخدم عند توليد المطالبات."), location: T("Overview tab, Insurance card", "تبويب نظرة عامة، بطاقة التأمين"), example: T("Daman · MEM-8844221", "ضمان · MEM-8844221") },
      { name: T("Medical notes", "ملاحظات طبية"), description: T("Allergies, conditions, and free-text alerts shown to clinical staff.", "حساسيات وحالات وتنبيهات نصية للطاقم السريري."), location: T("Overview tab", "تبويب نظرة عامة"), example: T("Penicillin allergy", "حساسية بنسلين") },
      { name: T("Appointments tab list", "قائمة تبويب المواعيد"), description: T("Past and upcoming visits with status, dentist, chair, and quick status change.", "زيارات سابقة وقادمة بالحالة والطبيب والكرسي وتغيير حالة سريع."), location: T("Appointments tab", "تبويب المواعيد") },
      { name: T("Treatments tab list", "قائمة تبويب العلاجات"), description: T("Table of procedures by tooth with status (planned, in progress, completed) and plan assignment.", "جدول إجراءات حسب السن بالحالة (مخطط، جاري، مكتمل) وتعيين الخطة."), location: T("Treatments tab", "تبويب العلاجات") },
      { name: T("Invoices tab list", "قائمة تبويب الفواتير"), description: T("Patient invoices with status, total, balance, and link to detail/claims.", "فواتير المريض بالحالة والإجمالي والرصيد ورابط للتفاصيل/المطالبات."), location: T("Invoices tab", "تبويب الفواتير") },
      { name: T("Documents tab", "تبويب المستندات"), description: T("Uploaded files: X-rays, consent, insurance card scans with upload date.", "ملفات مرفوعة: أشعة، موافقات، بطاقات تأمين مع تاريخ الرفع."), location: T("Documents tab", "تبويب المستندات") },
      { name: T("Edit patient action", "إجراء تعديل المريض"), description: T("Opens full edit form for demographics and insurance updates.", "يفتح نموذج تعديل كامل للبيانات والتأمين."), location: T("Header actions", "إجراءات الرأس") },
      { name: T("Book appointment action", "إجراء حجز موعد"), description: T("Opens quick-book with patient field pre-filled.", "يفتح الحجز السريع مع حقل المريض معبأ."), location: T("Header actions", "إجراءات الرأس") },
      { name: T("New invoice action", "إجراء فاتورة جديدة"), description: T("Starts manual invoice or navigates to Bill from Treatments for this patient.", "يبدأ فاتورة يدوية أو ينقل لفوترة من العلاجات لهذا المريض."), location: T("Header or Invoices tab", "الرأس أو تبويب الفواتير") },
    ],
    actions: [
      { label: T("Edit patient", "تعديل المريض"), description: T("Update all demographic and insurance fields.", "حدّث جميع حقول البيانات والتأمين."), location: T("Header → Edit", "الرأس → تعديل"), steps: [T("Click Edit.", "انقر تعديل."), T("Modify fields.", "عدّل الحقول."), T("Save.", "احفظ.")] },
      { label: T("Link family member", "ربط فرد عائلة"), description: T("Connect related patient record with relationship type.", "اربط سجل مريض مرتبط بنوع العلاقة."), location: T("Overview → Family", "نظرة عامة → العائلة"), steps: [T("Click Link.", "انقر ربط."), T("Search patient.", "ابحث عن المريض."), T("Set relationship and save.", "حدد العلاقة واحفظ.")] },
      { label: T("Open treatment chart", "فتح مخطط العلاج"), description: T("FDI chart for clinical documentation.", "مخطط FDI للتوثيق السريري."), location: T("Header → Chart (5)", "الرأس → مخطط (5)"), callout: 5 },
      { label: T("Book appointment", "حجز موعد"), description: T("Schedule new or recurring visit.", "جدول زيارة جديدة أو متكررة."), location: T("Header or Appointments tab", "الرأس أو تبويب المواعيد"), steps: [T("Click Book.", "انقر حجز."), T("Pick dentist/time.", "اختر الطبيب/الوقت."), T("Save.", "احفظ.")] },
      { label: T("View timeline event", "عرض حدث في الجدول"), description: T("Click any timeline row to open source record.", "انقر أي صف في الجدول لفتح السجل المصدر."), location: T("Timeline tab (3)", "تبويب الجدول (3)"), callout: 3 },
      { label: T("Create invoice", "إنشاء فاتورة"), description: T("Manual or from completed treatments.", "يدوية أو من علاجات مكتملة."), location: T("Invoices tab", "تبويب الفواتير"), steps: [T("New invoice.", "فاتورة جديدة."), T("Add lines or bill treatments.", "أضف بنوداً أو فوتر علاجات."), T("Issue.", "أصدر.")] },
      { label: T("Upload document", "رفع مستند"), description: T("Attach clinical or admin files.", "أرفق ملفات سريرية أو إدارية."), location: T("Documents tab", "تبويب المستندات"), steps: [T("Choose file.", "اختر ملفاً."), T("Add label.", "أضف تسمية."), T("Upload.", "ارفع.")] },
      { label: T("Switch to family profile", "التبديل لملف عائلي"), description: T("Click linked name in family panel.", "انقر الاسم المرتبط في لوحة العائلة."), location: T("Overview → Family (4)", "نظرة عامة → العائلة (4)"), callout: 4 },
      { label: T("Change appointment status", "تغيير حالة موعد"), description: T("Confirm, complete, or cancel from Appointments tab.", "أكد أو أكمل أو ألغِ من تبويب المواعيد."), location: T("Appointments tab row actions", "إجراءات صف تبويب المواعيد") },
      { label: T("Print patient summary", "طباعة ملخص المريض"), description: T("Print-friendly overview for referral or insurance.", "نظرة عامة للطباعة للإحالة أو التأمين."), location: T("Overview → Print", "نظرة عامة → طباعة") },
    ],
    examples: [
      {
        title: T("Review before root canal", "مراجعة قبل علاج قناة"),
        context: T("Dr. Sara opens profile from 10:00 appointment for patient with prior crown work.", "الد. سara تفتح الملف من موعد 10:00 لمريض له تاج سابق."),
        steps: [
          T("Open profile from calendar click.", "افتح الملف من نقر التقويم."),
          T("Timeline shows crown on tooth 46 six months ago.", "الجدول يظهر تاج على السن 46 قبل ستة أشهر."),
          T("Check allergy note — no latex issues.", "راجع ملاحظة الحساسية — لا مشكلة لاتكس."),
          T("Open chart → select tooth 46 → add root canal treatment.", "افتح المخطط → اختر 46 → أضف علاج قناة."),
          T("Assign to approved Treatment Plan #2.", "عيّن لخطة العلاج المعتمدة #2."),
          T("Mark treatment In Progress.", "علّم العلاج قيد التنفيذ."),
        ],
        outcome: T("Clinical context reviewed; treatment documented on correct tooth under active plan.", "السياق السريري مُراجع؛ العلاج موثّق على السن الصحيح ضمن الخطة النشطة."),
      },
      {
        title: T("Insurance checkout same day", "مغادرة تأمين في نفس اليوم"),
        context: T("Insured patient completes filling; front desk bills and starts claim.", "مريض مؤمّن يكمل حشوة؛ الاستقبال يفوتر ويبدأ مطالبة."),
        steps: [
          T("Treatments tab — verify filling Completed, unbilled.", "تبويب العلاجات — تحقق من الحشوة مكتملة غير مفوترة."),
          T("Invoices → Bill from treatments → select filling.", "الفواتير → فوترة من العلاجات → اختر الحشوة."),
          T("Issue invoice INV-2026-0091 with VAT 5%.", "أصدر فاتورة INV-2026-0091 مع VAT 5%."),
          T("Record AED 0 patient copay if fully covered.", "سجّل 0 AED حصة المريض إن التغطية كاملة."),
          T("Open invoice detail → Create claim.", "افتح تفاصيل الفاتورة → إنشاء مطالبة."),
          T("Validate DOH before export.", "تحقق DOH قبل التصدير."),
        ],
        outcome: T("Invoice issued; claim draft created with patient insurance from profile header.", "الفاتورة صادرة؛ مسودة مطالبة ببيانات التأمين من رأس الملف."),
      },
    ],
    tips: [
      { type: "tip", text: T("Timeline links are clickable — use them instead of searching modules.", "روابط الجدول الزمني قابلة للنقر — استخدمها بدل البحث في الوحدات.") },
      { type: "warning", text: T("Verify insurance tab before creating claims — stale member IDs cause rejection.", "تحقق من تبويب التأمين قبل المطالبات — أرقام عضو قديمة تسبب الرفض.") },
      { type: "tip", text: T("Documents tab stores insurance card scans for audit evidence.", "تبويب المستندات يحفظ بطاقات التأمين كدليل تدقيق.") },
      { type: "error", text: T("Do not skip medical notes review — allergies display on Overview only.", "لا تتخطَ مراجعة الملاحظات — الحساسيات تظهر في نظرة عامة فقط.") },
      { type: "tip", text: T("Family links do not merge billing — each patient invoice stays separate.", "روابط العائلة لا تدمج الفوترة — فاتورة كل مريض منفصلة.") },
      { type: "warning", text: T("Completed unbilled treatments show in Bill from Treatments — check before patient leaves.", "العلاجات المكتملة غير المفوترة تظهر في فوترة من العلاجات — تحقق قبل مغادرة المريض.") },
    ],
    related: [
      { path: "/patients", labelKey: "patients", reason: T("Return to full patient list", "العودة لقائمة المرضى") },
      { path: "/treatments", labelKey: "treatments", reason: T("FDI chart and treatment plans", "مخطط FDI وخطط العلاج") },
      { path: "/appointments", labelKey: "appointments", reason: T("Schedule and complete visits", "جدولة وإكمال الزيارات") },
      { path: "/invoices", labelKey: "invoices", reason: T("Patient billing and VAT", "فوترة المريض وVAT") },
    ],
  },
];
