import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { assertManager } from "./accounts.server";
import {
  CATALOG_STATUSES,
  IMAGE_KEY_PATTERN,
  MAX_IMAGE_BYTES,
  MAX_IMAGES,
  draftFieldsSchema,
  type CatalogFailure,
} from "./store-admin";
import {
  createDraft,
  generateCatalogText,
  getCategories,
  getItem,
  getItemStock,
  getProduct,
  hideProduct,
  imagesOwned,
  listProducts,
  recordCatalogAction,
  reviewAndPublish,
  searchItems,
  signImages,
  storeImage,
  updateDraft,
} from "./store-admin.server";

type Context = { supabase: SupabaseClient<Database>; userId: string };

/** Every catalog function: re-checks the manager role in the database, then reads the server secret. */
async function manager(context: Context) {
  setResponseHeader("Cache-Control", "no-store");
  await assertManager(context.supabase, context.userId);
  return { secret: process.env["STORE_ADMIN_V1_SECRET"] };
}
const failed = (reason: CatalogFailure) => ({ ok: false as const, reason });

const itemNo = z.string().min(1).max(64);
const productId = z.string().uuid();
const revision = z.string().min(1).max(200);

export const searchCatalogItems = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ q: z.string().max(200) }).parse(data))
  .handler(async ({ data, context }) => searchItems(await manager(context), data.q));

export const getCatalogItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ itemNo }).parse(data))
  .handler(async ({ data, context }) => getItem(await manager(context), data.itemNo));

export const getCatalogItemStock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ itemNo }).parse(data))
  .handler(async ({ data, context }) => getItemStock(await manager(context), data.itemNo));

export const getCatalogCategories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => getCategories(await manager(context)));

export const listCatalogProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ status: z.enum(CATALOG_STATUSES) }).parse(data))
  .handler(async ({ data, context }) => listProducts(await manager(context), data.status));

export const getCatalogProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: productId }).parse(data))
  .handler(async ({ data, context }) => {
    const result = await getProduct(await manager(context), data.id);
    if (!result.ok) return result;
    const imageUrls = await signImages(context.supabase, result.data.imageRefs);
    return { ok: true as const, data: result.data, imageUrls };
  });

export const createCatalogDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ itemNo, fields: draftFieldsSchema }).parse(data))
  .handler(async ({ data, context }) => {
    const options = await manager(context);
    if (!(await imagesOwned(context.supabase, data.fields.imageRefs))) return failed("images");
    const result = await createDraft(options, data.itemNo, data.fields);
    if (result.ok)
      await recordCatalogAction(context.supabase, "catalog_draft_created", result.data);
    return result;
  });

export const updateCatalogDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: productId, revision, fields: draftFieldsSchema }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const options = await manager(context);
    if (!(await imagesOwned(context.supabase, data.fields.imageRefs))) return failed("images");
    const result = await updateDraft(options, data.id, data.revision, data.fields);
    if (result.ok)
      await recordCatalogAction(context.supabase, "catalog_draft_updated", result.data);
    return result;
  });

export const publishCatalogProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: productId, revision, reviewed: z.literal(true) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const options = await manager(context);
    const result = await reviewAndPublish(options, data, (refs) =>
      imagesOwned(context.supabase, refs),
    );
    if (result.ok) await recordCatalogAction(context.supabase, "catalog_published", result.data);
    return result;
  });

export const hideCatalogProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: productId, revision }).parse(data))
  .handler(async ({ data, context }) => {
    const result = await hideProduct(await manager(context), data.id, data.revision);
    if (result.ok) await recordCatalogAction(context.supabase, "catalog_hidden", result.data);
    return result;
  });

export const uploadCatalogImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => {
    if (!(data instanceof FormData)) throw new Error("ملف غير صالح.");
    const file = data.get("file");
    if (!(file instanceof File) || file.size < 16 || file.size > MAX_IMAGE_BYTES) {
      throw new Error("الصورة يجب ألا تتجاوز 5 ميغابايت.");
    }
    return { file };
  })
  .handler(async ({ data, context }) => {
    await manager(context);
    const bytes = new Uint8Array(await data.file.arrayBuffer());
    return storeImage(context.supabase, { bytes, declaredType: data.file.type });
  });

export const getCatalogImageUrls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ keys: z.array(z.string().regex(IMAGE_KEY_PATTERN)).max(MAX_IMAGES) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await manager(context);
    return signImages(context.supabase, data.keys);
  });

const generationInput = z.object({
  kind: z.enum(["description", "usage"]),
  itemNo,
  storeName: z.string().max(200),
  internalName: z.string().max(300),
  packaging: z.string().max(120),
  categoryLabel: z.string().max(80),
  verifiedFacts: z.string().max(4000),
  sources: z.string().max(1000),
});

/** Returns an editable draft only. Nothing is saved or published by this function. */
export const generateCatalogDraftText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => generationInput.parse(data))
  .handler(async ({ data, context }) => {
    await manager(context);
    return generateCatalogText(data, { apiKey: process.env["LOVABLE_API_KEY"] });
  });
