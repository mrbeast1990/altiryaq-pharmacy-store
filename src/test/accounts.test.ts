import { describe, expect, it, vi } from "vitest";
import { ADMIN_SECTIONS, sectionsForRoles } from "@/lib/accounts";

describe("admin section access", () => {
  it("gives an account without a staff role no admin section", () => {
    expect(sectionsForRoles([])).toEqual([]);
  });

  it("lets a manager open every section", () => {
    expect(sectionsForRoles(["manager"])).toEqual([...ADMIN_SECTIONS]);
  });

  it("keeps customer accounts, settings and connection for the manager only", () => {
    for (const role of ["order_staff", "content_manager", "delivery"] as const) {
      const sections = sectionsForRoles([role]);
      expect(sections).not.toContain("customers");
      expect(sections).not.toContain("settings");
      expect(sections).not.toContain("connection");
    }
  });

  it("shows other roles only the sections they need", () => {
    expect(sectionsForRoles(["order_staff"])).toEqual(["overview", "orders"]);
    expect(sectionsForRoles(["delivery"])).toEqual(["overview", "orders"]);
    expect(sectionsForRoles(["content_manager"])).toEqual(["overview", "catalog", "categories"]);
  });
});

describe("manager authorization", () => {
  it("denies a non-manager before a manager-only action can proceed", async () => {
    const { assertManager } = await import("@/lib/accounts.server");
    const supabase = {
      rpc: vi.fn(async () => ({ data: false, error: null })),
    };
    await expect(
      assertManager(supabase as unknown as Parameters<typeof assertManager>[0], "customer-id"),
    ).rejects.toThrow("هذا الإجراء متاح للمدير فقط.");
    expect(supabase.rpc).toHaveBeenCalledWith("has_role", {
      _user_id: "customer-id",
      _role: "manager",
    });
  });
});
