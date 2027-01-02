import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import {
  IMAGE_KEY_PATTERN,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_SIDE,
  publishBlockers,
  type AccountingItem,
  type CatalogCategories,
  type CatalogFailure,
  type CatalogProduct,
  type CatalogResult,
  type CatalogStatus,
  type DraftFields,
  type GenerationKind,
  type GenerationResult,
  type StockAvailability,
} from "./store-admin";

/** Flow Store Admin API v1: server-to-server only, behind a manager check made by the caller. */
const ADMIN_ORIGIN = "https://flow.altiryaq-pharma.com";
const ADMIN_PREFIX = "/api/store/admin/v1";
/** Name of the server-only secret. Separate from the customer Store API credential. */
export const ADMIN_SECRET_NAME = "STORE_ADMIN_V1_SECRET";
const SECRET_PATTERN = /^[0-9a-f]{64}$/;
const TIMEOUT_MS = 10_000;
const MAX_RESPONSE_CHARS = 1_000_000;
const MAX_REQUEST_BYTES = 64 * 1024;
const MAX_ROWS = 200;
export const IMAGE_BUCKET = "product-images";

const ITEM_NO = /^[\p{L}\p{N}._-]{1,64}$/u;
const PRODUCT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REVISION = /^[\x21-\x7e]{1,200}$/;

export type AdminOptions = {
  secret: string | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};
type Failure = { ok: false; reason: CatalogFailure };
const fail = (reason: CatalogFailure): Failure => ({ ok: false, reason });

function statusReason(status: number): CatalogFailure {
  if (status === 401 || status === 403) return "rejected";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 428) return "precondition";
  if (status === 400 || status === 413 || status === 415 || status === 422) return "invalid";
  return "unavailable";
}

