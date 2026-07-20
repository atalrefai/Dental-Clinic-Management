import type { PageHelpDoc } from "../page-help.types";
import { T } from "../help-utils";

export const appointmentsDocs: PageHelpDoc[] = [
  {
    id: "appointments",
    pageKey: "appointments",
    title: T("Appointments", "المواعيد"),
    purpose: T(
      "The Appointments module schedules and manages all patient visits in DCMS with calendar views, conflict detection, treatment chair assignment, recurring series, waitlist, and automated SMS reminders. It connects clinical workflow to Treatments documentation and front-desk billing when visits are marked completed.",
      "وحدة المواعيد تجدول وتدير جميع زيارات المرضى في DCMS بعروض تقويم وكشف تعارض وتعيين كراسي علاج وسلاسل متكررة وقائمة انتظار وتذكيرات SMS. تربط المسار السريري بتوثيق العلاجات والفوترة عند إكمال الزيارات.",
    ),
    overview: T(
      "Switch between Calendar and Waitlist tabs. The calendar supports Day and Week views with 30-minute time slots and one column per dentist. Appointment blocks show patient name, procedure type, and status color; click a block to open the detail panel for status changes, notes, or Document treatment link.\n\nQuick Book opens a side panel with patient autocomplete, dentist selector, date/time picker, duration presets (30–120 minutes or service-based), treatment chair dropdown, and optional Recurring series (weekly, biweekly, monthly). The system blocks double-booking the same dentist or patient in overlapping slots.\n\nWaitlist holds patients waiting for cancelled slots — when an appointment is cancelled, eligible waitlist entries can be notified. Send Reminders processes due 24-hour and 2-hour SMS notifications via the Notifications module.\n\nCompleted visits can deep-link to Treatments with patient context. Appointment statuses include Scheduled, Confirmed, Completed, Cancelled, and No-show. Doctors Schedule availability rules govern bookable windows.",
      "بدّل بين تبويبي التقويم وقائمة الانتظار. التقويم يدعم عروض يوم وأسبوع بفترات 30 دقيقة وعمود لكل طبيب. كتل المواعيد تعرض اسم المريض ونوع الإجراء ولون الحالة؛ انقر لفتح لوحة التفاصيل لتغيير الحالة أو الملاحظات أو رابط توثيق العلاج.\n\nالحجز السريع يفتح لوحة جانبية بإكمال المريض واختيار الطبيب والتاريخ/الوقت ومدة مسبقة (30–120 دقيقة أو حسب الخدمة) وكرسي علاج وسلسلة متكررة اختيارية. النظام يمنع الحجز المزدوج لنفس الطبيب أو المريض في فترات متداخلة.\n\nقائمة الانتظار تحتفظ بمرضى ينتظرون مواعيد ملغاة — عند الإلغاء يمكن إخطار المؤهلين. إرسال التذكيرات يعالج SMS المستحقة 24 و2 ساعة عبر وحدة الإشعارات.\n\nالزيارات المكتملة تنتقل للعلاجات بسياق المريض. الحالات: مجدول، مؤكد، مكتمل، ملغى، عدم حضور. جدول الأطباء يحكم النوافذ القابلة للحجز.",
    ),
    visuals: [
      { scene: "appointments-calendar", title: T("Calendar view", "عرض التقويم"), description: T("Day/week toggle (1), dentist columns (2), 30-min slots (3), appointment blocks (4), drag-drop (5), Calendar/Waitlist tabs (6).", "تبديل يوم/أسبوع (1)، أعمدة الأطباء (2)، فترات 30 د (3)، كتل المواعيد (4)، سحب وإفلات (5)، تبويبات (6).") },
      { scene: "appointments-book", title: T("Quick book form", "نموذج الحجز السريع"), description: T("Patient (1), dentist (2), datetime (3), duration (4), chair (5), recurring (6).", "المريض (1)، الطبيب (2)، التاريخ/الوقت (3)، المدة (4)، الكرسي (5)، التكرار (6).") },
      { scene: "appointments-waitlist", title: T("Waitlist panel", "لوحة قائمة الانتظار"), description: T("Add patients (2), set preferences (3), book or remove (4–5) when slots open.", "أضف مرضى (2)، حدّد التفضيلات (3)، احجز أو أزل (4–5) عند توفر فترات.") },
      { scene: "patients-profile", title: T("Patient context", "سياق المريض"), description: T("Click patient name on block to open profile before treatment.", "انقر اسم المريض على الكتلة لفتح الملف قبل العلاج.") },
    ],
    workflows: [
      {
        title: T("Book a single appointment", "حجز موعد مفرد"),
        steps: [
          { label: T("Open Quick Book", "افتح الحجز السريع"), detail: T("Click + Book on calendar toolbar or empty slot.", "انقر + حجز في شريط التقويم أو فترة فارغة.") },
          { label: T("Search patient", "ابحث عن المريض"), detail: T("Autocomplete by name, file number, or phone (callout 1).", "إكمال تلقائي بالاسم أو الملف أو الهاتف (دليل 1).") },
          { label: T("Select dentist and time", "اختر الطبيب والوقت"), detail: T("Conflict check runs on dentist and patient (callouts 2–3).", "فحص التعارض على الطبيب والمريض (دليل 2–3).") },
          { label: T("Set duration and chair", "حدد المدة والكرسي"), detail: T("Use 30–120 min presets or service duration (4–5).", "استخدم 30–120 د أو مدة الخدمة (4–5).") },
          { label: T("Save appointment", "احفظ الموعد"), detail: T("Block appears on calendar; optional confirmation SMS queued.", "تظهر الكتلة في التقويم؛ SMS تأكيد اختياري في الطابور.") },
        ],
      },
      {
        title: T("Book recurring follow-up series", "حجز سلسلة متابعة متكررة"),
        steps: [
          { label: T("Enable Recurring checkbox", "فعّل خانة التكرار"), detail: T("In quick book form (callout 6).", "في نموذج الحجز (دليل 6).") },
          { label: T("Choose frequency", "اختر التكرار"), detail: T("Weekly, biweekly, or monthly pattern.", "أسبوعي أو كل أسبوعين أو شهري.") },
          { label: T("Set occurrence count", "حدد عدد التكرارات"), detail: T("e.g. 4 visits for ortho adjustments.", "مثلاً 4 زيارات لتعديلات تقويم.") },
          { label: T("Verify each generated date", "تحقق من كل تاريخ مُولّد"), detail: T("System skips dentist leave days from Doctors Schedule.", "النظام يتخطى أيام إجازة الطبيب من جدول الأطباء.") },
          { label: T("Save series as linked group", "احفظ السلسلة كمجموعة"), detail: T("Cancel or move one occurrence without affecting others optionally.", "ألغِ أو انقل حدوثاً دون التأثير على الباقي اختيارياً.") },
        ],
      },
    ],
    fields: [
      { name: T("Calendar / Waitlist tabs", "تبويب التقويم / الانتظار"), description: T("Primary navigation between scheduled calendar and patients waiting for open slots.", "التنقل الرئيسي بين التقويم المجدول ومرضى انتظار الفترات."), location: T("Top of Appointments page", "أعلى صفحة المواعيد"), callout: 6 },
      { name: T("Day / Week view toggle", "تبديل يوم / أسبوع"), description: T("Day view shows one date with all dentists; Week view spans seven days per dentist row or column layout.", "عرض اليوم يظهر تاريخاً واحداً لجميع الأطباء؛ الأسبوع يغطي سبعة أيام."), location: T("Calendar toolbar", "شريط التقويم"), callout: 1 },
      { name: T("Dentist columns", "أعمدة الأطباء"), description: T("Each active dentist with a Doctors Schedule entry gets a column. Leave days show as unavailable gray zones.", "كل طبيب نشط له جدول يحصل على عمود. أيام الإجازة رمادية غير متاحة."), location: T("Calendar grid header", "رأس شبكة التقويم"), callout: 2 },
      { name: T("30-minute time slots", "فترات 30 دقيقة"), description: T("Vertical grid from clinic open to close per Doctors Schedule. Drag appointment to reschedule within same day.", "شبكة عمودية من فتح العيادة للإغلاق حسب جدول الأطباء. اسحب الموعد لإعادة الجدولة."), location: T("Left time axis", "محور الوقت يسار"), callout: 3 },
      { name: T("Appointment block", "كتلة الموعد"), description: T("Shows patient short name, procedure label, status color. Click opens detail drawer.", "تعرض اسم المريض المختصر ونوع الإجراء ولون الحالة. النقر يفتح لوحة التفاصيل."), location: T("Calendar grid cells", "خلايا شبكة التقويم"), example: T("Ahmad K. — Checkup — Confirmed", "أحمد خ. — فحص — مؤكد"), callout: 4 },
      { name: T("Patient search (quick book)", "بحث المريض (حجز سريع)"), description: T("Required field with autocomplete across EMR index. Create new patient link if not found.", "حقل مطلوب بإكمال تلقائي عبر فهرس EMR. رابط مريض جديد إن لم يُوجد."), location: T("Quick book panel", "لوحة الحجز السريع"), callout: 1 },
      { name: T("Dentist selector", "اختيار الطبيب"), description: T("Required; triggers conflict detection against existing appointments and leave calendar.", "مطلوب؛ يفعّل كشف التعارض مع المواعيد والإجازات."), location: T("Quick book panel", "لوحة الحجز السريع"), callout: 2 },
      { name: T("Date and time", "التاريخ والوقت"), description: T("Must fall within dentist weekly schedule windows. Past dates blocked for new bookings.", "يجب أن يقع ضمن نوافذ الجدول الأسبوعي. التواريخ الماضية محظورة للحجوزات الجديدة."), location: T("Quick book panel", "لوحة الحجز السريع"), callout: 3 },
      { name: T("Duration presets", "مدة مسبقة"), description: T("30, 45, 60, 90, 120 minutes or linked service procedure default from Setup.", "30، 45، 60، 90، 120 دقيقة أو افتراض إجراء من الإعداد."), location: T("Quick book panel", "لوحة الحجز السريع"), callout: 4 },
      { name: T("Treatment chair", "كرسي العلاج"), description: T("Optional room/chair assignment for multi-chair clinics. Helps avoid chair double-booking.", "تعيين اختياري للغرفة/الكرسي في عيادات متعددة الكراسي."), location: T("Quick book panel", "لوحة الحجز السريع"), callout: 5 },
      { name: T("Recurring series options", "خيارات السلسلة المتكررة"), description: T("Weekly, biweekly, monthly with end date or occurrence count. Creates linked appointment group.", "أسبوعي أو كل أسبوعين أو شهري مع تاريخ انتهاء أو عدد. ينشئ مجموعة مواعيد مرتبطة."), location: T("Quick book panel checkbox", "خانة في لوحة الحجز"), callout: 6 },
      { name: T("Appointment status", "حالة الموعد"), description: T("Scheduled → Confirmed → Completed / Cancelled / No-show. Completed enables treatment documentation link.", "مجدول → مؤكد → مكتمل / ملغى / عدم حضور. المكتمل يفعّل رابط توثيق العلاج."), location: T("Detail panel", "لوحة التفاصيل"), example: T("Confirmed", "مؤكد") },
      { name: T("Waitlist entry", "إدخال قائمة الانتظار"), description: T("Patient, preferred dentist, date range, and priority. Promoted when matching slot cancels.", "المريض والطبيب المفضل ونطاق التاريخ والأولوية. يُرقّى عند إلغاء فترة مطابقة."), location: T("Waitlist tab", "تبويب الانتظار") },
      { name: T("Procedure / visit type", "نوع الزيارة / الإجراء"), description: T("Labels calendar block and can set default duration from Setup specialties.", "يُسمّي كتلة التقويم ويمكن أن يحدد المدة من تخصصات الإعداد."), location: T("Quick book and detail panel", "الحجز السريع ولوحة التفاصيل"), example: T("Root canal — 90 min", "قناة — 90 د") },
      { name: T("Reminder status", "حالة التذكير"), description: T("Tracks 24h and 2h SMS send state via Notifications log.", "يتتبع إرسال SMS 24 و2 ساعة عبر سجل الإشعارات."), location: T("Detail panel", "لوحة التفاصيل") },
    ],
    actions: [
      { label: T("Quick book", "حجز سريع"), description: T("Open side panel for fast scheduling with conflict checks.", "افتح لوحة جانبية للجدولة السريعة مع فحص التعارض."), location: T("Calendar toolbar + Book", "شريط التقويم + حجز"), steps: [T("Click + Book.", "انقر + حجز."), T("Fill patient, dentist, time.", "املأ المريض والطبيب والوقت."), T("Save.", "احفظ.")] },
      { label: T("Drag to reschedule", "اسحب لإعادة الجدولة"), description: T("Move appointment block to new slot on same calendar.", "انقل الكتلة لفترة جديدة على نفس التقويم."), location: T("Calendar grid (5)", "شبكة التقويم (5)"), callout: 5 },
      { label: T("Change status", "تغيير الحالة"), description: T("Confirm, complete, cancel, or no-show from detail panel.", "أكد أو أكمل أو ألغِ أو سجّل عدم حضور من لوحة التفاصيل."), location: T("Appointment detail drawer", "لوحة تفاصيل الموعد"), steps: [T("Click block.", "انقر الكتلة."), T("Select new status.", "اختر الحالة."), T("Save.", "احفظ.")] },
      { label: T("Send reminders", "إرسال التذكيرات"), description: T("Batch process due 24h and 2h SMS reminders.", "معالجة دفعية لتذكيرات SMS 24 و2 ساعة."), location: T("Toolbar → Send Reminders", "شريط الأدوات → إرسال التذكيرات"), steps: [T("Click Send Reminders.", "انقر إرسال التذكيرات."), T("Review count processed.", "راجع العدد المعالج."), T("Check Notifications for failures.", "تحقق من الإشعارات للفاشل.")] },
      { label: T("Document treatment", "توثيق العلاج"), description: T("Deep-link to Treatments with patient and appointment context.", "انتقال للعلاجات بسياق المريض والموعد."), location: T("Detail panel on Completed visit", "لوحة التفاصيل للزيارة المكتملة"), steps: [T("Mark Completed.", "علّم مكتمل."), T("Click Document treatment.", "انقر توثيق العلاج."), T("Record on FDI chart.", "سجّل على مخطط FDI.")] },
      { label: T("Add to waitlist", "إضافة لقائمة الانتظار"), description: T("Register patient waiting for cancellation slot.", "سجّل مريضاً ينتظر فترة ملغاة."), location: T("Waitlist tab → Add", "تبويب الانتظار → إضافة"), steps: [T("Switch to Waitlist.", "بدّل للانتظار."), T("Add entry with preferences.", "أضف إدخالاً بالتفضيلات."), T("Save.", "احفظ.")] },
      { label: T("Promote waitlist on cancel", "ترقية الانتظار عند الإلغاء"), description: T("When cancelling, offer to notify or book waitlist patient.", "عند الإلغاء، اعرض إخطار أو حجز مريض الانتظار."), location: T("Cancel dialog", "حوار الإلغاء"), steps: [T("Cancel appointment.", "ألغِ الموعد."), T("Select waitlist candidate.", "اختر مرشح الانتظار."), T("Book or notify.", "احجز أو أبلغ.")] },
      { label: T("Open patient profile", "فتح ملف المريض"), description: T("Click patient name on appointment block.", "انقر اسم المريض على الكتلة."), location: T("Calendar block (4)", "كتلة التقويم (4)"), callout: 4 },
      { label: T("Filter by dentist", "تصفية حسب الطبيب"), description: T("Show single dentist column in busy clinics.", "اعرض عمود طبيب واحد في عيادات مزدحمة."), location: T("Calendar toolbar filter", "مرشح شريط التقويم") },
      { label: T("Print day schedule", "طباعة جدول اليوم"), description: T("Print-friendly day view for front desk.", "عرض يوم للطباعة للاستقبال."), location: T("Toolbar → Print", "شريط الأدوات → طباعة") },
      { label: T("Create recurring series", "إنشاء سلسلة متكررة"), description: T("Multi-visit booking for ortho or hygiene recall.", "حجز متعدد الزيارات للتقويم أو recall."), location: T("Quick book → Recurring (6)", "الحجز السريع → التكرار (6)"), callout: 6 },
    ],
    examples: [
      {
        title: T("Book follow-up series for ortho", "حجز سلسلة متابعة تقويم"),
        context: T("Patient needs monthly adjustments for 6 months with Dr. Ali.", "المريض يحتاج تعديلات شهرية 6 أشهر مع الد. علي."),
        steps: [
          T("Quick book → select patient and Dr. Ali.", "حجز سريع → اختر المريض والد. علي."),
          T("Enable Recurring → monthly, 6 occurrences.", "فعّل التكرار → شهري، 6 مرات."),
          T("Set 45-minute duration and Chair 2.", "حدد 45 دقيقة والكرسي 2."),
          T("Save — verify six blocks on calendar.", "احفظ — تحقق من ست كتل."),
          T("Send Reminders enabled for each date.", "التذكيرات مفعّلة لكل تاريخ."),
        ],
        outcome: T("Six linked appointments created; conflicts with Dr. Ali leave auto-skipped.", "ست مواعيد مرتبطة؛ التعارض مع إجازة الد. علي يُتخطى تلقائياً."),
      },
      {
        title: T("Handle cancellation with waitlist", "معالجة إلغاء مع قائمة الانتظار"),
        context: T("Patient cancels Thursday 14:00 slot; waitlist has urgent case.", "مريض يلغي الخميس 14:00؛ الانتظار فيه حالة عاجلة."),
        steps: [
          T("Open appointment → status Cancelled.", "افتح الموعد → حالة ملغى."),
          T("System suggests waitlist match.", "النظام يقترح تطابق انتظار."),
          T("Call waitlist patient and confirm.", "اتصل بمريض الانتظار وأكد."),
          T("Book promoted appointment in freed slot.", "احجز الموعد المُرقّى في الفترة."),
          T("Remove entry from waitlist.", "أزل الإدخال من الانتظار."),
        ],
        outcome: T("Slot refilled same day; no chair downtime.", "الفترة مُملوءة في نفس اليوم؛ لا توقف للكرسي."),
      },
      {
        title: T("Complete visit and document treatment", "إكمال زيارة وتوثيق علاج"),
        context: T("Hygiene appointment finishes; scaler treatment must be recorded.", "موعد تنظيف ينتهي؛ يجب تسجيل علاج الت scaling."),
        steps: [
          T("Mark appointment Completed.", "علّم الموعد مكتمل."),
          T("Click Document treatment.", "انقر توثيق العلاج."),
          T("Add prophylaxis on relevant teeth.", "أضف prophylaxis على الأسنان المعنية."),
          T("Set status Completed for billing.", "اجعل الحالة مكتملة للفوترة."),
          T("Front desk bills from treatments.", "الاستقبال يفوتر من العلاجات."),
        ],
        outcome: T("Clinical record linked to visit; ready for VAT invoice.", "سجل سريري مرتبط بالزيارة؛ جاهز لفاتورة VAT."),
      },
    ],
    tips: [
      { type: "warning", title: T("Double-booking blocked", "الحجز المزدوج ممنوع"), text: T("Same dentist or patient overlapping slots are rejected — adjust time or dentist.", "تداخل نفس الطبيب أو المريض مرفوض — عدّل الوقت أو الطبيب.") },
      { type: "tip", text: T("Configure Doctors Schedule before heavy booking — missing hours allow unintended slots.", "اضبط جدول الأطباء قبل الحجز الكثيف — غياب الساعات يسمح بفترات غير مقصودة.") },
      { type: "tip", text: T("When slot cancels, check Waitlist tab to fill chair quickly.", "عند إلغاء فترة، راجع الانتظار لملء الكرسي سريعاً.") },
      { type: "warning", text: T("No-show status helps track missed revenue — do not delete cancelled blocks.", "حالة عدم الحضور تتبع الإيراد الضائع — لا تحذف الكتل الملغاة.") },
      { type: "tip", text: T("24h and 2h reminders require valid patient phone in EMR.", "تذكيرات 24 و2 ساعة تتطلب هاتفاً صالحاً في EMR.") },
      { type: "error", text: T("Booking outside dentist schedule may succeed if schedule missing — always maintain Doctors Schedule.", "الحجز خارج جدول الطبيب قد ينجح إن غاب الجدول — حافظ دائماً على جدول الأطباء.") },
      { type: "tip", text: T("Recurring series saves front desk time for hygiene recall programs.", "السلسلة المتكررة توفر وقت الاستقبال لبرامج recall.") },
    ],
    related: [
      { path: "/doctors-schedule", labelKey: "doctors_schedule", reason: T("Working hours and leave drive availability", "ساعات العمل والإجازات تحكم التوفر") },
      { path: "/treatments", labelKey: "treatments", reason: T("Document clinical work after completed visits", "توثيق العمل السريري بعد الزيارات المكتملة") },
      { path: "/patients", labelKey: "patients", reason: T("Patient EMR required for every booking", "EMR المريض مطلوب لكل حجز") },
      { path: "/notifications", labelKey: "notifications", reason: T("SMS reminder delivery log and retry", "سجل وإعادة محاولة تذكيرات SMS") },
    ],
  },
];
