import { describe, expect, it } from "vitest";
import { createTeryaqFlowClient } from "@/lib/flow.server";
describe("Disconnected Flow boundary", () => {
  it("returns an honest disconnected state and no invented products", async () => {
    const catalog = await createTeryaqFlowClient().getPublicCatalog();
    expect(catalog.status).toBe("disconnected");
    expect(catalog.products).toEqual([]);
  });
  it("does not expose prices, customer data or order totals in its public response", async () => {
    const catalog = await createTeryaqFlowClient().getPublicCatalog();
    expect(Object.keys(catalog).sort()).toEqual(["products", "reason", "status"]);
  });
});
