import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  Eye,
  EyeOff,
  ImagePlus,
  Package,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { EmptyState } from "./empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  CATALOG_STATUSES,
  MAX_IMAGES,
  MAX_IMAGE_BYTES,
  PRICE_CURRENCY,
  catalogStatusLabels,
  checkDraft,
  failureMessages,
  formFromProduct,
  generationMessages,
  publishBlockers,
  type AccountingItem,
  type CatalogCategories,
  type CatalogFailure,
  type CatalogProduct,
  type CatalogResult,
  type CatalogStatus,
  type DraftErrors,
  type DraftFields,
  type DraftForm,
  type GenerationKind,
} from "@/lib/store-admin";
import {
  createCatalogDraft,
  generateCatalogDraftText,
  getCatalogCategories,
  getCatalogItem,
  getCatalogItemStock,
  getCatalogProduct,
  hideCatalogProduct,
  listCatalogProducts,
  publishCatalogProduct,
  searchCatalogItems,
  updateCatalogDraft,
  uploadCatalogImage,
} from "@/lib/store-admin.functions";

type Editing = { itemNo: string; productId: string | null };
type Notice = { kind: "success" | "error"; text: string } | null;

const statusLabel = (status: string) =>
  status in catalogStatusLabels ? catalogStatusLabels[status as CatalogStatus] : status;
const statusBadge = (status: string) =>
  status === "published"
    ? "badge"
    : status === "draft"
      ? "badge badge-warm"
      : "badge badge-neutral";
const money = (value: number) => `${value.toLocaleString("en-US", { maximumFractionDigits: 3 })}`;

function Failure({ reason, onRetry }: { reason: CatalogFailure; onRetry?: () => void }) {
  return (
    <div className="catalog-failure" role="alert" data-testid={`catalog-failure-${reason}`}>
      <ShieldAlert size={20} />
      <p>{failureMessages[reason]}</p>
      {onRetry && (
        <button type="button" className="button button-small button-outline" onClick={onRetry}>
          <RefreshCw size={14} /> إعادة المحاولة
        </button>
      )}
    </div>
  );
}

