import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { checkDraft, formFromProduct, publishBlockers, type DraftFields } from "@/lib/store-admin";
import {
  createDraft,
  generateCatalogText,
  getItem,
  hideProduct,
  inspectImage,
  listProducts,
  newImageKey,
  publishProduct,
  reviewAndPublish,
  searchItems,
  updateDraft,
} from "@/lib/store-admin.server";

const SECRET = "ab".repeat(32);
const ID = "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e";
const flowProduct = {
  id: ID,
  item_no: "1042",
  internal_item_name: "CREAM 50ML",
  store_name: "كريم مرطب",
  store_description: "",
  usage_instructions: "",
  category_id: "cosmetics",
  image_refs: [],
  approved_store_price: 12.5,
  price_unit_label: "علبة",
  featured: false,
  display_order: null,
  publish_status: "draft",
  active: false,
  revision: "rev-7",
  availability: { status: "unknown" },
  reference_price: 9,
};
const fields: DraftFields = {
  storeName: "كريم مرطب",
  storeDescription: "",
  usageInstructions: "",
  categoryId: "cosmetics",
  imageRefs: [],
  approvedPrice: 12.5,
  priceUnitLabel: "علبة",
  featured: false,
  displayOrder: null,
};
type Call = { url: string; init: RequestInit };
function server(body: unknown, status = 200) {
  const calls: Call[] = [];
  const fetchImpl = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { calls, options: { secret: SECRET, fetchImpl } };
}
const headersOf = (call: Call | undefined) => (call?.init.headers ?? {}) as Record<string, string>;

describe("Admin API fails closed without a valid server secret", () => {
  it.each([[undefined], [""], ["short"], ["AB".repeat(32)], [`${SECRET} `]])(
    "secret %j never contacts Flow",
    async (secret) => {
      const fetchImpl = vi.fn() as unknown as typeof fetch;
      const options = { secret, fetchImpl };
      expect(await listProducts(options, "draft")).toEqual({ ok: false, reason: "not_configured" });
      expect(await createDraft(options, "1042", fields)).toEqual({
        ok: false,
        reason: "not_configured",
      });
      expect(fetchImpl).not.toHaveBeenCalled();
    },
  );
});

