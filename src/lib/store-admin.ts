import { z } from "zod";

/** Client-safe vocabulary of the manager-only Flow Store Admin API v1. Never sent to customers. */
export const CATALOG_STATUSES = ["draft", "published", "hidden"] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];
export const catalogStatusLabels: Record<CatalogStatus, string> = {
  draft: "مسودة",
  published: "منشور",
  hidden: "مخفي",
};

export const IMAGE_KEY_PATTERN = /^products\/[0-9a-f]{32}\.(jpg|png|webp)$/;
export const MAX_IMAGES = 8;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_SIDE = 4096;
export const PRICE_CURRENCY = "د.ل";

export type StockAvailability =
  { status: "recorded"; quantity: number; formattedQuantity: string } | { status: "unknown" };

/** One accounting item. Private to the manager: holds the reference price and recorded quantity. */
export type AccountingItem = {
  itemNo: string;
  internalName: string;
  barcode: string | null;
  unitName: string | null;
  packSize: string | null;
  referencePrice: number | null;
  availability: StockAvailability;
};

export type CatalogProduct = {
  id: string;
  itemNo: string;
  internalName: string;
  storeName: string;
  storeDescription: string;
  usageInstructions: string;
  categoryId: string | null;
  imageRefs: string[];
  approvedPrice: number | null;
  priceUnitLabel: string;
  featured: boolean;
  displayOrder: number | null;
  publishStatus: string;
  revision: string;
};

export type CatalogCategories = Record<string, string>;

export type CatalogFailure =
  | "not_configured"
  | "rejected"
  | "unavailable"
  | "conflict"
  | "precondition"
  | "invalid"
  | "not_found"
  | "images"
  | "not_ready"
  | "review_required";
export type CatalogResult<T> = { ok: true; data: T } | { ok: false; reason: CatalogFailure };

export const failureMessages: Record<CatalogFailure, string> = {
  not_configured:
    "مفتاح إدارة الكتالوج (STORE_ADMIN_V1_SECRET) غير مهيأ على الخادم بعد. يضيفه مالك المشروع من إعدادات المشروع ← الأسرار، ولا يُكتب هنا أو في المحادثة.",
  rejected: "رفض Teryaq Flow مفتاح إدارة الكتالوج. يجب تصحيح المفتاح في أسرار المشروع.",
  unavailable: "تعذر الوصول إلى Teryaq Flow أو مصدر المحاسبة حالياً. لم يُحفظ شيء. حاول لاحقاً.",
  conflict: "تغيّر هذا المنتج منذ آخر تحميل. أعد التحميل ثم راجع التغييرات من جديد.",
  precondition: "رقم النسخة مفقود. أعد تحميل المنتج ثم حاول مجدداً.",
  invalid: "رفض Teryaq Flow البيانات المرسلة. راجع الحقول ثم حاول مجدداً.",
  not_found: "العنصر غير موجود في Teryaq Flow.",
  images: "إحدى الصور غير موجودة في تخزين المتجر. أزلها أو ارفعها من جديد.",
  not_ready: "النشر يتطلب قسماً معتمداً وسعراً معتمداً ووحدة بيع.",
  review_required: "النشر يتطلب تأكيد مراجعة المعاينة.",
};

const clean = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, " ").trim())
    .pipe(z.string().max(max));

/** The only product fields the manager may edit. No role, status, internal name or reference price. */
export const draftFieldsSchema = z.object({
  storeName: clean(200).pipe(z.string().min(1)),
  storeDescription: clean(2000),
  usageInstructions: clean(2000),
  categoryId: z
    .string()
    .regex(/^[a-z][a-z0-9_]{0,39}$/)
    .nullable(),
  imageRefs: z
    .array(z.string().regex(IMAGE_KEY_PATTERN))
    .max(MAX_IMAGES)
    .refine((refs) => new Set(refs).size === refs.length),
  approvedPrice: z.number().positive().max(1_000_000).nullable(),
  priceUnitLabel: clean(40),
  featured: z.boolean(),
  displayOrder: z.number().int().min(0).max(100_000).nullable(),
});
export type DraftFields = z.infer<typeof draftFieldsSchema>;

export type DraftForm = {
  storeName: string;
  storeDescription: string;
  usageInstructions: string;
  categoryId: string;
  imageRefs: string[];
  price: string;
  priceUnitLabel: string;
  featured: boolean;
  displayOrder: string;
};
export type DraftErrors = Partial<Record<keyof DraftForm, string>>;

