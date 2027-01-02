import { z } from "zod";
import { IMAGE_KEY_PATTERN } from "./store-admin";
import type {
  ApprovedCatalog,
  ApprovedCatalogProduct,
  FlowConnectionTestResult,
  TeryaqFlowClient,
} from "./flow";

/** Teryaq Flow Store API v1. Its products carry protected prices, so it is never used for visitors. */
const FLOW_PRODUCTS_URL = "https://flow.altiryaq-pharma.com/api/store/v1/products";
/** Name of the server-only secret holding the Store API bearer credential. */
export const FLOW_SECRET_NAME = "FLOW_STORE_API_SECRET";
const TIMEOUT_MS = 8000;
const MAX_BODY_CHARS = 2_000_000;
const MAX_PRODUCTS = 500;

/** Visitors get no Flow data: the only existing endpoint returns prices.
 * Stays disconnected until Flow offers a dedicated price-free endpoint. */
export function createTeryaqFlowClient(): TeryaqFlowClient {
  return {
    async getPublicCatalog() {
      return { status: "disconnected", products: [], reason: "not_configured" };
    },
  };
}

export type FlowFetchResult =
  | { ok: true; products: ApprovedCatalogProduct[]; productCount: number }
  | { ok: false; reason: "timeout" | "unauthorized" | "upstream" | "invalid" };

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, max);
}

function httpsUrl(value: unknown): string {
  if (typeof value !== "string" || value.length > 2000) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.toString() : "";
  } catch {
    return "";
  }
}

function price(value: unknown): number | null {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d{1,12}(\.\d{1,6})?$/.test(value.trim())
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(number) && number >= 0 && number < 1e12 ? number : null;
}

const envelope = z.object({ products: z.array(z.unknown()) });
const rawProduct = z.object({
  id: z.union([z.string(), z.number()]),
  name: z.string(),
  description: z.unknown().optional(),
  category: z.unknown().optional(),
  image_url: z.unknown().optional(),
  image_ref: z.unknown().optional(),
  publish_status: z.unknown().optional(),
  is_active: z.unknown().optional(),
  price: z.unknown().optional(),
  price_unit: z.unknown().optional(),
  featured: z.unknown().optional(),
});

/** Keeps only the allowlisted fields of one Flow product; null when it has no usable id or name. */
export function sanitizeFlowProduct(input: unknown): ApprovedCatalogProduct | null {
  const parsed = rawProduct.safeParse(input);
  if (!parsed.success) return null;
  const raw = parsed.data;
  // Store v1 already filters publication. Reject contradictory metadata if supplied.
  if (raw.publish_status !== undefined && raw.publish_status !== "published") return null;
  if (raw.is_active !== undefined && raw.is_active !== true) return null;
  const id = text(String(raw.id), 100);
  const name = text(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    description: text(raw.description, 1000),
    category: storefrontCategory(text(raw.category, 100)),
    imageUrl: httpsUrl(raw.image_url),
    price: price(raw.price),
    priceUnit: text(raw.price_unit, 20),
    featured: raw.featured === true,
    availability: "unknown",
  };
}

function storefrontCategory(category: string) {
  switch (category.toLowerCase()) {
    case "baby_supplies":
      return "baby";
    case "vitamins_supplements":
      return "vitamins";
    default:
      return category;
  }
}