describe("Admin API requests", () => {
  it("go only to the fixed HTTPS host with the service credential and no browser identity", async () => {
    const { calls, options } = server({ items: [] });
    await searchItems(options, "كريم");
    const call = calls[0];
    expect(call?.url).toBe(
      `https://flow.altiryaq-pharma.com/api/store/admin/v1/items?q=${encodeURIComponent("كريم")}`,
    );
    expect(Object.keys(headersOf(call)).sort()).toEqual(["Accept", "Authorization"]);
    expect(headersOf(call)["Authorization"]).toBe(`Bearer ${SECRET}`);
    expect(call?.init.redirect).toBe("error");
    expect(call?.init.cache).toBe("no-store");
  });

  it("creates a draft with the item number and editable fields only", async () => {
    const { calls, options } = server({ product: flowProduct }, 201);
    const result = await createDraft(options, "1042", fields);
    expect(result.ok).toBe(true);
    const body = JSON.parse(String(calls[0]?.init.body)) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual([
      "approved_store_price",
      "category_id",
      "featured",
      "item_no",
      "price_unit_label",
      "store_name",
    ]);
    expect(headersOf(calls[0])["If-Match"]).toBeUndefined();
    expect(headersOf(calls[0])["X-Review-Confirmed"]).toBeUndefined();
  });

  const minimal = { ...fields, categoryId: null, approvedPrice: null, priceUnitLabel: "" };

  it("creates an item 500 draft with only a display name and rejects invalid item numbers locally", async () => {
    const { calls, options } = server({ product: {
      ...flowProduct, item_no: 500, category_id: null, approved_store_price: null, price_unit_label: null,
    } }, 201);
    for (const invalid of ["", "0", "-1", "1.5", "1e3", "abc", "2147483648", "9007199254740992"]) {
      expect(await createDraft(options, invalid, minimal)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(calls).toHaveLength(0);
    expect(await createDraft(options, "500", minimal)).toMatchObject({ ok: true, data: { itemNo: "500" } });
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
      item_no: 500, store_name: minimal.storeName, featured: false,
    });
  });

  it("clears optional draft fields with Flow-compatible values and omits an unset display order", async () => {
    const { calls, options } = server({ product: flowProduct });
    const result = await updateDraft(options, ID, "rev-7", { ...minimal, priceUnitLabel: "  " });
    expect(result.ok).toBe(true);
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
      store_name: minimal.storeName, featured: false, store_description: "", usage_instructions: "",
      category_id: null, approved_store_price: null, price_unit_label: null, image_refs: [],
    });
  });

  it("never returns the reference price or other private fields on a product", async () => {
    const { options } = server({ product: flowProduct });
    const result = await updateDraft(options, ID, "rev-7", fields);
    expect(JSON.stringify(result)).not.toMatch(/reference|9\b.*reference|active/);
  });

  it("sends the exact unquoted revision on edit and hide, without the review header", async () => {
    const { calls, options } = server({ product: flowProduct });
    await updateDraft(options, ID, "rev-7", fields);
    await hideProduct(options, ID, "rev-7");
    expect(calls[0]?.init.method).toBe("PATCH");
    expect(headersOf(calls[0])["If-Match"]).toBe("rev-7");
    expect(headersOf(calls[0])["X-Review-Confirmed"]).toBeUndefined();
    expect(calls[1]?.url.endsWith(`/products/${ID}/hide`)).toBe(true);
    expect(headersOf(calls[1])["If-Match"]).toBe("rev-7");
    expect(headersOf(calls[1])["X-Review-Confirmed"]).toBeUndefined();
  });

  it("refuses to publish without an explicit review and contacts nothing", async () => {
    const { calls, options } = server({ product: flowProduct });
    expect(await publishProduct(options, { id: ID, revision: "rev-7", reviewed: false })).toEqual({
      ok: false,
      reason: "review_required",
    });
    expect(
      await reviewAndPublish(
        options,
        { id: ID, revision: "rev-7", reviewed: false },
        async () => true,
      ),
    ).toEqual({ ok: false, reason: "review_required" });
    expect(calls).toHaveLength(0);
  });

  it("publishes the reviewed revision with If-Match and the review header", async () => {
    const { calls, options } = server({ product: flowProduct });
    await publishProduct(options, { id: ID, revision: "rev-7", reviewed: true });
    expect(calls[0]?.init.method).toBe("POST");
    expect(calls[0]?.init.body).toBeUndefined();
    expect(headersOf(calls[0])["If-Match"]).toBe("rev-7");
    expect(headersOf(calls[0])["X-Review-Confirmed"]).toBe("true");
  });

  it("does not publish a revision that changed, is incomplete or has foreign images", async () => {
    const respond = (product: unknown) => {
      const calls: Call[] = [];
      const fetchImpl = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(url), init: init ?? {} });
        const body = String(url).endsWith("/categories")
          ? { categories: { cosmetics: "الكوزمتك" } }
          : { product };
        return new Response(JSON.stringify(body));
      }) as unknown as typeof fetch;
      return { calls, options: { secret: SECRET, fetchImpl } };
    };
    const input = { id: ID, revision: "rev-7", reviewed: true };
    const changed = respond({ ...flowProduct, revision: "rev-8" });
    expect(await reviewAndPublish(changed.options, input, async () => true)).toEqual({
      ok: false,
      reason: "conflict",
    });
    const unpriced = respond({ ...flowProduct, approved_store_price: null });
    expect(await reviewAndPublish(unpriced.options, input, async () => true)).toEqual({
      ok: false,
      reason: "not_ready",
    });
    const foreign = respond(flowProduct);
    expect(await reviewAndPublish(foreign.options, input, async () => false)).toEqual({
      ok: false,
      reason: "images",
    });
    for (const attempt of [changed, unpriced, foreign]) {
      expect(attempt.calls.some((call) => call.url.endsWith("/publish"))).toBe(false);
    }
  });

  it.each([
    [401, "rejected"],
    [404, "not_found"],
    [409, "conflict"],
    [428, "precondition"],
    [400, "invalid"],
    [503, "unavailable"],
  ])("maps HTTP %i to %s", async (status, reason) => {
    const { options } = server({ error: "x", secret_echo: SECRET }, status);
    const result = await updateDraft(options, ID, "rev-7", fields);
    expect(result).toEqual({ ok: false, reason });
  });

  it("reports a timeout as unavailable without leaking the credential", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchImpl = vi.fn(async () => {
      throw new DOMException("timed out", "TimeoutError");
    }) as unknown as typeof fetch;
    expect(await listProducts({ secret: SECRET, fetchImpl }, "draft")).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(JSON.stringify(error.mock.calls)).not.toContain(SECRET);
    error.mockRestore();
  });

  it("accepts only the exact requested item number", async () => {
    const item = {
      item_no: "1043",
      internal_item_name: "OTHER",
      availability: { status: "unknown" },
    };
    const { options } = server({ item });
    expect(await getItem(options, "1042")).toEqual({ ok: false, reason: "unavailable" });
    const exact = server({
      item: {
        item_no: "1042",
        internal_item_name: "CREAM",
        barcode: null,
        unit_name: "علبة",
        pack_size: 12,
        reference_price: 9,
        availability: {
          status: "recorded",
          quantity: 30,
          formatted_quantity: "2 علبة + 6 وحدة",
          basis: "after_reservations_including_expired",
        },
      },
    });
    expect(await getItem(exact.options, "1042")).toEqual({
      ok: true,
      data: {
        itemNo: "1042",
        internalName: "CREAM",
        barcode: null,
        unitName: "علبة",
        packSize: "12",
        referencePrice: 9,
        availability: { status: "recorded", quantity: 30, formattedQuantity: "2 علبة + 6 وحدة" },
      },
    });
  });
});