/** Manager-only catalog management. Every read and write goes through manager-checked server functions. */
export function CatalogPanel({ isManager }: { isManager: boolean }) {
  const [status, setStatus] = useState<CatalogStatus>("draft");
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const list = useServerFn(listCatalogProducts);
  const products = useQuery({
    queryKey: ["catalog", "products", status],
    queryFn: () => list({ data: { status } }),
    enabled: isManager && !editing,
    staleTime: 0,
  });

  if (!isManager) {
    return (
      <section className="admin-panel">
        <EmptyState
          icon={ShieldAlert}
          title="إدارة الكتالوج متاحة للمدير فقط"
          description="اختيار المنتجات واعتماد الأسعار والنشر إجراءات يقوم بها مدير الصيدلية."
        />
      </section>
    );
  }
  if (editing) {
    return (
      <ProductEditor
        key={`${editing.itemNo}:${editing.productId ?? "new"}`}
        editing={editing}
        onClose={() => setEditing(null)}
      />
    );
  }

  const result = products.data;
  const blocked = result && !result.ok && result.reason === "not_configured";
  return (
    <>
      <div className="inline-notice catalog-intro">
        <ShieldCheck size={20} />
        <p>
          اختر الصنف من نظام المحاسبة، ثم راجع اسم العرض والوصف والسعر المعتمد ووحدة البيع قبل
          النشر. لا يُنشر أي منتج تلقائياً، ولا تُستورد الأصناف دفعة واحدة.
        </p>
      </div>
      <section className="admin-panel" data-testid="catalog-panel">
        <div className="admin-filter-tabs" role="tablist" aria-label="حالة المنتجات">
          {CATALOG_STATUSES.map((value) => (
            <a
              key={value}
              role="tab"
              href="#"
              aria-selected={status === value}
              className={status === value ? "active" : ""}
              onClick={(event) => {
                event.preventDefault();
                setStatus(value);
              }}
            >
              {value === "draft" ? "المسودات" : value === "published" ? "المنشورة" : "المخفية"}
              {status === value && result?.ok && <span>{result.data.length}</span>}
            </a>
          ))}
        </div>
        <div className="admin-list-toolbar">
          <span className="small-note">المنتجات تُقرأ وتُحفظ مباشرة في Teryaq Flow.</span>
          <button
            type="button"
            className="button button-primary"
            disabled={!result || blocked === true}
            onClick={() => setPicking((open) => !open)}
          >
            <Plus size={16} /> إضافة منتج من المحاسبة
          </button>
        </div>
        {picking && (
          <ItemPicker
            onPick={(itemNo) => {
              setPicking(false);
              setEditing({ itemNo, productId: null });
            }}
          />
        )}
        {products.isPending ? (
          <p className="catalog-loading" role="status">
            جارٍ تحميل المنتجات...
          </p>
        ) : products.isError || !result ? (
          <Failure reason="unavailable" onRetry={() => void products.refetch()} />
        ) : !result.ok ? (
          <Failure reason={result.reason} onRetry={() => void products.refetch()} />
        ) : result.data.length === 0 ? (
          <EmptyState
            compact
            icon={Package}
            title={`لا توجد منتجات في «${statusLabel(status)}»`}
            description="أضف منتجاً من نظام المحاسبة ليظهر هنا كمسودة."
          />
        ) : (
          <div className="catalog-rows">
            {result.data.map((product) => (
              <div className="catalog-row" key={product.id}>
                <span>
                  <strong>{product.storeName || "بدون اسم عرض"}</strong>
                  <small>
                    {product.internalName} · <bdi>{product.itemNo}</bdi>
                  </small>
                </span>
                <span>
                  {product.approvedPrice == null ? (
                    <small>السعر غير معتمد</small>
                  ) : (
                    <>
                      <bdi>{money(product.approvedPrice)}</bdi> {PRICE_CURRENCY}
                      {product.priceUnitLabel && <small>لكل {product.priceUnitLabel}</small>}
                    </>
                  )}
                </span>
                <span className={statusBadge(product.publishStatus)}>
                  {statusLabel(product.publishStatus)}
                </span>
                <button
                  type="button"
                  className="button button-small button-outline"
                  onClick={() => setEditing({ itemNo: product.itemNo, productId: product.id })}
                >
                  فتح ومراجعة
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function ItemPicker({ onPick }: { onPick: (itemNo: string) => void }) {
  const search = useServerFn(searchCatalogItems);
  const [term, setTerm] = useState("");
  const mutation = useMutation({ mutationFn: (q: string) => search({ data: { q } }) });
  const result = mutation.data;
  return (
    <div className="catalog-picker" data-testid="catalog-picker">
      <form
        className="catalog-picker-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (term.trim().length >= 2) mutation.mutate(term);
        }}
      >
        <div className="store-search">
          <Search size={18} />
          <input
            aria-label="بحث في أصناف المحاسبة"
            placeholder="الاسم أو الباركود أو رقم الصنف..."
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </div>
        <button
          type="submit"
          className="button button-outline"
          disabled={term.trim().length < 2 || mutation.isPending}
        >
          {mutation.isPending ? "جارٍ البحث..." : "بحث"}
        </button>
      </form>
      {mutation.isError && <Failure reason="unavailable" />}
      {result && !result.ok && <Failure reason={result.reason} />}
      {result?.ok && result.data.length === 0 && (
        <p className="small-note">لا توجد أصناف مطابقة في نظام المحاسبة.</p>
      )}
      {result?.ok && result.data.length > 0 && (
        <div className="catalog-rows">
          {result.data.map((item) => (
            <button
              type="button"
              className="catalog-row catalog-pick"
              key={item.itemNo}
              onClick={() => onPick(item.itemNo)}
            >
              <span>
                <strong>{item.internalName}</strong>
                <small>
                  رقم الصنف <bdi>{item.itemNo}</bdi>
                  {item.barcode && (
                    <>
                      {" "}
                      · باركود <bdi>{item.barcode}</bdi>
                    </>
                  )}
                </small>
              </span>
              <span>
                <small>الكمية المسجلة</small>
                {item.availability.status === "recorded"
                  ? item.availability.formattedQuantity || item.availability.quantity
                  : "غير معروفة"}
              </span>
              <span className="badge badge-neutral">اختيار</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductEditor({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const getItem = useServerFn(getCatalogItem);
  const getCategories = useServerFn(getCatalogCategories);
  const getProduct = useServerFn(getCatalogProduct);
  // A draft created in this editor is reloaded by its own id, never as a new draft again.
  const productId = useRef(editing.productId);
  const load = useQuery({
    queryKey: ["catalog", "editor", editing.itemNo, editing.productId],
    queryFn: async () => {
      const [item, categories, product] = await Promise.all([
        getItem({ data: { itemNo: editing.itemNo } }),
        getCategories(),
        productId.current ? getProduct({ data: { id: productId.current } }) : null,
      ]);
      return { item, categories, product };
    },
    staleTime: 0,
    gcTime: 0,
    // The form is rebuilt only by the explicit reload, so unsaved edits survive a tab switch.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const back = (
    <button type="button" className="text-link catalog-back" onClick={onClose}>
      <ArrowRight size={15} /> العودة إلى قائمة المنتجات
    </button>
  );
  const data = load.data;
  const reason: CatalogFailure | null = load.isError
    ? "unavailable"
    : !data
      ? null
      : data.product && !data.product.ok
        ? data.product.reason
        : !data.categories.ok
          ? data.categories.reason
          : !data.product && !data.item.ok
            ? data.item.reason
            : null;
  if (load.isPending) {
    return (
      <section className="admin-panel">
        {back}
        <p className="catalog-loading" role="status">
          جارٍ تحميل بيانات المنتج...
        </p>
      </section>
    );
  }
  if (reason || !data || !data.categories.ok) {
    return (
      <section className="admin-panel">
        {back}
        <Failure reason={reason ?? "unavailable"} onRetry={() => void load.refetch()} />
      </section>
    );
  }
  const product = data.product?.ok ? data.product.data : null;
  return (
    <>
      {back}
      <EditorForm
        key={`${product?.revision ?? "new"}:${load.dataUpdatedAt}`}
        itemNo={editing.itemNo}
        item={data.item}
        categories={data.categories.data}
        initialProduct={product}
        initialImageUrls={data.product?.ok ? data.product.imageUrls : {}}
        onReload={() => void load.refetch()}
        onSaved={(id) => {
          productId.current = id;
        }}
      />
    </>
  );
}

/** Decodes and re-encodes the picture in the browser, which drops EXIF and other metadata. */
async function prepareImage(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const encode = (type: string) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86));
    const webp = await encode("image/webp");
    if (webp?.type === "image/webp") return webp;
    return await encode("image/jpeg");
  } catch {
    return null;
  }
}

function EditorForm(props: {
  itemNo: string;
  item: CatalogResult<AccountingItem>;
  categories: CatalogCategories;
  initialProduct: CatalogProduct | null;
  initialImageUrls: Record<string, string>;
  onReload: () => void;
  onSaved: (id: string) => void;
}) {
  const { categories } = props;
  const queryClient = useQueryClient();
  const create = useServerFn(createCatalogDraft);
  const update = useServerFn(updateCatalogDraft);
  const publish = useServerFn(publishCatalogProduct);
  const hide = useServerFn(hideCatalogProduct);
  const upload = useServerFn(uploadCatalogImage);
  const generate = useServerFn(generateCatalogDraftText);
  const readStock = useServerFn(getCatalogItemStock);

  const [item, setItem] = useState(props.item.ok ? props.item.data : null);
  const [product, setProduct] = useState(props.initialProduct);
  const initial = formFromProduct(props.initialProduct, item?.internalName ?? "");
  const [form, setForm] = useState<DraftForm>(initial);
  const [saved, setSaved] = useState(props.initialProduct ? JSON.stringify(initial) : "");
  const [errors, setErrors] = useState<DraftErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [stale, setStale] = useState(false);
  const [preview, setPreview] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [imageUrls, setImageUrls] = useState(props.initialImageUrls);
  const [facts, setFacts] = useState("");
  const [sources, setSources] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const dirty = JSON.stringify(form) !== saved;
  const blockers = product ? publishBlockers(product, categories) : [];
  const internalName = product?.internalName || item?.internalName || "";

  const change = <K extends keyof DraftForm>(field: K, value: DraftForm[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors(({ [field]: _removed, ...rest }) => rest);
    setNotice(null);
    setReviewed(false);
  };
  const fail = (reason: CatalogFailure) => {
    if (reason === "conflict" || reason === "precondition") setStale(true);
    setNotice({ kind: "error", text: failureMessages[reason] });
  };
  const accept = (next: CatalogProduct, text: string) => {
    const nextForm = formFromProduct(next);
    setProduct(next);
    props.onSaved(next.id);
    setForm(nextForm);
    setSaved(JSON.stringify(nextForm));
    setReviewed(false);
    setPreview(false);
    setNotice({ kind: "success", text });
    void queryClient.invalidateQueries({ queryKey: ["catalog", "products"] });
  };
  const onError = () => setNotice({ kind: "error", text: failureMessages.unavailable });

  const save = useMutation({
    mutationFn: (fields: DraftFields) =>
      product
        ? update({ data: { id: product.id, revision: product.revision, fields } })
        : create({ data: { itemNo: props.itemNo, fields } }),
    onSuccess: (result) =>
      result.ok
        ? accept(result.data, "تم حفظ المسودة في Teryaq Flow. لم يُنشر المنتج.")
        : fail(result.reason),
    onError,
  });
  const publishing = useMutation({
    mutationFn: (current: CatalogProduct) =>
      publish({ data: { id: current.id, revision: current.revision, reviewed: true } }),
    onSuccess: (result) =>
      result.ok ? accept(result.data, "تم نشر المنتج للعملاء المعتمدين.") : fail(result.reason),
    onError,
  });
  const hiding = useMutation({
    mutationFn: (current: CatalogProduct) =>
      hide({ data: { id: current.id, revision: current.revision } }),
    onSuccess: (result) =>
      result.ok ? accept(result.data, "تم إخفاء المنتج من المتجر.") : fail(result.reason),
    onError,
  });
  const uploading = useMutation({
    mutationFn: async (file: File) => {
      const blob = await prepareImage(file);
      if (!blob) return { ok: false as const, reason: "invalid" as const };
      if (blob.size > MAX_IMAGE_BYTES) return { ok: false as const, reason: "invalid" as const };
      const data = new FormData();
      data.append("file", new File([blob], "image", { type: blob.type }));
      return upload({ data });
    },
    onSuccess: (result) => {
      if (!result.ok) {
        setNotice({
          kind: "error",
          text:
            result.reason === "invalid"
              ? "تعذر قبول الصورة. استخدم صورة JPG أو PNG أو WebP لا تتجاوز 5 ميغابايت."
              : "تعذر رفع الصورة. يرجى المحاولة مجدداً.",
        });
        return;
      }
      setImageUrls((urls) => ({ ...urls, [result.key]: result.url }));
      setForm((current) =>
        current.imageRefs.length >= MAX_IMAGES
          ? current
          : { ...current, imageRefs: [...current.imageRefs, result.key] },
      );
      setReviewed(false);
      setNotice({ kind: "success", text: "تم رفع الصورة. احفظ المسودة لربطها بالمنتج." });
    },
    onError: () => setNotice({ kind: "error", text: "تعذر رفع الصورة. يرجى المحاولة مجدداً." }),
  });
  const generating = useMutation({
    mutationFn: (kind: GenerationKind) =>
      generate({
        data: {
          kind,
          itemNo: props.itemNo,
          storeName: form.storeName,
          internalName,
          packaging: [item?.packSize, item?.unitName].filter(Boolean).join(" "),
          categoryLabel: categories[form.categoryId] ?? "",
          verifiedFacts: facts,
          sources,
        },
      }),
    onSuccess: (result, kind) => {
      if (!result.ok) {
        setNotice({ kind: "error", text: generationMessages[result.reason] });
        return;
      }
      change(kind === "usage" ? "usageInstructions" : "storeDescription", result.text);
      setNotice({
        kind: "success",
        text: "نص مقترح يحتاج مراجعتك. عدّله كما تريد؛ لن يُحفظ قبل ضغط «حفظ كمسودة».",
      });
    },
    onError: () => setNotice({ kind: "error", text: generationMessages.unavailable }),
  });
  const stock = useMutation({
    mutationFn: () => readStock({ data: { itemNo: props.itemNo } }),
    onSuccess: (result) => (result.ok ? setItem(result.data) : fail(result.reason)),
    onError,
  });

  const busy = save.isPending || publishing.isPending || hiding.isPending;
  const field = (
    name: "storeName" | "price" | "priceUnitLabel" | "displayOrder",
    label: string,
    options: { ltr?: boolean; hint?: string; mode?: "decimal" | "numeric" } = {},
  ) => (
    <label>
      {label}
      <input
        value={form[name]}
        dir={options.ltr ? "ltr" : undefined}
        inputMode={options.mode}
        placeholder={options.hint}
        aria-invalid={errors[name] ? true : undefined}
        onChange={(event) => change(name, event.target.value)}
      />
      {errors[name] && <span className="field-error">{errors[name]}</span>}
    </label>
  );
  const firstImage = form.imageRefs[0] ? imageUrls[form.imageRefs[0]] : undefined;

  return (
    <form
      className="catalog-editor"
      noValidate
      data-testid="catalog-editor"
      onSubmit={(event) => {
        event.preventDefault();
        const checked = checkDraft(form);
        if (!checked.ok) {
          setErrors(checked.errors);
          setNotice({ kind: "error", text: "يرجى تصحيح الحقول المشار إليها ثم الحفظ." });
          return;
        }
        save.mutate(checked.data);
      }}
    >
      <section className="admin-panel catalog-private">
        <div className="admin-panel-heading">
          <h2>بيانات المحاسبة</h2>
          <span className="badge badge-neutral">خاصة بالمدير</span>
        </div>
        {item ? (
          <dl className="catalog-facts">
            <div>
              <dt>الاسم الداخلي</dt>
              <dd>{item.internalName}</dd>
            </div>
            <div>
              <dt>رقم الصنف</dt>
              <dd>
                <bdi>{item.itemNo}</bdi>
              </dd>
            </div>
            <div>
              <dt>الباركود المسجل</dt>
              <dd>{item.barcode ? <bdi>{item.barcode}</bdi> : "غير مسجل"}</dd>
            </div>
            <div>
              <dt>العبوة / الوحدة</dt>
              <dd>{[item.packSize, item.unitName].filter(Boolean).join(" · ") || "غير مسجلة"}</dd>
            </div>
            <div>
              <dt>الكمية المسجلة</dt>
              <dd>
                {item.availability.status === "recorded"
                  ? item.availability.formattedQuantity || item.availability.quantity
                  : "غير معروفة"}
              </dd>
            </div>
            <div>
              <dt>السعر المرجعي من المحاسب</dt>
              <dd>
                {item.referencePrice == null ? (
                  "غير مسجل"
                ) : (
                  <>
                    <bdi>{money(item.referencePrice)}</bdi> {PRICE_CURRENCY}
                  </>
                )}
              </dd>
            </div>
          </dl>
        ) : (
          <dl className="catalog-facts">
            <div>
              <dt>الاسم الداخلي</dt>
              <dd>{internalName}</dd>
            </div>
            <div>
              <dt>رقم الصنف</dt>
              <dd>
                <bdi>{props.itemNo}</bdi>
              </dd>
            </div>
          </dl>
        )}
        <p className="small-note catalog-note">
          {item
            ? "الكمية المسجلة بعد خصم الحجوزات وتشمل المخزون منتهي الصلاحية، وليست كمية مضمونة للبيع. السعر المرجعي ليس سعر بيع معتمداً. هذه البيانات لا تظهر للعملاء."
            : "تعذرت قراءة بيانات المحاسبة الآن. يمكنك متابعة تعديل بيانات العرض."}
        </p>
        <button
          type="button"
          className="button button-small button-outline catalog-note"
          disabled={stock.isPending}
          onClick={() => stock.mutate()}
        >
          <RefreshCw size={14} /> {stock.isPending ? "جارٍ التحديث..." : "تحديث الكمية المسجلة"}
        </button>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <h2>بيانات العرض في المتجر</h2>
          <span className={statusBadge(product?.publishStatus ?? "draft")}>
            {product ? statusLabel(product.publishStatus) : "مسودة جديدة"}
          </span>
        </div>
        <div className="settings-form">
          {product?.publishStatus === "published" && (
            <p className="form-notice">أي تعديل يعيد المنتج إلى مسودة حتى تراجعه وتنشره من جديد.</p>
          )}
          {field("storeName", "اسم العرض للعملاء")}
          <label>
            القسم
            <Select
              dir="rtl"
              {...(form.categoryId ? { value: form.categoryId } : {})}
              onValueChange={(value) => change("categoryId", value)}
            >
              <SelectTrigger aria-label="القسم">
                <SelectValue placeholder="اختر قسماً معتمداً" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(categories).map(([id, label]) => (
                  <SelectItem key={id} value={id}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <div className="catalog-pair">
            {field("price", `سعر البيع المعتمد (${PRICE_CURRENCY})`, {
              ltr: true,
              mode: "decimal",
              hint: "يُدخل يدوياً",
            })}
            {field("priceUnitLabel", "وحدة البيع", { hint: "مثل: علبة" })}
          </div>
          <label>
            وصف المنتج
            <textarea
              rows={4}
              value={form.storeDescription}
              aria-invalid={errors.storeDescription ? true : undefined}
              onChange={(event) => change("storeDescription", event.target.value)}
            />
            {errors.storeDescription && (
              <span className="field-error">{errors.storeDescription}</span>
            )}
          </label>
          <label>
            طريقة الاستخدام
            <textarea
              rows={4}
              value={form.usageInstructions}
              aria-invalid={errors.usageInstructions ? true : undefined}
              onChange={(event) => change("usageInstructions", event.target.value)}
            />
            {errors.usageInstructions && (
              <span className="field-error">{errors.usageInstructions}</span>
            )}
          </label>
          <div className="catalog-generate">
            <strong>اقتراح نص من حقائق موثقة</strong>
            <label>
              حقائق موثقة من العبوة أو النشرة
              <textarea
                rows={3}
                value={facts}
                placeholder="انسخ هنا ما هو مكتوب على العبوة أو في النشرة فقط"
                onChange={(event) => setFacts(event.target.value)}
              />
            </label>
            <label>
              المصدر
              <input
                value={sources}
                placeholder="مثل: نشرة الشركة المصنعة داخل العبوة"
                onChange={(event) => setSources(event.target.value)}
              />
            </label>
            <div className="catalog-actions">
              <button
                type="button"
                className="button button-small button-outline"
                disabled={generating.isPending}
                onClick={() => generating.mutate("description")}
              >
                <Sparkles size={14} /> توليد الوصف
              </button>
              <button
                type="button"
                className="button button-small button-outline"
                disabled={
                  generating.isPending || facts.trim().length < 20 || sources.trim().length < 3
                }
                onClick={() => generating.mutate("usage")}
              >
                <Sparkles size={14} /> توليد طريقة الاستخدام
              </button>
            </div>
            <p className="small-note">
              {generating.isPending
                ? "جارٍ التوليد..."
                : "يُكتب النص من الحقائق التي تدخلها فقط، دون جرعات أو دواعي استعمال غير مذكورة. طريقة الاستخدام تتطلب حقائق ومصدراً. راجع كل نص قبل الحفظ."}
            </p>
          </div>
          <div className="catalog-images">
            <strong>
              صور المنتج ({form.imageRefs.length}/{MAX_IMAGES})
            </strong>
            <div className="catalog-thumbs">
              {form.imageRefs.map((key) => (
                <div className="catalog-thumb" key={key}>
                  {imageUrls[key] ? <img src={imageUrls[key]} alt="" /> : <Package size={22} />}
                  <button
                    type="button"
                    aria-label="إزالة الصورة"
                    onClick={() =>
                      change(
                        "imageRefs",
                        form.imageRefs.filter((ref) => ref !== key),
                      )
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="catalog-thumb catalog-thumb-add"
                disabled={uploading.isPending || form.imageRefs.length >= MAX_IMAGES}
                onClick={() => fileInput.current?.click()}
              >
                <ImagePlus size={22} />
                <span>{uploading.isPending ? "جارٍ الرفع..." : "رفع صورة"}</span>
              </button>
            </div>
            <input
              ref={fileInput}
              type="file"
              hidden
              aria-label="اختيار صورة المنتج"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) uploading.mutate(file);
              }}
            />
            <p className="small-note">
              JPG أو PNG أو WebP حتى 5 ميغابايت. تُحفظ الصور في تخزين خاص بالمتجر وتراها أنت فقط
              حالياً: واجهة العملاء لا تعرض هذه الصور بعد، فالنشر يتم دون صورة ظاهرة للعميل.
            </p>
          </div>
          <div className="settings-switch">
            <span id="featured-label">منتج مميز</span>
            <span dir="ltr">
              <Switch
                aria-labelledby="featured-label"
                checked={form.featured}
                onCheckedChange={(value) => change("featured", value)}
              />
            </span>
          </div>
          {field("displayOrder", "ترتيب العرض (اختياري)", { ltr: true, mode: "numeric" })}
        </div>
      </section>

      {preview && (
        <section className="admin-panel catalog-preview" data-testid="catalog-preview">
          <div className="admin-panel-heading">
            <h2>معاينة كما يراها العميل المعتمد</h2>
          </div>
          <div className="catalog-preview-body">
            <article className="product-card">
              <div className="product-image">
                {firstImage ? <img src={firstImage} alt="" /> : <Package size={34} />}
              </div>
              <h3>{form.storeName}</h3>
              {form.storeDescription && <p>{form.storeDescription}</p>}
              <div className="product-price">
                {form.price ? (
                  <>
                    <bdi>{form.price}</bdi> <span>{PRICE_CURRENCY}</span>
                    {form.priceUnitLabel && <span>/ {form.priceUnitLabel}</span>}
                  </>
                ) : (
                  <span>السعر غير محدد</span>
                )}
              </div>
            </article>
            <div>
              <h3>طريقة الاستخدام</h3>
              <p className="catalog-preview-text">{form.usageInstructions || "لم تُكتب بعد."}</p>
              <p className="small-note">
                القسم: {categories[form.categoryId] ?? "غير محدد"}. لا تظهر للعميل الكمية المسجلة
                ولا السعر المرجعي ولا الاسم الداخلي.
                {firstImage && " الصورة هنا للمعاينة فقط ولن تظهر للعملاء حالياً."}
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="settings-save catalog-save">
        {notice ? (
          <p
            className={notice.kind === "error" ? "form-notice form-notice-error" : "form-notice"}
            role={notice.kind === "error" ? "alert" : "status"}
          >
            {notice.text}
          </p>
        ) : (
          <span className="small-note">
            {dirty
              ? "لديك تغييرات غير محفوظة."
              : blockers.length > 0
                ? `قبل النشر: ${blockers.join("، ")}.`
                : "لا توجد تغييرات غير محفوظة."}
          </span>
        )}
        {stale ? (
          <button type="button" className="button button-primary" onClick={props.onReload}>
            <RefreshCw size={16} /> إعادة تحميل المنتج
          </button>
        ) : (
          <div className="catalog-actions">
            <button type="submit" className="button button-primary" disabled={!dirty || busy}>
              <Save size={16} /> {save.isPending ? "جارٍ الحفظ..." : "حفظ كمسودة"}
            </button>
            <button
              type="button"
              className="button button-outline"
              onClick={() => {
                setPreview((open) => !open);
                setReviewed(false);
              }}
            >
              <Eye size={16} /> {preview ? "إغلاق المعاينة" : "معاينة"}
            </button>
            {product && product.publishStatus !== "hidden" && (
              <button
                type="button"
                className="button button-outline"
                disabled={busy || dirty}
                onClick={() => hiding.mutate(product)}
              >
                <EyeOff size={16} /> {hiding.isPending ? "جارٍ الإخفاء..." : "إخفاء"}
              </button>
            )}
          </div>
        )}
      </div>

      {product && product.publishStatus !== "published" && !stale && (
        <section className="admin-panel catalog-publish">
          <label className="catalog-review">
            <input
              type="checkbox"
              checked={reviewed}
              disabled={!preview || dirty || blockers.length > 0}
              onChange={(event) => setReviewed(event.target.checked)}
            />
            <span>راجعتُ المعاينة: الاسم والوصف وطريقة الاستخدام والسعر ووحدة البيع صحيحة.</span>
          </label>
          <button
            type="button"
            className="button button-primary"
            disabled={!reviewed || !preview || dirty || busy || blockers.length > 0}
            onClick={() => publishing.mutate(product)}
          >
            <Send size={16} /> {publishing.isPending ? "جارٍ النشر..." : "نشر للعملاء المعتمدين"}
          </button>
          <p className="small-note">
            {dirty
              ? "احفظ المسودة أولاً."
              : blockers.length > 0
                ? `النشر يتطلب: ${blockers.join("، ")}.`
                : !preview
                  ? "افتح المعاينة وراجعها قبل النشر."
                  : "النشر يُرسل هذه النسخة بالذات. إن تغيّر المنتج في مكان آخر سيُطلب منك إعادة التحميل."}
          </p>
        </section>
      )}
    </form>
  );
}