export function formFromProduct(product: CatalogProduct | null, fallbackName = ""): DraftForm {
  return {
    storeName: product?.storeName ?? fallbackName,
    storeDescription: product?.storeDescription ?? "",
    usageInstructions: product?.usageInstructions ?? "",
    categoryId: product?.categoryId ?? "",
    imageRefs: product?.imageRefs ?? [],
    price: product?.approvedPrice == null ? "" : String(product.approvedPrice),
    priceUnitLabel: product?.priceUnitLabel ?? "",
    featured: product?.featured ?? false,
    displayOrder: product?.displayOrder == null ? "" : String(product.displayOrder),
  };
}

const latinDigits = (value: string) =>
  value
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".")
    .trim();

/** Validates the form before anything is sent. Returns the exact editable fields. */
export function checkDraft(
  form: DraftForm,
): { ok: true; data: DraftFields } | { ok: false; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const priceText = latinDigits(form.price);
  let approvedPrice: number | null = null;
  if (priceText) {
    if (/^\d{1,7}(\.\d{1,3})?$/.test(priceText) && Number(priceText) > 0) {
      approvedPrice = Number(priceText);
    } else errors.price = "أدخل سعراً صحيحاً بالدينار الليبي، مثل 12.5";
  }
  const orderText = latinDigits(form.displayOrder);
  let displayOrder: number | null = null;
  if (orderText) {
    if (/^\d{1,6}$/.test(orderText)) displayOrder = Number(orderText);
    else errors.displayOrder = "ترتيب العرض رقم صحيح.";
  }
  if (!form.storeName.trim()) errors.storeName = "اسم العرض في المتجر مطلوب.";
  if (form.storeName.trim().length > 200) errors.storeName = "الاسم طويل جداً.";
  if (form.storeDescription.trim().length > 2000) errors.storeDescription = "الوصف طويل جداً.";
  if (form.usageInstructions.trim().length > 2000) errors.usageInstructions = "النص طويل جداً.";
  if (form.priceUnitLabel.trim().length > 40) errors.priceUnitLabel = "وحدة البيع طويلة جداً.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const parsed = draftFieldsSchema.safeParse({
    storeName: form.storeName,
    storeDescription: form.storeDescription,
    usageInstructions: form.usageInstructions,
    categoryId: form.categoryId || null,
    imageRefs: form.imageRefs,
    approvedPrice,
    priceUnitLabel: form.priceUnitLabel,
    featured: form.featured,
    displayOrder,
  });
  if (!parsed.success) return { ok: false, errors: { storeName: "تعذر قبول البيانات المدخلة." } };
  return { ok: true, data: parsed.data };
}

/** What still blocks publication: an approved category, a manually approved price and a unit. */
export function publishBlockers(
  product: Pick<CatalogProduct, "categoryId" | "approvedPrice" | "priceUnitLabel">,
  categories: CatalogCategories,
): string[] {
  const blockers: string[] = [];
  if (!product.categoryId || !(product.categoryId in categories))
    blockers.push("اختر قسماً معتمداً");
  if (product.approvedPrice == null || !(product.approvedPrice > 0)) {
    blockers.push("أدخل سعر البيع المعتمد");
  }
  if (!product.priceUnitLabel.trim()) blockers.push("أدخل وحدة البيع");
  return blockers;
}

export type GenerationKind = "description" | "usage";
export type GenerationResult =
  | { ok: true; text: string; reviewRequired: true }
  | { ok: false; reason: "insufficient" | "unavailable" | "not_configured" | "credits" };
export const generationMessages: Record<Exclude<GenerationResult, { ok: true }>["reason"], string> =
  {
    insufficient:
      "المعلومات الموثقة غير كافية لتوليد النص. أضف حقائق من العبوة أو النشرة مع مصدرها، أو اكتب النص يدوياً.",
    unavailable: "خدمة التوليد غير متاحة حالياً. لم يُكتب أي نص.",
    not_configured: "خدمة التوليد غير مهيأة على الخادم (LOVABLE_API_KEY مفقود).",
    credits: "رصيد خدمة الذكاء الاصطناعي في مساحة العمل غير كافٍ. لم يُكتب أي نص.",
  };
