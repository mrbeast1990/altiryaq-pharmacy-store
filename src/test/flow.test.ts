import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  createTeryaqFlowClient,
  diagnoseFlowConnection,
  fetchFlowCatalog,
  loadApprovedCatalog,
} from "@/lib/flow.server";

const SECRET = "test-credential-do-not-leak";
const flowProduct = {
  id: 7,
  name: "  كريم مرطب\n ",
  description: "وصف",
  category: "cosmetics",
  image_url: "https://flow.altiryaq-pharma.com/img/7.jpg",
  price: 12.5,
  price_unit: "د.ل",
  featured: true,
  availability: { status: "unknown" },
  cost_price: 3,
  accounting_name: "ITEM-0007",
};
const respond = (body: unknown, status = 200) =>
  vi.fn(
    async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }),
  );
const approved = async () => "approved";
const sign = vi.fn();
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    storage: {
      from: (bucket: string) => {
        expect(bucket).toBe("product-images");
        return { createSignedUrls: sign };
      },
    },
  },
}));
const imageRef = "products/" + "a".repeat(32) + ".webp";

describe("Visitor catalog", () => {
  it("stays disconnected and empty, with no prices", async () => {
    const catalog = await createTeryaqFlowClient().getPublicCatalog();
    expect(catalog).toEqual({ status: "disconnected", products: [], reason: "not_configured" });
  });
});