/** One bounded, uncached request to the fixed admin host. Never throws, never logs headers or bodies. */
async function call(
  options: AdminOptions,
  method: "GET" | "POST" | "PATCH",
  path: string,
  extra: { body?: Record<string, unknown>; revision?: string; reviewConfirmed?: true } = {},
): Promise<{ ok: true; json: unknown } | Failure> {
  const secret = options.secret ?? "";
  if (!SECRET_PATTERN.test(secret)) return fail("not_configured");
  const url = new URL(ADMIN_PREFIX + path, ADMIN_ORIGIN);
  if (url.origin !== ADMIN_ORIGIN || !url.pathname.startsWith(`${ADMIN_PREFIX}/`)) {
    return fail("invalid");
  }
  // Only the service credential is sent: no browser identity, cookies or role claims.
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret}`,
    Accept: "application/json",
  };
  let body: string | undefined;
  if (extra.body) {
    body = JSON.stringify(extra.body);
    if (new TextEncoder().encode(body).length > MAX_REQUEST_BYTES) return fail("invalid");
    headers["Content-Type"] = "application/json";
  }
  if (extra.revision !== undefined) {
    if (!REVISION.test(extra.revision)) return fail("precondition");
    headers["If-Match"] = extra.revision;
  }
  if (extra.reviewConfirmed === true) headers["X-Review-Confirmed"] = "true";
  try {
    const response = await (options.fetchImpl ?? fetch)(url.toString(), {
      method,
      headers,
      ...(body === undefined ? {} : { body }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error("[store-admin] upstream status", method, response.status);
      return fail(statusReason(response.status));
    }
    const text = await response.text();
    if (text.length > MAX_RESPONSE_CHARS) return fail("unavailable");
    try {
      return { ok: true, json: JSON.parse(text) as unknown };
    } catch {
      console.error("[store-admin] response is not JSON");
      return fail("unavailable");
    }
  } catch (error) {
    console.error("[store-admin] request failed", error instanceof Error ? error.name : "unknown");
    return fail("unavailable");
  }
}

const text = (value: unknown, max: number): string =>
  typeof value === "string" || typeof value === "number"
    ? String(value)
        .replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, " ")
        .trim()
        .slice(0, max)
    : "";
const optionalText = (value: unknown, max: number) => text(value, max) || null;
function amount(value: unknown): number | null {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d{1,12}(\.\d{1,6})?$/.test(value.trim())
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(number) && number >= 0 && number < 1e12 ? number : null;
}

function availability(value: unknown): StockAvailability {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const raw = value as Record<string, unknown>;
    const quantity = raw["quantity"];
    if (raw["status"] === "recorded" && typeof quantity === "number" && Number.isFinite(quantity)) {
      return {
        status: "recorded",
        quantity,
        formattedQuantity: text(raw["formatted_quantity"], 80),
      };
    }
  }
  return { status: "unknown" };
}

function parseItem(value: unknown): AccountingItem | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const itemNo = text(raw["item_no"], 64);
  if (!ITEM_NO.test(itemNo)) return null;
  return {
    itemNo,
    internalName: text(raw["internal_item_name"], 300),
    barcode: optionalText(raw["barcode"], 64),
    unitName: optionalText(raw["unit_name"], 60),
    packSize: optionalText(raw["pack_size"], 40),
    referencePrice: amount(raw["reference_price"]),
    availability: availability(raw["availability"]),
  };
}

function parseProduct(value: unknown): CatalogProduct | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const id = text(raw["id"], 40).toLowerCase();
  const revision = text(raw["revision"], 200);
  const itemNo = text(raw["item_no"], 64);
  if (!PRODUCT_ID.test(id) || !REVISION.test(revision) || !itemNo) return null;
  const refs = Array.isArray(raw["image_refs"]) ? raw["image_refs"] : [];
  const order = raw["display_order"];
  return {
    id,
    itemNo,
    internalName: text(raw["internal_item_name"], 300),
    storeName: text(raw["store_name"], 200),
    storeDescription: text(raw["store_description"], 2000),
    usageInstructions: text(raw["usage_instructions"], 2000),
    categoryId: optionalText(raw["category_id"], 40),
    imageRefs: refs.filter(
      (ref): ref is string => typeof ref === "string" && IMAGE_KEY_PATTERN.test(ref),
    ),
    approvedPrice: amount(raw["approved_store_price"]),
    priceUnitLabel: text(raw["price_unit_label"], 40),
    featured: raw["featured"] === true,
    displayOrder: typeof order === "number" && Number.isInteger(order) ? order : null,
    publishStatus: text(raw["publish_status"], 30),
    revision,
  };
}

const field = (json: unknown, key: string): unknown =>
  json && typeof json === "object" && !Array.isArray(json)
    ? (json as Record<string, unknown>)[key]
    : undefined;

export function cleanItemQuery(value: string): string {
  return value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, 80);
}

/** Search by name, listed barcode or item number. */
export async function searchItems(
  options: AdminOptions,
  query: string,
): Promise<CatalogResult<AccountingItem[]>> {
  const q = cleanItemQuery(query);
  if (q.length < 2) return fail("invalid");
  const result = await call(options, "GET", `/items?q=${encodeURIComponent(q)}`);
  if (!result.ok) return result;
  const items = field(result.json, "items");
  if (!Array.isArray(items)) return fail("unavailable");
  const data: AccountingItem[] = [];
  for (const raw of items.slice(0, MAX_ROWS)) {
    const item = parseItem(raw);
    if (item) data.push(item);
  }
  return { ok: true, data };
}

async function readItem(
  options: AdminOptions,
  itemNo: string,
  stockOnly: boolean,
): Promise<CatalogResult<AccountingItem>> {
  if (!ITEM_NO.test(itemNo)) return fail("invalid");
  const path = `/items/${encodeURIComponent(itemNo)}${stockOnly ? "/stock" : ""}`;
  const result = await call(options, "GET", path);
  if (!result.ok) return result;
  const item = parseItem(stockOnly ? result.json : field(result.json, "item"));
  // Exact lookup only: a different item number is never accepted as a match.
  if (!item || item.itemNo !== itemNo) return fail("unavailable");
  return { ok: true, data: item };
}
export const getItem = (options: AdminOptions, itemNo: string) => readItem(options, itemNo, false);
export const getItemStock = (options: AdminOptions, itemNo: string) =>
  readItem(options, itemNo, true);

export async function getCategories(
  options: AdminOptions,
): Promise<CatalogResult<CatalogCategories>> {
  const result = await call(options, "GET", "/categories");
  if (!result.ok) return result;
  const raw = field(result.json, "categories");
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("unavailable");
  const data: CatalogCategories = {};
  for (const [id, label] of Object.entries(raw).slice(0, 50)) {
    const name = text(label, 80);
    if (/^[a-z][a-z0-9_]{0,39}$/.test(id) && name) data[id] = name;
  }
  return { ok: true, data };
}

export async function listProducts(
  options: AdminOptions,
  status: CatalogStatus,
): Promise<CatalogResult<CatalogProduct[]>> {
  const result = await call(options, "GET", `/products?status=${status}`);
  if (!result.ok) return result;
  const products = field(result.json, "products");
  if (!Array.isArray(products)) return fail("unavailable");
  const data: CatalogProduct[] = [];
  for (const raw of products.slice(0, MAX_ROWS)) {
    const product = parseProduct(raw);
    if (product) data.push(product);
  }
  return { ok: true, data };
}

function productResult(json: unknown, expectedId?: string): CatalogResult<CatalogProduct> {
  const product = parseProduct(field(json, "product"));
  if (!product || (expectedId && product.id !== expectedId.toLowerCase())) {
    return fail("unavailable");
  }
  return { ok: true, data: product };
}

export async function getProduct(
  options: AdminOptions,
  id: string,
): Promise<CatalogResult<CatalogProduct>> {
  if (!PRODUCT_ID.test(id)) return fail("invalid");
  const result = await call(options, "GET", `/products/${id}`);
  return result.ok ? productResult(result.json, id) : result;
}

/** Only the editable fields. Never a role, status, internal name, reference price or URL. */
function payload(fields: DraftFields, mode: "create" | "update"): Record<string, unknown> {
  const body: Record<string, unknown> = { store_name: fields.storeName, featured: fields.featured };
  const put = (key: string, value: string | number | string[] | null, empty: boolean) => {
    if (!empty) body[key] = value;
    else if (mode === "update") body[key] = value;
  };
  put("store_description", fields.storeDescription, !fields.storeDescription);
  put("usage_instructions", fields.usageInstructions, !fields.usageInstructions);
  const unit = fields.priceUnitLabel.trim() || null;
  put("price_unit_label", unit, unit === null);
  put("image_refs", fields.imageRefs, fields.imageRefs.length === 0);
  const category = fields.categoryId?.trim() || null;
  put("category_id", category, category === null);
  put("approved_store_price", fields.approvedPrice, fields.approvedPrice === null);
  if (fields.displayOrder !== null) body["display_order"] = fields.displayOrder;
  return body;
}

/** Creates an inactive draft. Flow resolves the internal name from the exact item number. */
export async function createDraft(
  options: AdminOptions,
  itemNo: string,
  fields: DraftFields,
): Promise<CatalogResult<CatalogProduct>> {
  const number = Number(itemNo);
  if (!/^\d+$/.test(itemNo) || !Number.isSafeInteger(number) || number <= 0 || number > 2147483647)
    return fail("invalid");
  const result = await call(options, "POST", "/products", {
    body: { item_no: number, ...payload(fields, "create") },
  });
  if (!result.ok) return result;
  const created = productResult(result.json);
  if (created.ok && created.data.itemNo !== String(number)) return fail("unavailable");
  return created;
}

/** Edits a product at the exact revision the manager loaded. Any edit returns it to draft. */
export async function updateDraft(
  options: AdminOptions,
  id: string,
  revision: string,
  fields: DraftFields,
): Promise<CatalogResult<CatalogProduct>> {
  if (!PRODUCT_ID.test(id)) return fail("invalid");
  const result = await call(options, "PATCH", `/products/${id}`, {
    body: payload(fields, "update"),
    revision,
  });
  return result.ok ? productResult(result.json, id) : result;
}

/** Publishes the exact reviewed revision. The review header is sent only when reviewed is true. */
export async function publishProduct(
  options: AdminOptions,
  input: { id: string; revision: string; reviewed: boolean },
): Promise<CatalogResult<CatalogProduct>> {
  if (input.reviewed !== true) return fail("review_required");
  if (!PRODUCT_ID.test(input.id)) return fail("invalid");
  const result = await call(options, "POST", `/products/${input.id}/publish`, {
    revision: input.revision,
    reviewConfirmed: true,
  });
  return result.ok ? productResult(result.json, input.id) : result;
}

export async function hideProduct(
  options: AdminOptions,
  id: string,
  revision: string,
): Promise<CatalogResult<CatalogProduct>> {
  if (!PRODUCT_ID.test(id)) return fail("invalid");
  const result = await call(options, "POST", `/products/${id}/hide`, { revision });
  return result.ok ? productResult(result.json, id) : result;
}

/** Re-reads the product, then publishes only if it is unchanged, complete and its images are ours. */
export async function reviewAndPublish(
  options: AdminOptions,
  input: { id: string; revision: string; reviewed: boolean },
  imagesOwned: (refs: string[]) => Promise<boolean>,
): Promise<CatalogResult<CatalogProduct>> {
  if (input.reviewed !== true) return fail("review_required");
  const [current, categories] = await Promise.all([
    getProduct(options, input.id),
    getCategories(options),
  ]);
  if (!current.ok) return current;
  if (!categories.ok) return categories;
  if (current.data.revision !== input.revision) return fail("conflict");
  if (publishBlockers(current.data, categories.data).length > 0) return fail("not_ready");
  if (!(await imagesOwned(current.data.imageRefs))) return fail("images");
  return publishProduct(options, input);
}

// ---- Images: private Lovable Cloud storage, manager-only by storage policy ----

type Client = SupabaseClient<Database>;
export type ImageType = "jpg" | "png" | "webp";
const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));
const u32 = (b: Uint8Array, o: number) =>
  ((b[o] ?? 0) * 0x1000000 + ((b[o + 1] ?? 0) << 16) + ((b[o + 2] ?? 0) << 8) + (b[o + 3] ?? 0)) >>>
  0;
const u32le = (b: Uint8Array, o: number) =>
  ((b[o + 3] ?? 0) * 0x1000000 + ((b[o + 2] ?? 0) << 16) + ((b[o + 1] ?? 0) << 8) + (b[o] ?? 0)) >>>
  0;

/** Checks the real file signature, the pixel size and that no metadata block is present.
 * Returns null for anything that is not a clean JPEG, PNG or WebP. */
export function inspectImage(
  bytes: Uint8Array,
): { type: ImageType; width: number; height: number } | null {
  if (bytes.length < 16 || bytes.length > MAX_IMAGE_BYTES) return null;
  let found: { type: ImageType; width: number; height: number } | null = null;
  if (u32(bytes, 0) === 0x89504e47 && u32(bytes, 4) === 0x0d0a1a0a) {
    for (let at = 8; at + 12 <= bytes.length;) {
      const length = u32(bytes, at);
      const kind = ascii(bytes, at + 4, 4);
      if (["eXIf", "tEXt", "iTXt", "zTXt"].includes(kind)) return null;
      if (kind === "IHDR") {
        found = { type: "png", width: u32(bytes, at + 8), height: u32(bytes, at + 12) };
      }
      if (kind === "IDAT") break;
      at += 12 + length;
    }
  } else if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    for (let at = 2; at + 9 < bytes.length;) {
      if (bytes[at] !== 0xff) return null;
      const marker = bytes[at + 1] ?? 0;
      if (marker === 0xda) break;
      const length = ((bytes[at + 2] ?? 0) << 8) + (bytes[at + 3] ?? 0);
      if (length < 2) return null;
      // APP1 carries EXIF/XMP, APP13 carries IPTC: files must arrive already stripped.
      if (marker === 0xe1 || marker === 0xed) return null;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        found = {
          type: "jpg",
          height: ((bytes[at + 5] ?? 0) << 8) + (bytes[at + 6] ?? 0),
          width: ((bytes[at + 7] ?? 0) << 8) + (bytes[at + 8] ?? 0),
        };
      }
      at += 2 + length;
    }
  } else if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    for (let at = 12; at + 8 <= bytes.length;) {
      const kind = ascii(bytes, at, 4);
      const length = u32le(bytes, at + 4);
      const data = at + 8;
      if (kind === "EXIF" || kind === "XMP ") return null;
      if (kind === "ANIM" || kind === "ANMF") return null;
      if (kind === "VP8X" && !found) {
        found = {
          type: "webp",
          width: 1 + (u32le(bytes, data + 4) & 0xffffff),
          height: 1 + (u32le(bytes, data + 7) & 0xffffff),
        };
      } else if (kind === "VP8 " && !found) {
        found = {
          type: "webp",
          width: ((bytes[data + 6] ?? 0) | ((bytes[data + 7] ?? 0) << 8)) & 0x3fff,
          height: ((bytes[data + 8] ?? 0) | ((bytes[data + 9] ?? 0) << 8)) & 0x3fff,
        };
      } else if (kind === "VP8L" && !found) {
        const bits = u32le(bytes, data + 1);
        found = { type: "webp", width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff) };
      }
      at = data + length + (length % 2);
    }
  }
  if (!found || found.width < 1 || found.height < 1) return null;
  if (found.width > MAX_IMAGE_SIDE || found.height > MAX_IMAGE_SIDE) return null;
  return found;
}

const mimeOf: Record<ImageType, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** An immutable random key in the shape the Flow contract requires. */
export function newImageKey(type: ImageType): string {
  const random = crypto.getRandomValues(new Uint8Array(16));
  return `products/${[...random].map((b) => b.toString(16).padStart(2, "0")).join("")}.${type}`;
}

/** Stores one validated image as the signed-in manager. Storage policies refuse everyone else. */
export async function storeImage(
  supabase: Client,
  file: { bytes: Uint8Array; declaredType: string },
): Promise<{ ok: true; key: string; url: string } | { ok: false; reason: "invalid" | "failed" }> {
  const info = inspectImage(file.bytes);
  if (!info || mimeOf[info.type] !== file.declaredType) return { ok: false, reason: "invalid" };
  const key = newImageKey(info.type);
  const saved = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(key, file.bytes, { contentType: mimeOf[info.type], upsert: false });
  if (saved.error) {
    console.error("[store-admin] image upload failed", saved.error.message);
    return { ok: false, reason: "failed" };
  }
  const signed = await supabase.storage.from(IMAGE_BUCKET).createSignedUrl(key, 3600);
  if (signed.error) return { ok: false, reason: "failed" };
  return { ok: true, key, url: signed.data.signedUrl };
}

/** Short-lived manager preview links for keys that exist in the store's own bucket. */
export async function signImages(
  supabase: Client,
  refs: string[],
): Promise<Record<string, string>> {
  const keys = refs.filter((ref) => IMAGE_KEY_PATTERN.test(ref)).slice(0, 8);
  if (keys.length === 0) return {};
  const { data, error } = await supabase.storage.from(IMAGE_BUCKET).createSignedUrls(keys, 3600);
  if (error) {
    console.error("[store-admin] image lookup failed", error.message);
    return {};
  }
  const urls: Record<string, string> = {};
  for (const row of data)
    if (row.path && row.signedUrl && !row.error) urls[row.path] = row.signedUrl;
  return urls;
}

/** True only when every reference is an object in the store's own bucket. */
export async function imagesOwned(supabase: Client, refs: string[]): Promise<boolean> {
  if (refs.length === 0) return true;
  const urls = await signImages(supabase, refs);
  return refs.every((ref) => ref in urls);
}

/** Records which manager changed which product revision. A failed log never hides the result. */
export async function recordCatalogAction(
  supabase: Client,
  action:
    "catalog_draft_created" | "catalog_draft_updated" | "catalog_published" | "catalog_hidden",
  product: CatalogProduct,
): Promise<void> {
  const { error } = await supabase.rpc("log_catalog_action", {
    _action: action,
    _details: {
      product_id: product.id,
      item_no: product.itemNo,
      store_name: product.storeName.slice(0, 120),
      revision: product.revision,
    },
  });
  if (error) console.error("[store-admin] audit failed", error.code);
}

// ---- Text generation on the Lovable server, from supplied facts only ----

export type GenerationInput = {
  kind: GenerationKind;
  itemNo: string;
  storeName: string;
  internalName: string;
  packaging: string;
  categoryLabel: string;
  verifiedFacts: string;
  sources: string;
};
const INSUFFICIENT = "INSUFFICIENT_EVIDENCE";

const rules = `أنت تساعد مدير صيدلية في كتابة نص لصفحة منتج في متجر إلكتروني.
القواعد ملزمة:
- استخدم فقط الحقائق الموثقة والمصادر المرفقة في الرسالة. لا تستخدم أي معرفة أخرى عن المنتج أو مكوناته.
- لا تخترع دواعي استعمال أو جرعات أو مدداً أو موانع استعمال أو تحذيرات أو نصائح علاجية أو ادعاءات صحية.
- لا تذكر أسعاراً أو كميات مخزون أو أرقام أصناف.
- إذا كانت الحقائق غير كافية لكتابة النص المطلوب فأجب بالكلمة ${INSUFFICIENT} فقط.
- اكتب بالعربية الفصحى المبسطة، نصاً عادياً بلا تنسيق ولا عناوين، ولا يتجاوز 90 كلمة.`;

export function buildGenerationPrompt(input: GenerationInput): string {
  const task =
    input.kind === "usage"
      ? "اكتب «طريقة الاستخدام» كما وردت في الحقائق الموثقة فقط، دون إضافة أي تعليمات غير مذكورة فيها."
      : "اكتب وصفاً تعريفياً قصيراً ومحايداً للمنتج اعتماداً على الحقائق الموثقة فقط.";
  return [
    task,
    `اسم العرض: ${input.storeName}`,
    `الاسم في نظام المحاسبة: ${input.internalName}`,
    input.packaging ? `العبوة: ${input.packaging}` : "",
    input.categoryLabel ? `القسم: ${input.categoryLabel}` : "",
    `الحقائق الموثقة التي أدخلها المدير:\n${input.verifiedFacts || "(لا يوجد)"}`,
    `المصادر:\n${input.sources || "(لا يوجد)"}`,
  ]
    .filter(Boolean)
    .join("\n");
}

async function runModel(instructions: string, prompt: string): Promise<string> {
  const { streamResponse } = await import("@lovable.dev/ai-gateway");
  const stream = await streamResponse({ model: "openai/gpt-6-astra", instructions, input: prompt });
  let output = "";
  let completed = false;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") output += event.delta;
    if (event.type === "response.completed") completed = true;
  }
  if (!completed) throw new Error("incomplete");
  return output;
}

/** A draft for the manager to edit and review. Refuses instead of guessing. */
export async function generateCatalogText(
  input: GenerationInput,
  options: {
    apiKey: string | undefined;
    run?: (instructions: string, prompt: string) => Promise<string>;
  },
): Promise<GenerationResult> {
  const facts = input.verifiedFacts.trim();
  // Usage instructions are never written from a product name alone.
  if (input.kind === "usage" && (facts.length < 20 || input.sources.trim().length < 3)) {
    return { ok: false, reason: "insufficient" };
  }
  if (!input.storeName.trim() && !input.internalName.trim()) {
    return { ok: false, reason: "insufficient" };
  }
  if (!options.apiKey && !options.run) return { ok: false, reason: "not_configured" };
  try {
    const output = (await (options.run ?? runModel)(rules, buildGenerationPrompt(input)))
      .replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, " ")
      .trim()
      .slice(0, 2000);
    if (!output || output.includes(INSUFFICIENT)) return { ok: false, reason: "insufficient" };
    return { ok: true, text: output, reviewRequired: true };
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error("[store-admin] generation failed", name);
    return { ok: false, reason: name === "PaymentRequiredError" ? "credits" : "unavailable" };
  }
}
