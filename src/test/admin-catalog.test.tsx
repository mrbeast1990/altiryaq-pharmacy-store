import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogProduct } from "@/lib/store-admin";

const api = vi.hoisted(() => ({
  listCatalogProducts: vi.fn(),
  getCatalogItem: vi.fn(),
  getCatalogCategories: vi.fn(),
  getCatalogProduct: vi.fn(),
  publishCatalogProduct: vi.fn(),
  updateCatalogDraft: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/store-admin.functions", () => ({
  ...api,
  createCatalogDraft: vi.fn(),
  generateCatalogDraftText: vi.fn(),
  getCatalogItemStock: vi.fn(),
  hideCatalogProduct: vi.fn(),
  searchCatalogItems: vi.fn(),
  uploadCatalogImage: vi.fn(),
}));

import { CatalogPanel } from "@/components/pharmacy/admin-catalog";

const product: CatalogProduct = {
  id: "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e",
  itemNo: "1042",
  internalName: "CREAM 50ML",
  storeName: "كريم مرطب",
  storeDescription: "وصف",
  usageInstructions: "",
  categoryId: "cosmetics",
  imageRefs: [],
  approvedPrice: 12.5,
  priceUnitLabel: "علبة",
  featured: false,
  displayOrder: null,
  publishStatus: "draft",
  revision: "rev-7",
};
const show = (isManager = true) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CatalogPanel isManager={isManager} />
    </QueryClientProvider>,
  );

beforeEach(() => {
  // jsdom has no ResizeObserver, which the switch control measures itself with.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  for (const fn of Object.values(api)) fn.mockReset();
  api.getCatalogItem.mockResolvedValue({
    ok: true,
    data: {
      itemNo: "1042",
      internalName: "CREAM 50ML",
      barcode: "6281000",
      unitName: "علبة",
      packSize: "12",
      referencePrice: 9,
      availability: { status: "recorded", quantity: 30, formattedQuantity: "2 علبة + 6 وحدة" },
    },
  });
  api.getCatalogCategories.mockResolvedValue({ ok: true, data: { cosmetics: "الكوزمتك" } });
  api.getCatalogProduct.mockResolvedValue({ ok: true, data: product, imageUrls: {} });
});

describe("Catalog management screen", () => {
  it("asks nothing of the server for staff who are not managers", () => {
    show(false);
    expect(screen.getByText("إدارة الكتالوج متاحة للمدير فقط")).toBeInTheDocument();
    expect(api.listCatalogProducts).not.toHaveBeenCalled();
  });

  it("shows the missing-secret state and blocks adding products", async () => {
    api.listCatalogProducts.mockResolvedValue({ ok: false, reason: "not_configured" });
    show();
    expect(await screen.findByTestId("catalog-failure-not_configured")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /إضافة منتج من المحاسبة/ })).toBeDisabled();
    expect(document.querySelector("input[type=password]")).toBeNull();
  });

  it("publishes only after the preview is opened and the review is confirmed", async () => {
    api.listCatalogProducts.mockResolvedValue({ ok: true, data: [product] });
    api.publishCatalogProduct.mockResolvedValue({ ok: false, reason: "conflict" });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "فتح ومراجعة" }));
    const publish = await screen.findByRole("button", { name: /نشر للعملاء المعتمدين/ });
    const review = screen.getByRole("checkbox");
    expect(screen.getByText("السعر المرجعي من المحاسب")).toBeInTheDocument();
    expect(publish).toBeDisabled();
    expect(review).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /معاينة/ }));
    const preview = screen.getByTestId("catalog-preview");
    expect(preview.textContent).not.toMatch(/CREAM 50ML|6281000|2 علبة \+ 6 وحدة/);
    expect(publish).toBeDisabled();
    fireEvent.click(review);
    expect(publish).toBeEnabled();
    fireEvent.click(publish);

    await waitFor(() =>
      expect(api.publishCatalogProduct).toHaveBeenCalledWith({
        data: { id: product.id, revision: "rev-7", reviewed: true },
      }),
    );
    expect(await screen.findByRole("button", { name: /إعادة تحميل المنتج/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /نشر للعملاء المعتمدين/ })).toBeNull();
    expect(api.updateCatalogDraft).not.toHaveBeenCalled();
  });

  it("withdraws the review as soon as a field changes", async () => {
    api.listCatalogProducts.mockResolvedValue({ ok: true, data: [product] });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "فتح ومراجعة" }));
    const publish = await screen.findByRole("button", { name: /نشر للعملاء المعتمدين/ });
    fireEvent.click(screen.getByRole("button", { name: /معاينة/ }));
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(screen.getByLabelText("اسم العرض للعملاء"), { target: { value: "اسم آخر" } });
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(publish).toBeDisabled();
  });
});
