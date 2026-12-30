import { describe, expect, it } from "vitest";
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
