import type { PageHelpDoc } from "../page-help.types";
import { T } from "../help-utils";

export const inventoryDocs: PageHelpDoc[] = [
  {
    id: "inventory",
    pageKey: "inventory",
    title: T("Inventory", "المخزون"),
    purpose: T(
      "The Inventory module tracks dental clinic consumables and materials — stock levels, SKU catalog, expiry dates, reorder alerts, purchase orders, stock adjustments, and movement history. It integrates with Treatments material usage and Dashboard low-stock alerts to prevent clinical downtime from missing supplies.",
      "وحدة المخزون تتتبع مستهلكات ومواد العيادة — مستويات المخزون وكتalog SKU وتواريخ الانتهاء وتنبيهات إعادة الطلب وأوامر الشراء والتعديلات وسجل الحركات. تتكامل مع استهلاك العلاجات وتنبيهات نقص اللوحة لمنع توقف سريري لنقص المستلزمات.",
    ),
    overview: T(
      "Overview tab displays KPIs (total SKUs, low-stock count, expiring soon) and the master stock list with SKU, name, category, quantity on hand, reorder level, unit, supplier link, and expiry. Purchase Orders tab manages replenishment workflow: create PO from supplier, add line items, submit, receive shipment (updates stock), or cancel.\n\nStock adjustments increase or decrease quantity with mandatory reason notes (damage, expiry write-off, count correction). Every movement logs to Recent movements for audit. Low-stock items appear on Dashboard alert strip when quantity ≤ reorder level.\n\nExport CSV downloads current inventory snapshot for external analysis. Expired items must be adjusted out — do not use clinically. PO receiving creates positive stock movements linked to supplier and PO number.\n\nLink suppliers with TRN in Suppliers module before creating POs for UAE compliance.",
      "تبويب النظرة العامة يعرض مؤشرات (إجمالي SKU، عدد النقص، ينتهي قريباً) وقائمة المخزون الرئيسية بSKU والاسم والفئة والكمية وحد إعادة الطلب والوحدة والمورد والانتهاء. تبويب أوامر الشراء يدير إعادة التوريد: إنشاء PO من مورد وإضافة بنود وتقديم واستلام (يحدّث المخزون) أو إلغاء.\n\nتعديلات المخزون تزيد أو تنقص الكمية مع ملاحظة سبب إلزامية (تلف، شطب انتهاء، تصحيح جرد). كل حركة تُسجّل في آخر الحركات للتدقيق. أصناف النقص تظهر في تنبيه اللوحة عندما الكمية ≤ حد إعادة الطلب.\n\nتصدير CSV ينزّل لقطة المخزون للتحليل الخارجي. الأصناف المنتهية يجب إخراجها — لا تُستخدم سريرياً. استلام PO ينشئ حركات إيجابية مرتبطة بالمورد ورقم PO.\n\nاربط موردين بTRN في وحدة الموردين قبل إنشاء PO للامتثال الإماراتي.",
    ),
    visuals: [
      { scene: "inventory", title: T("Inventory overview", "نظرة عامة المخزون"), description: T("Overview/PO tabs (1), low stock KPI (2), Adjust (3), Create PO (4), movements log (5).", "تبويبات (1)، مؤشر النقص (2)، تعديل (3)، PO (4)، سجل الحركات (5).") },
      { scene: "dashboard", title: T("Low-stock alerts", "تنبيهات النقص"), description: T("Dashboard alert strip links here when SKUs below reorder.", "شريط تنبيه اللوحة يربط هنا عند SKU دون إعادة الطلب.") },
      { scene: "generic-table", title: T("Stock list table", "جدول قائمة المخزون"), description: T("Sortable SKU list with filters.", "قائمة SKU قابلة للفرز بمرشحات.") },
    ],
    workflows: [
      {
        title: T("Replenish via purchase order", "إعادة التوريد عبر أمر شراء"),
        steps: [
          { label: T("Identify low stock", "حدد النقص"), detail: T("Dashboard alert or KPI (2).", "تنبيه اللوحة أو المؤشر (2).") },
          { label: T("Create purchase order", "أنشئ أمر شراء"), detail: T("PO tab → Create (4).", "تبويب PO → إنشاء (4).") },
          { label: T("Select supplier and lines", "اختر المورد والبنود"), detail: T("Link SKUs with qty and unit cost.", "اربط SKU بكمية وتكلفة.") },
          { label: T("Submit PO", "قدّم PO"), detail: T("Status Submitted until receipt.", "حالة مقدم حتى الاستلام.") },
          { label: T("Receive shipment", "استلم الشحنة"), detail: T("Receive action updates stock (+qty).", "إجراء الاستلام يحدّث المخزون (+كمية).") },
          { label: T("Verify movement log", "تحقق من سجل الحركات"), detail: T("PO receipt entry (5).", "إدخال استلام PO (5).") },
        ],
      },
      {
        title: T("Write off expired stock", "شطب مخزون منتهٍ"),
        steps: [
          { label: T("Filter expiring/expired", "رشّح منتهي/ينتهي"), detail: T("Overview filters.", "مرشحات النظرة العامة.") },
          { label: T("Adjust stock negative", "عدّل المخزون بالنقص"), detail: T("Adjust (3) with Expired reason.", "تعديل (3) بسبب منتهٍ.") },
          { label: T("Document in notes", "وثّق في الملاحظات"), detail: T("Batch/lot reference for audit.", "مرجع دفعة للتدقيق.") },
          { label: T("Confirm quantity zero or removed", "أكد الكمية صفر أو إزالة"), detail: T("Verify KPI updates.", "تحقق تحديث المؤشر.") },
        ],
      },
    ],
    fields: [
      { name: T("Overview / PO tabs", "تبويب نظرة عامة / PO"), description: T("Switch between stock list and purchase order management.", "بدّل بين قائمة المخزون وإدارة أوامر الشراء."), location: T("Page top", "أعلى الصفحة"), callout: 1 },
      { name: T("SKU", "SKU"), description: T("Unique stock-keeping unit code for each item.", "رمز وحدة حفظ مخزون فريد لكل صنف."), example: T("DNT-GLV-M", "DNT-GLV-M") },
      { name: T("Item name / category", "اسم الصنف / الفئة"), description: T("Descriptive name and grouping (PPE, restorative, etc.).", "اسم وصفي وت grouping (معدات حماية، ترميم، إلخ)."), location: T("Stock list columns", "أعمدة قائمة المخزون") },
      { name: T("Quantity on hand", "الكمية المتاحة"), description: T("Current stock level after all movements.", "مستوى المخزون الحالي بعد كل الحركات."), example: T("42 boxes", "42 علبة") },
      { name: T("Reorder level", "حد إعادة الطلب"), description: T("Threshold triggering low-stock alert and Dashboard banner.", "عتبة تفعيل تنبيه النقص وشريط اللوحة."), example: T("10", "10") },
      { name: T("Low stock KPI", "مؤشر النقص"), description: T("Count of SKUs at or below reorder level.", "عدد SKU عند أو دون حد إعادة الطلب."), location: T("Overview KPI row", "صف مؤشرات النظرة العامة"), callout: 2 },
      { name: T("Expiry date", "تاريخ الانتهاء"), description: T("Per-batch or item expiry for perishable materials.", "انتهاء لكل دفعة أو صنف للمواد القابلة للانتهاء."), example: T("2026-12-31", "2026-12-31") },
      { name: T("Unit of measure", "وحدة القياس"), description: T("Box, vial, pack — used in PO and treatment usage.", "علبة، قارورة، عبوة — في PO واستهلاك العلاج."), example: T("Box of 100", "علبة 100") },
      { name: T("Linked supplier", "المورد المرتبط"), description: T("Default vendor from Suppliers module for PO prefills.", "المورد الافتراضي من وحدة الموردين لتعبئة PO."), location: T("Item detail", "تفاصيل الصنف") },
      { name: T("Adjust stock dialog", "حوار تعديل المخزون"), description: T("+/- quantity with reason: receipt, usage, damage, expiry, count.", "+/- كمية مع سبب: استلام، استخدام، تلف، انتهاء، جرد."), location: T("Adjust button (3)", "زر التعديل (3)"), callout: 3 },
      { name: T("Create PO button", "زر إنشاء PO"), description: T("Start new purchase order from low stock or manually.", "ابدأ PO جديد من النقص أو يدوياً."), location: T("PO tab toolbar (4)", "شريط تبويب PO (4)"), callout: 4 },
      { name: T("PO status", "حالة PO"), description: T("Draft, Submitted, Partially Received, Received, Cancelled.", "مسودة، مقدم، مستلم جزئياً، مستلم، ملغى.") },
      { name: T("PO line items", "بنود PO"), description: T("SKU, order qty, received qty, unit cost.", "SKU، كمية طلب، مستلم، تكلفة وحدة.") },
      { name: T("Stock movements log", "سجل حركات المخزون"), description: T("Recent adjustments, PO receipts, treatment consumption.", "تعديلات أخيرة، استلام PO، استهلاك علاج."), location: T("Overview bottom panel (5)", "لوحة أسفل النظرة (5)"), callout: 5 },
      { name: T("Unit cost / valuation", "تكلفة الوحدة / التقييم"), description: T("Optional cost for PO and inventory valuation reports.", "تكلفة اختيارية لـ PO وتقارير تقييم المخزون."), location: T("Item detail / PO lines", "تفاصيل الصنف / بنود PO") },
    ],
    actions: [
      { label: T("Add inventory item", "إضافة صنف"), description: T("Create new SKU in catalog.", "أنشئ SKU جديد في الكatalog."), location: T("Overview toolbar", "شريط النظرة العامة") },
      { label: T("Adjust stock", "تعديل المخزون"), description: T("Manual +/- with reason note.", "+/- يدوي مع سبب."), location: T("Overview (3)", "النظرة العامة (3)"), callout: 3 },
      { label: T("Create purchase order", "إنشاء أمر شراء"), description: T("Order from supplier.", "اطلب من المورد."), location: T("PO tab (4)", "تبويب PO (4)"), callout: 4 },
      { label: T("Receive PO", "استلام PO"), description: T("Increment stock on shipment arrival.", "زِد المخزون عند وصول الشحنة."), location: T("PO detail → Receive", "تفاصيل PO → استلام") },
      { label: T("Create PO from low stock", "PO من النقص"), description: T("Pre-fill lines for items below reorder.", "عبّئ بنود الأصناف دون إعادة الطلب."), location: T("Low stock panel action", "إجراء لوحة النقص") },
      { label: T("Export CSV", "تصدير CSV"), description: T("Download inventory snapshot.", "نزّل لقطة المخزون."), location: T("Toolbar", "شريط الأدوات") },
      { label: T("Filter low stock", "تصفية النقص"), description: T("Show only SKUs needing reorder.", "اعرض SKU التي تحتاج إعادة طلب."), location: T("Overview filters", "مرشحات النظرة") },
      { label: T("Filter expiring", "تصفية الانتهاء"), description: T("Items expiring within 30/60/90 days.", "أصناف تنتهي خلال 30/60/90 يوماً."), location: T("Overview filters", "مرشحات النظرة") },
      { label: T("Cancel PO", "إلغاء PO"), description: T("Cancel unsubmitted or unreceived order.", "ألغِ طلب غير مقدم/غير مستلم."), location: T("PO detail", "تفاصيل PO") },
      { label: T("View movement history", "عرض تاريخ الحركات"), description: T("Audit trail per SKU.", "مسار تدقيق لكل SKU."), location: T("Item detail → Movements", "تفاصيل → حركات") },
      { label: T("Link supplier to item", "ربط مورد بالصنف"), description: T("Default vendor for replenishment.", "مورد افتراضي للتوريد."), location: T("Item edit form", "نموذج تعديل الصنف") },
    ],
    examples: [
      {
        title: T("Replenish gloves and composite", "إعادة توريد قفازات ومركب"),
        context: T("Dashboard shows 3 low-stock items after busy week.", "اللوحة تظهر 3 أصناف نقص بعد أسبوع مزدحم."),
        steps: [
          T("Open Inventory from alert.", "افتح المخزون من التنبيه."),
          T("Create PO → supplier Dental Supplies LLC.", "أنشئ PO → مورد Dental Supplies LLC."),
          T("Add gloves SKU qty 20, composite qty 5.", "أضف قفازات 20، مركب 5."),
          T("Submit PO.", "قدّم PO."),
          T("On delivery, Receive PO — stock updates.", "عند التسليم، استلم PO — يتحدث المخزون."),
          T("Dashboard alert clears.", "ينتهي تنبيه اللوحة."),
        ],
        outcome: T("Stock restored; movements logged with PO reference.", "المخزون مُستعاد؛ الحركات مسجّلة بمرجع PO."),
      },
    ],
    tips: [
      { type: "warning", text: T("Expired items should be adjusted out — do not use clinically.", "المنتهية يجب إخراجها — لا تُستخدم سريرياً.") },
      { type: "tip", text: T("Set reorder level based on weekly usage plus lead time.", "حدّد إعادة الطلب حسب الاستخدام الأسبوعي وزمن التوريد.") },
      { type: "tip", text: T("Treatment material usage auto-decrements stock when documented.", "استهلاك العلاج يخصم المخزون تلقائياً عند التوثيق.") },
      { type: "error", text: T("Receiving PO without verifying qty causes inventory drift — count on receipt.", "استلام PO دون التحقق من الكمية يسبب انحرافاً — عد عند الاستلام.") },
      { type: "tip", text: T("Export CSV monthly for external accountant inventory valuation.", "صدّر CSV شهرياً لتقييم مخزون المحاسب الخارجي.") },
    ],
    related: [
      { path: "/suppliers", labelKey: "suppliers", reason: T("Vendor contacts and TRN for POs", "جهات الموردين وTRN لـ PO") },
      { path: "/reports", labelKey: "reports", reason: T("Inventory report tab", "تبويب تقرير المخزون") },
      { path: "/treatments", labelKey: "treatments", reason: T("Material consumption from clinical docs", "استهلاك المواد من التوثيق السريري") },
      { path: "/dashboard", labelKey: "dashboard", reason: T("Low-stock alert source", "مصدر تنبيه النقص") },
    ],
  },
  {
    id: "suppliers",
    pageKey: "suppliers",
    title: T("Suppliers", "الموردون"),
    purpose: T(
      "The Suppliers module maintains vendor master data for inventory purchase orders — company name, contact person, phone, email, address, and UAE Tax Registration Number (TRN). Accurate supplier records streamline PO creation and support VAT-compliant procurement documentation.",
      "وحدة الموردين تحفظ بيانات الموردين الرئيسية لأوامر شراء المخزون — اسم الشركة وجهة الاتصال والهاتف والبريد والعنوان وTRN. سجلات دقيقة تُبسّط PO وتدعم مستندات الشراء المتوافقة مع VAT.",
    ),
    overview: T(
      "Suppliers list shows all active vendors in a searchable table. Add Supplier opens a form for legal name, trade name, primary contact, communication channels, payment terms notes, and TRN required for UAE tax invoices from vendors.\n\nEach supplier can be linked as default on inventory SKUs — when creating a PO, selecting the supplier pre-filters orderable items. PO history per supplier visible from detail view helps compare lead times and pricing.\n\nInactive suppliers can be hidden from PO dropdown without deleting historical PO records. Export supplier list CSV for procurement records. TRN format validated loosely — verify against vendor tax certificate.\n\nCoordinate with Inventory PO tab: supplier must exist before ordering replenishment stock.",
      "قائمة الموردين تعرض كل البائعين النشطين في جدول قابل للبحث. إضافة مورد يفتح نموذجاً للاسم القانوني والتجاري وجهة الاتصال وقنوات التواصل وشروط الدفع وTRN المطلوب لفواتير الموردين.\n\nكل مورد يمكن ربطه افتراضياً على SKU — عند PO، اختيار المورد يُ prefiltre الأصناف. تاريخ PO لكل مورد من التفاصيل يقارن أوقات التوريد والأسعار.\n\nالموردون غير النشطين يُخفون من قائمة PO دون حذف PO التاريخية. تصدير CSV لسجلات المشتريات. TRN يُتحقق منه — قارن بشهادة الضريبة.\n\nنسّق مع تبويب PO: يجب وجود المورد قبل طلب التوريد.",
    ),
    visuals: [
      { scene: "generic-table", title: T("Suppliers list", "قائمة الموردين"), description: T("Toolbar (1), table (2), row actions (3).", "شريط (1)، جدول (2)، إجراءات (3).") },
      { scene: "inventory", title: T("PO linkage", "ربط PO"), description: T("Suppliers selected when creating purchase orders (4).", "الموردون يُختارون عند PO (4).") },
      { scene: "setup", title: T("Clinic TRN context", "سياق TRN العيادة"), description: T("Clinic TRN in Setup complements vendor TRN records.", "TRN العيادة في الإعداد يكمّل سجلات TRN المورد.") },
    ],
    workflows: [
      {
        title: T("Onboard new dental supplier", "إ onboarding مورد أسنان جديد"),
        steps: [
          { label: T("Add Supplier", "إضافة مورد"), detail: T("From list toolbar.", "من شريط القائمة.") },
          { label: T("Enter company and TRN", "أدخل الشركة وTRN"), detail: T("From vendor tax certificate.", "من شهادة ضريبة المورد.") },
          { label: T("Add contact and terms", "أضف جهة اتصال وشروط"), detail: T("Lead time and payment notes.", "زمن التوريد وملاحظات الدفع.") },
          { label: T("Link SKUs in Inventory", "اربط SKU في المخزون"), detail: T("Set default supplier per item.", "المورد الافتراضي لكل صنف.") },
          { label: T("Create first PO", "أنشئ أول PO"), detail: T("Test replenishment workflow.", "اختبر مسار التوريد.") },
        ],
      },
    ],
    fields: [
      { name: T("Supplier name", "اسم المورد"), description: T("Legal or trade name on invoices.", "الاسم القانوني أو التجاري على الفواتير."), example: T("Gulf Dental Supplies LLC", "Gulf Dental Supplies LLC") },
      { name: T("Contact person", "جهة الاتصال"), description: T("Primary sales representative.", "ممثل المبيعات الرئيسي."), location: T("Supplier form", "نموذج المورد") },
      { name: T("Phone / Email", "الهاتف / البريد"), description: T("Order and delivery coordination.", "تنسيق الطلب والتسليم."), example: T("procurement@vendor.ae", "procurement@vendor.ae") },
      { name: T("TRN", "TRN"), description: T("UAE Tax Registration Number for VAT compliance on vendor invoices.", "رقم التسجيل الضريبي الإماراتي لامتثال VAT على فواتير المورد."), example: T("100123456700003", "100123456700003") },
      { name: T("Address", "العنوان"), description: T("Delivery and billing address.", "عنوان التسليم والفوترة.") },
      { name: T("Payment terms notes", "ملاحظات شروط الدفع"), description: T("Net 30, COD, etc. for internal reference.", "30 يوم، COD، إلخ للمرجع الداخلي.") },
      { name: T("Active flag", "علامة نشط"), description: T("Inactive hidden from new PO dropdown.", "غير النشط مخفي من PO الجديد.") },
      { name: T("Linked inventory count", "عدد المخزون المرتبط"), description: T("SKUs using this default supplier.", "SKU التي تستخدم هذا المورد افتراضياً.") },
      { name: T("PO history", "تاريخ PO"), description: T("Past orders and receive dates.", "طلبات سابقة وتواريخ استلام.") },
      { name: T("Notes", "ملاحظات"), description: T("Internal procurement comments.", "تعليقات مشتريات داخلية.") },
    ],
    actions: [
      { label: T("Add supplier", "إضافة مورد"), description: T("Create vendor record.", "أنشئ سجل مورد."), location: T("Toolbar", "شريط الأدوات") },
      { label: T("Edit supplier", "تعديل مورد"), description: T("Update contact or TRN.", "حدّث جهة الاتصال أو TRN."), location: T("Row actions", "إجراءات الصف") },
      { label: T("Deactivate supplier", "تعطيل مورد"), description: T("Hide from PO without deleting history.", "أخفِ من PO دون حذف التاريخ."), location: T("Edit form", "نموذج التعديل") },
      { label: T("Create PO for supplier", "إنشاء PO للمورد"), description: T("Shortcut to Inventory PO tab.", "اختصار لتبويب PO."), location: T("Supplier detail", "تفاصيل المورد") },
      { label: T("Export suppliers CSV", "تصدير CSV"), description: T("Vendor master export.", "تصدير بيانات الموردين."), location: T("Toolbar", "شريط الأدوات") },
      { label: T("Search suppliers", "بحث الموردين"), description: T("Filter by name or TRN.", "رشّح بالاسم أو TRN."), location: T("Search bar", "شريط البحث") },
      { label: T("View linked SKUs", "عرض SKU المرتبطة"), description: T("Items defaulting to this vendor.", "أصناف افتراض هذا البائع."), location: T("Detail panel", "لوحة التفاصيل") },
      { label: T("View PO history", "عرض تاريخ PO"), description: T("Past purchase orders.", "أوامر شراء سابقة."), location: T("Detail panel", "لوحة التفاصيل") },
    ],
    examples: [
      {
        title: T("Register supplier before monthly PO", "تسجيل مورد قبل PO شهري"),
        context: T("New composite vendor for inventory replenishment.", "مورد مركب جديد للتوريد."),
        steps: [
          T("Add supplier with TRN from invoice.", "أضف مورداً بTRN من الفاتورة."),
          T("Link composite SKUs default supplier.", "اربط SKU المركب كمورد افتراضي."),
          T("Create PO in Inventory.", "أنشئ PO في المخزون."),
        ],
        outcome: T("PO references vendor with valid TRN for accounts payable.", "PO يشير لمورد بTRN صالح للذمم الدائنة."),
      },
    ],
    tips: [
      { type: "tip", text: T("Store vendor tax certificate scan in internal notes or linked document if supported.", "احفظ شهادة ضريبة المورد في ملاحظات أو مستند.") },
      { type: "warning", text: T("Missing TRN complicates VAT input credit reconciliation.", "غياب TRN يعقّد مطابقة VAT.") },
      { type: "tip", text: T("Deactivate instead of delete to preserve PO audit trail.", "عطّل بدل الحذف للحفاظ على مسار PO.") },
    ],
    related: [
      { path: "/inventory", labelKey: "inventory", reason: T("Purchase orders and stock receipt", "أوامر الشراء واستلام المخزون") },
      { path: "/reports", labelKey: "reports", reason: T("Inventory valuation reports", "تقارير تقييم المخزون") },
      { path: "/setup", labelKey: "setup", reason: T("Clinic TRN and profile", "TRN وملف العيادة") },
    ],
  },
];