describe("Draft form rules", () => {
  it("requires a store name and a valid manual price", () => {
    const form = { ...formFromProduct(null), storeName: " ", price: "abc" };
    const checked = checkDraft(form);
    expect(checked.ok).toBe(false);
    if (!checked.ok) expect(Object.keys(checked.errors).sort()).toEqual(["price", "storeName"]);
  });
  it("accepts Arabic digits and never copies a reference price", () => {
    const checked = checkDraft({ ...formFromProduct(null, "CREAM"), price: "١٢٫٥" });
    expect(checked.ok && checked.data.approvedPrice).toBe(12.5);
    expect(formFromProduct(null, "CREAM").price).toBe("");
  });
  it("blocks publication without an approved category, price and unit", () => {
    const categories = { cosmetics: "الكوزمتك" };
    expect(
      publishBlockers(
        { categoryId: "other", approvedPrice: null, priceUnitLabel: " " },
        categories,
      ),
    ).toHaveLength(3);
    expect(
      publishBlockers(
        { categoryId: "cosmetics", approvedPrice: 5, priceUnitLabel: "علبة" },
        categories,
      ),
    ).toEqual([]);
  });
});

describe("Product images", () => {
  const png = (width: number, extra: number[] = []) =>
    new Uint8Array([
      0x89,
      0x50,
      0x4e,
      0x47,
      0x0d,
      0x0a,
      0x1a,
      0x0a,
      0,
      0,
      0,
      13,
      0x49,
      0x48,
      0x44,
      0x52,
      (width >> 24) & 255,
      (width >> 16) & 255,
      (width >> 8) & 255,
      width & 255,
      0,
      0,
      0,
      10,
      8,
      2,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      ...extra,
      0,
      0,
      0,
      0,
      0x49,
      0x44,
      0x41,
      0x54,
      0,
      0,
      0,
      0,
    ]);
  it("accepts a real PNG and reports its size", () => {
    expect(inspectImage(png(20))).toEqual({ type: "png", width: 20, height: 10 });
  });
  it("rejects wrong signatures, oversized dimensions and embedded metadata", () => {
    expect(
      inspectImage(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>")),
    ).toBeNull();
    expect(inspectImage(png(9000))).toBeNull();
    expect(inspectImage(png(20, [0, 0, 0, 0, 0x74, 0x45, 0x58, 0x74, 0, 0, 0, 0]))).toBeNull();
    const exifJpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe1, 0, 4, 0x45, 0x78, 0xff, 0xda, 0, 0, 0, 0, 0, 0,
    ]);
    expect(inspectImage(exifJpeg)).toBeNull();
  });
  it("creates random keys in the shape Flow requires", () => {
    const key = newImageKey("webp");
    expect(key).toMatch(/^products\/[0-9a-f]{32}\.webp$/);
    expect(newImageKey("webp")).not.toBe(key);
  });
});