// Only the approved catalog path supplies this callback. Never take object keys from a client.
async function signPublishedImages(keys: string[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage
    .from("product-images")
    .createSignedUrls(keys, 300);
  if (error || !data) return;
  return data;
}

/** One bounded, uncached, authenticated read of the Flow product list. Never throws. */
export async function fetchFlowCatalog(options: {
  secret: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  signImages?: typeof signPublishedImages;
}): Promise<FlowFetchResult> {
  const doFetch = options.fetchImpl ?? fetch;
  try {
    const response = await doFetch(FLOW_PRODUCTS_URL, {
      method: "GET",
      headers: { Authorization: `Bearer ${options.secret}`, Accept: "application/json" },
      cache: "no-store",
      // A redirect would forward the credential to another address.
      redirect: "error",
      signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
    });
    if (response.status === 401 || response.status === 403) {
      console.error("[flow] credential rejected", response.status);
      return { ok: false, reason: "unauthorized" };
    }
    if (!response.ok) {
      console.error("[flow] upstream status", response.status);
      return { ok: false, reason: "upstream" };
    }
    if (Number(response.headers.get("content-length") ?? 0) > MAX_BODY_CHARS) {
      console.error("[flow] response too large");
      return { ok: false, reason: "invalid" };
    }
    const body = await response.text();
    if (body.length > MAX_BODY_CHARS) {
      console.error("[flow] response too large");
      return { ok: false, reason: "invalid" };
    }
    let json: unknown;
    try {
      json = JSON.parse(body);
    } catch {
      console.error("[flow] response is not JSON");
      return { ok: false, reason: "invalid" };
    }
    const parsed = envelope.safeParse(json);
    if (!parsed.success) {
      console.error("[flow] unexpected response shape");
      return { ok: false, reason: "invalid" };
    }
    const products: ApprovedCatalogProduct[] = [];
    const seen = new Set<string>();
    const images = new Map<string, ApprovedCatalogProduct[]>();
    for (const item of parsed.data.products.slice(0, MAX_PRODUCTS)) {
      const product = sanitizeFlowProduct(item);
      if (!product || seen.has(product.id)) continue;
      seen.add(product.id);
      products.push(product);
      const ref = rawProduct.parse(item).image_ref;
      if (options.signImages && typeof ref === "string" && IMAGE_KEY_PATTERN.test(ref)) {
        const group = images.get(ref) ?? [];
        group.push(product);
        images.set(ref, group);
      }
    }
    if (options.signImages && images.size) {
      try {
        const signed = await options.signImages([...images.keys()]);
        for (const row of signed ?? []) {
          if (row.error || !row.path) continue;
          const url = httpsUrl(row.signedUrl);
          if (url) for (const product of images.get(row.path) ?? []) product.imageUrl = url;
        }
      } catch {
        // An unavailable image must not prevent loading an approved catalog.
      }
    }
    return { ok: true, products, productCount: parsed.data.products.length };
  } catch (error) {
    // Log the error kind only: never the request, its headers or the upstream body.
    const name = error instanceof Error ? error.name : "unknown";
    const timedOut = name === "TimeoutError" || name === "AbortError";
    console.error("[flow] request failed", name);
    return { ok: false, reason: timedOut ? "timeout" : "upstream" };
  }
}

/** The price-bearing catalog, for an approved customer only.
 * The approval status is read from the database on every call; anything else fails closed
 * before Flow is contacted. */
export async function loadApprovedCatalog(options: {
  getStatus: () => Promise<string | null>;
  secret: string | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<ApprovedCatalog> {
  let status: string | null;
  try {
    status = await options.getStatus();
  } catch {
    status = null;
  }
  if (status !== "approved") {
    const reason = status === "pending" || status === "rejected" ? status : "unverified";
    return { status: "locked", reason, products: [] };
  }
  const secret = options.secret?.trim() ?? "";
  if (!secret || /\s/.test(secret)) {
    return { status: "unavailable", reason: "not_configured", products: [] };
  }
  const result = await fetchFlowCatalog({
    secret,
    signImages: signPublishedImages,
    ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
  });
  if (!result.ok) return { status: "unavailable", reason: "unavailable", products: [] };
  return { status: "connected", products: result.products };
}

/** Manager-only connectivity diagnostic. Returns a status and count, never product records. */
export async function diagnoseFlowConnection(options: {
  secret: string | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<FlowConnectionTestResult> {
  const secret = options.secret?.trim() ?? "";
  if (!secret || /\s/.test(secret)) return { status: "not_configured" };
  const result = await fetchFlowCatalog({
    secret,
    ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
  });
  if (!result.ok) {
    return { status: result.reason === "unauthorized" ? "rejected" : "unavailable" };
  }
  return { status: "connected", productCount: result.productCount };
}
