import { describe, expect, it } from "vitest";
import { checkSettings, defaultSettings, whatsappLink } from "@/lib/settings";

const errorsFor = (change: Partial<typeof defaultSettings>) => {
  const result = checkSettings({ ...defaultSettings, ...change });
  return result.ok ? {} : result.errors;
};

describe("pharmacy settings rules", () => {
  it("starts with the two known names and no invented contact details", () => {
    expect(defaultSettings.nameAr).toBe("صيدلية الترياق الشافي");
    expect(defaultSettings.nameEn).toBe("Al Teriaq Pharmacy");
    for (const field of ["address", "phone", "whatsapp", "email", "openingHours"] as const) {
      expect(defaultSettings[field]).toBe("");
    }
    expect(checkSettings(defaultSettings).ok).toBe(true);
  });

  it("rejects phone and WhatsApp numbers that are not real numbers", () => {
    expect(errorsFor({ phone: "abc123" }).phone).toBeTruthy();
    expect(errorsFor({ phone: "123" }).phone).toBeTruthy();
    expect(errorsFor({ whatsapp: "0911234567" }).whatsapp).toBeTruthy();
    expect(errorsFor({ whatsapp: "+12" }).whatsapp).toBeTruthy();
  });

  it("cleans a valid number and builds its WhatsApp link", () => {
    const result = checkSettings({
      ...defaultSettings,
      phone: "091 123-4567",
      whatsapp: "00 44 7700 900123",
    });
    expect(result.ok && result.data.phone).toBe("0911234567");
    expect(result.ok && result.data.whatsapp).toBe("+447700900123");
    expect(whatsappLink("+447700900123")).toBe("https://wa.me/447700900123");
    expect(whatsappLink("")).toBe("");
  });

  it("accepts only secure image links and valid emails", () => {
    expect(errorsFor({ bannerImageUrl: "http://example.com/a.jpg" }).bannerImageUrl).toBeTruthy();
    expect(errorsFor({ bannerImageUrl: "javascript:alert(1)" }).bannerImageUrl).toBeTruthy();
    expect(
      errorsFor({ bannerImageUrl: "https://example.com/a.jpg" }).bannerImageUrl,
    ).toBeUndefined();
    expect(errorsFor({ email: "not-an-email" }).email).toBeTruthy();
    expect(errorsFor({ email: "" }).email).toBeUndefined();
  });

  it("requires both pharmacy names and a banner heading", () => {
    expect(errorsFor({ nameAr: "  " }).nameAr).toBeTruthy();
    expect(errorsFor({ nameEn: "" }).nameEn).toBeTruthy();
    expect(errorsFor({ bannerHeading: " \n " }).bannerHeading).toBeTruthy();
  });
});