describe("Text generation", () => {
  const input = {
    kind: "usage" as const,
    itemNo: "1042",
    storeName: "كريم مرطب",
    internalName: "CREAM 50ML",
    packaging: "",
    categoryLabel: "",
    verifiedFacts: "",
    sources: "",
  };
  it("never writes usage instructions without supplied facts and a source", async () => {
    const run = vi.fn(async () => "نص");
    expect(await generateCatalogText(input, { apiKey: "k", run })).toEqual({
      ok: false,
      reason: "insufficient",
    });
    expect(run).not.toHaveBeenCalled();
  });
  it("reports insufficient evidence instead of guessed text", async () => {
    const run = vi.fn(async () => "INSUFFICIENT_EVIDENCE");
    const result = await generateCatalogText(
      { ...input, kind: "description" },
      { apiKey: "k", run },
    );
    expect(result).toEqual({ ok: false, reason: "insufficient" });
  });
  it("returns an editable draft that requires review, built from the supplied facts", async () => {
    const run = vi.fn(async (_rules: string, _prompt: string) => " يوضع على البشرة النظيفة. ");
    const facts = "يوضع على البشرة النظيفة مرتين يومياً";
    const result = await generateCatalogText(
      { ...input, verifiedFacts: facts, sources: "نشرة العبوة" },
      { apiKey: "k", run },
    );
    expect(result).toEqual({ ok: true, text: "يوضع على البشرة النظيفة.", reviewRequired: true });
    expect(run.mock.calls[0]?.[1]).toContain(facts);
    expect(run.mock.calls[0]?.[0]).toContain("لا تخترع");
  });
  it("reports a missing provider key and a provider failure honestly", async () => {
    const described = { ...input, kind: "description" as const };
    expect(await generateCatalogText(described, { apiKey: undefined })).toEqual({
      ok: false,
      reason: "not_configured",
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const run = vi.fn(async () => {
      throw new Error("down");
    });
    expect(await generateCatalogText(described, { apiKey: "k", run })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    error.mockRestore();
  });
});

describe("Server boundaries", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = path.join(dir, name);
      return statSync(full).isDirectory() ? files(full) : [full];
    });
  const source = files("src").filter(
    (file) => /\.(ts|tsx)$/.test(file) && !file.includes("/test/"),
  );

  it("keeps the admin secret in server files only", () => {
    const users = source
      .filter((file) => readFileSync(file, "utf8").includes("STORE_ADMIN_V1_SECRET"))
      .map((file) => path.basename(file))
      .sort();
    expect(users).toEqual(["store-admin.functions.ts", "store-admin.server.ts", "store-admin.ts"]);
    expect(readFileSync("src/lib/store-admin.ts", "utf8")).not.toContain("process.env");
    for (const file of source) expect(readFileSync(file, "utf8")).not.toMatch(/VITE_[A-Z_]*ADMIN/);
  });

  it("checks the session and the manager role in every catalog server function", () => {
    const code = readFileSync("src/lib/store-admin.functions.ts", "utf8");
    const functions = code.split("createServerFn(").slice(1);
    expect(functions.length).toBe(13);
    for (const body of functions) {
      expect(body).toContain(".middleware([requireSupabaseAuth])");
      expect(body).toContain("await manager(context)");
    }
    expect(code).toContain("await assertManager(context.supabase, context.userId)");
  });

  it("keeps private catalog data away from the customer storefront", () => {
    for (const file of [
      "src/routes/store.tsx",
      "src/lib/flow.server.ts",
      "src/lib/flow.functions.ts",
    ]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/store-admin|reference_price|referencePrice/);
    }
  });
});