describe("Price-bearing catalog fails closed for unapproved accounts", () => {
  it.each([
    ["pending", "pending"],
    ["rejected", "rejected"],
    [null, "unverified"],
    ["APPROVED", "unverified"],
  ])("status %s gets no products and Flow is never contacted", async (status, reason) => {
    sign.mockClear();
    const fetchImpl = respond({ products: [{ ...flowProduct, image_ref: imageRef }] });
    const catalog = await loadApprovedCatalog({
      getStatus: async () => status,
      secret: SECRET,
      fetchImpl,
    });
    expect(catalog).toEqual({ status: "locked", reason, products: [] });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("treats a failed status lookup as unapproved", async () => {
    const fetchImpl = respond({ products: [flowProduct] });
    const catalog = await loadApprovedCatalog({
      getStatus: async () => {
        throw new Error("db down");
      },
      secret: SECRET,
      fetchImpl,
    });
    expect(catalog.status).toBe("locked");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("Approved customer", () => {
  it("maps Flow categories to existing storefront links", async () => {
    const products = ["baby_supplies", "vitamins_supplements", "cosmetics", "baby", "vitamins"].map(
      (category, id) => ({ ...flowProduct, category, id }),
    );
    const catalog = await loadApprovedCatalog({
      getStatus: approved,
      secret: SECRET,
      fetchImpl: respond({ products }),
    });
    expect(catalog.products.map((p) => p.category)).toEqual([
      "baby",
      "vitamins",
      "cosmetics",
      "baby",
      "vitamins",
    ]);
  });

  it("signs only valid references from visible products for approved customers", async () => {
    sign.mockClear();
    const signedUrl = "https://storage.example.test/signed-preview";
    sign.mockResolvedValue({ data: [{ path: imageRef, signedUrl }], error: null });
    const item = { ...flowProduct, image_url: null, image_ref: imageRef };
    const fetchImpl = respond({
      products: [
        item,
        { ...item, id: 8, image_ref: "../secret.png" },
        { ...item, id: 9, publish_status: "hidden", image_ref: imageRef.replace(/a/g, "b") },
        { ...item, id: 10, publish_status: "draft" },
        { ...item, id: 11, is_active: false },
        { ...item, id: 12, publish_status: "coming_soon" },
      ],
    });
    const result = await loadApprovedCatalog({ getStatus: approved, secret: SECRET, fetchImpl });
    expect(sign).toHaveBeenCalledExactlyOnceWith([imageRef], 300);
    expect(result.products.map((p) => [p.id, p.imageUrl])).toEqual([
      ["7", signedUrl],
      ["8", ""],
    ]);
    expect(JSON.stringify(result)).not.toContain("image_ref");
    expect(JSON.stringify(result)).not.toContain(SECRET);
    sign.mockRejectedValueOnce(new Error("Storage unavailable"));
    const fallback = await loadApprovedCatalog({ getStatus: approved, secret: SECRET, fetchImpl });
    expect(fallback.products[0]?.imageUrl).toBe("");
  });

  it("gets sanitized products with only the allowlisted fields", async () => {
    const fetchImpl = respond({ products: [flowProduct] });
    const catalog = await loadApprovedCatalog({ getStatus: approved, secret: SECRET, fetchImpl });
    expect(catalog).toEqual({
      status: "connected",
      products: [
        {
          id: "7",
          name: "كريم مرطب",
          description: "وصف",
          category: "cosmetics",
          imageUrl: "https://flow.altiryaq-pharma.com/img/7.jpg",
          price: 12.5,
          priceUnit: "د.ل",
          featured: true,
          availability: "unknown",
        },
      ],
    });
  });

  it("sends the credential to the Flow address only, uncached, without following redirects", async () => {
    const fetchImpl = respond({ products: [] });
    await loadApprovedCatalog({ getStatus: approved, secret: SECRET, fetchImpl });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://flow.altiryaq-pharma.com/api/store/v1/products");
    expect(init.cache).toBe("no-store");
    expect(init.redirect).toBe("error");
    expect(new Headers(init.headers).get("authorization")).toBe(`Bearer ${SECRET}`);
  });

  it("drops unusable products and unsafe values", async () => {
    const fetchImpl = respond({
      products: [
        { name: "no id" },
        { id: "a", name: "" },
        "junk",
        { id: "b", name: "ok", image_url: "javascript:alert(1)", price: "-4", featured: "yes" },
        { id: "b", name: "duplicate" },
      ],
    });
    const catalog = await loadApprovedCatalog({ getStatus: approved, secret: SECRET, fetchImpl });
    expect(catalog.products).toEqual([
      {
        id: "b",
        name: "ok",
        description: "",
        category: "",
        imageUrl: "",
        price: null,
        priceUnit: "",
        featured: false,
        availability: "unknown",
      },
    ]);
  });

  it("returns an empty connected catalog when Flow has no products", async () => {
    const catalog = await loadApprovedCatalog({
      getStatus: approved,
      secret: SECRET,
      fetchImpl: respond({ products: [] }),
    });
    expect(catalog).toEqual({ status: "connected", products: [] });
  });

  it("is not_configured without a credential and does not contact Flow", async () => {
    const fetchImpl = respond({ products: [flowProduct] });
    for (const secret of [undefined, "", "   "]) {
      const catalog = await loadApprovedCatalog({ getStatus: approved, secret, fetchImpl });
      expect(catalog).toEqual({ status: "unavailable", reason: "not_configured", products: [] });
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("Flow failures are bounded", () => {
  it.each([
    [401, "unauthorized"],
    [403, "unauthorized"],
    [500, "upstream"],
  ])("status %i becomes %s", async (status, reason) => {
    const result = await fetchFlowCatalog({
      secret: SECRET,
      fetchImpl: respond({ error: "Unauthorized" }, status),
    });
    expect(result).toEqual({ ok: false, reason });
  });

  it("rejects non-JSON, wrong shapes and oversized bodies", async () => {
    for (const body of ["<html>", { items: [] }, "x".repeat(2_000_001)]) {
      const result = await fetchFlowCatalog({ secret: SECRET, fetchImpl: respond(body) });
      expect(result).toEqual({ ok: false, reason: "invalid" });
    }
  });

  it("gives up when Flow does not answer in time", async () => {
    const hanging = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      })) as unknown as typeof fetch;
    const result = await fetchFlowCatalog({ secret: SECRET, fetchImpl: hanging, timeoutMs: 20 });
    expect(result).toEqual({ ok: false, reason: "timeout" });
  });

  it("never puts the credential or upstream text in what the browser receives or in logs", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = (async () => {
      throw new Error(`connect failed for Bearer ${SECRET}`);
    }) as unknown as typeof fetch;
    const results = [
      await loadApprovedCatalog({ getStatus: approved, secret: SECRET, fetchImpl: failing }),
      await loadApprovedCatalog({
        getStatus: approved,
        secret: SECRET,
        fetchImpl: respond({ error: `bad token ${SECRET}` }, 401),
      }),
      await loadApprovedCatalog({
        getStatus: approved,
        secret: SECRET,
        fetchImpl: respond({ products: [flowProduct] }),
      }),
    ];
    expect(results[0]).toEqual({ status: "unavailable", reason: "unavailable", products: [] });
    expect(results[1]).toEqual({ status: "unavailable", reason: "unavailable", products: [] });
    expect(JSON.stringify(results)).not.toContain(SECRET);
    expect(JSON.stringify(log.mock.calls)).not.toContain(SECRET);
    log.mockRestore();
  });
});

describe("Credential stays on the server", () => {
  it("is read only in the server function file and never under a browser-visible name", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const full = path.join(dir, entry);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry)) files.push(full);
      }
    };
    walk(path.resolve(__dirname, ".."));
    const mentions = files
      .filter((file) => !file.includes(`${path.sep}test${path.sep}`))
      .filter((file) => readFileSync(file, "utf8").includes("FLOW_STORE_API_SECRET"))
      .map((file) => path.basename(file))
      .sort();
    expect(mentions).toEqual(["flow.functions.ts", "flow.server.ts"]);
    const all = files.map((file) => readFileSync(file, "utf8")).join("\n");
    expect(all).not.toMatch(/VITE_[A-Z_]*FLOW/);
  });
});

describe("Manager connection diagnostic", () => {
  it("reports a valid empty response as connected with zero products", async () => {
    const result = await diagnoseFlowConnection({
      secret: SECRET,
      fetchImpl: respond({ products: [] }),
    });
    expect(result).toEqual({ status: "connected", productCount: 0 });
  });

  it("returns only a product count for a valid non-empty response", async () => {
    const result = await diagnoseFlowConnection({
      secret: SECRET,
      fetchImpl: respond({ products: [flowProduct] }),
    });
    expect(result).toEqual({ status: "connected", productCount: 1 });
    expect(JSON.stringify(result)).not.toContain(SECRET);
    expect(JSON.stringify(result)).not.toContain("كريم");
  });

  it.each([401, 403])("reports a rejected key for HTTP %i", async (status) => {
    const result = await diagnoseFlowConnection({
      secret: SECRET,
      fetchImpl: respond({ error: "secret must not be returned" }, status),
    });
    expect(result).toEqual({ status: "rejected" });
  });

  it("reports a missing or invalid local secret without contacting Flow", async () => {
    const fetchImpl = respond({ products: [flowProduct] });
    for (const secret of [undefined, "", "   ", "not a valid secret"]) {
      const result = await diagnoseFlowConnection({ secret, fetchImpl });
      expect(result).toEqual({ status: "not_configured" });
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("bounds a timeout and reports it as unavailable", async () => {
    const hanging = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      })) as unknown as typeof fetch;
    const result = await diagnoseFlowConnection({
      secret: SECRET,
      fetchImpl: hanging,
      timeoutMs: 20,
    });
    expect(result).toEqual({ status: "unavailable" });
  });
});
