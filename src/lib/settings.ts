// Client-safe pharmacy settings: the shape shown on the storefront and the rules a save must pass.
import { z } from "zod";

export type SiteSettings = {
  nameAr: string;
  nameEn: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  openingHours: string;
  deliveryAvailable: boolean;
  deliveryText: string;
  bannerHeading: string;
  bannerSubheading: string;
  bannerImageUrl: string;
};

/** Only what is known about the pharmacy; every contact detail stays blank until a manager adds it. */
export const defaultSettings: SiteSettings = {
  nameAr: "صيدلية الترياق الشافي",
  nameEn: "Al Teriaq Pharmacy",
  address: "",
  phone: "",
  whatsapp: "",
  email: "",
  openingHours: "",
  deliveryAvailable: false,
  deliveryText: "",
  bannerHeading: "لصحتك نهتم،\nولجمالك نعتني.",
  bannerSubheading: "كل ما تحتاجه لصحتك وعنايتك اليومية،\nفي مكان واحد تثق به.",
  bannerImageUrl: "",
};

export type PublicSettings = { settings: SiteSettings; loaded: boolean };

/** Latin digits with an optional leading +; spaces, dashes, dots and brackets removed. */
export function normalizePhone(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[\s\-().]/g, "");
}

function isHttpsUrl(value: string): boolean {
  if (/\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".");
  } catch {
    return false;
  }
}

const line = (max: number, tooLong: string) => z.string().trim().max(max, tooLong);
const lines = (value: string) =>
  value
    .split("\n")
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n");

export const settingsSchema = z.object({
  nameAr: line(80, "الاسم طويل جداً.").min(1, "اسم الصيدلية بالعربية مطلوب."),
  nameEn: line(80, "الاسم طويل جداً.").min(1, "اسم الصيدلية بالإنجليزية مطلوب."),
  address: line(200, "العنوان طويل جداً."),
  phone: z
    .string()
    .max(40, "رقم الهاتف غير صحيح.")
    .transform(normalizePhone)
    .refine((v) => v === "" || /^\+?[0-9]{7,15}$/.test(v), "رقم الهاتف غير صحيح."),
  whatsapp: z
    .string()
    .max(40, "رقم واتساب غير صحيح.")
    .transform((v) => normalizePhone(v).replace(/^00/, "+"))
    .refine(
      (v) => v === "" || /^\+[1-9][0-9]{7,14}$/.test(v),
      "اكتب رقم واتساب بالصيغة الدولية، يبدأ بعلامة + ثم رمز الدولة.",
    ),
  email: line(255, "البريد الإلكتروني طويل جداً.").refine(
    (v) => v === "" || z.email().safeParse(v).success,
    "البريد الإلكتروني غير صحيح.",
  ),
  openingHours: line(200, "النص طويل جداً."),
  deliveryAvailable: z.boolean(),
  deliveryText: line(200, "النص طويل جداً."),
  bannerHeading: z
    .string()
    .transform(lines)
    .pipe(z.string().min(1, "عنوان البانر مطلوب.").max(120, "عنوان البانر طويل جداً.")),
  bannerSubheading: z.string().transform(lines).pipe(z.string().max(240, "وصف البانر طويل جداً.")),
  bannerImageUrl: line(500, "الرابط طويل جداً.").refine(
    (v) => v === "" || isHttpsUrl(v),
    "اكتب رابط صورة صحيحاً يبدأ بـ https://",
  ),
});

export type SettingsErrors = Partial<Record<keyof SiteSettings, string>>;

/** Cleaned settings ready to save, or one Arabic message per invalid field. */
export function checkSettings(
  input: unknown,
): { ok: true; data: SiteSettings } | { ok: false; errors: SettingsErrors } {
  const result = settingsSchema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  const errors: SettingsErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && field in defaultSettings) {
      errors[field as keyof SiteSettings] ??= issue.message;
    }
  }
  return { ok: false, errors };
}

/** WhatsApp chat link for a saved number; empty when none is saved. */
export function whatsappLink(whatsapp: string): string {
  return /^\+[1-9][0-9]{7,14}$/.test(whatsapp) ? `https://wa.me/${whatsapp.slice(1)}` : "";
}

/** The short brand name shown beside the logo. */
export function shortName(nameAr: string): string {
  return nameAr.replace(/^صيدلية\s+/, "") || nameAr;
}
