import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertManager } from "./accounts.server";
import {
  defaultSettings,
  settingsSchema,
  type PublicSettings,
  type SiteSettings,
} from "./settings";

const PUBLIC_COLUMNS =
  "name_ar,name_en,address,phone,whatsapp,email,opening_hours,delivery_available,delivery_text,banner_heading,banner_subheading,banner_image_url";

/** Public display settings of the pharmacy. Falls back to the known names when the read fails. */
export const getPublicSettings = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicSettings> => {
    try {
      const { supabasePublic } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabasePublic
        .from("site_settings")
        .select(PUBLIC_COLUMNS)
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return { settings: defaultSettings, loaded: false };
      return {
        loaded: true,
        settings: {
          nameAr: data.name_ar,
          nameEn: data.name_en,
          address: data.address,
          phone: data.phone,
          whatsapp: data.whatsapp,
          email: data.email,
          openingHours: data.opening_hours,
          deliveryAvailable: data.delivery_available,
          deliveryText: data.delivery_text,
          bannerHeading: data.banner_heading,
          bannerSubheading: data.banner_subheading,
          bannerImageUrl: data.banner_image_url,
        },
      };
    } catch (error) {
      console.error("[settings] public read failed", error instanceof Error ? error.message : "");
      return { settings: defaultSettings, loaded: false };
    }
  },
);

/** Manager only: save the pharmacy settings. The database policy rejects every other caller too. */
export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => settingsSchema.parse(data))
  .handler(async ({ data, context }): Promise<SiteSettings> => {
    await assertManager(context.supabase, context.userId);
    const { data: saved, error } = await context.supabase
      .from("site_settings")
      .update({
        name_ar: data.nameAr,
        name_en: data.nameEn,
        address: data.address,
        phone: data.phone,
        whatsapp: data.whatsapp,
        email: data.email,
        opening_hours: data.openingHours,
        delivery_available: data.deliveryAvailable,
        delivery_text: data.deliveryText,
        banner_heading: data.bannerHeading,
        banner_subheading: data.bannerSubheading,
        banner_image_url: data.bannerImageUrl,
      })
      .eq("id", true)
      .select("id");
    if (error) {
      console.error("[settings] save failed", error.code, error.message);
      throw new Error("تعذر حفظ الإعدادات. يرجى المحاولة مجدداً.");
    }
    // A policy that filters the row out updates nothing and reports no error.
    if (saved.length === 0) throw new Error("حفظ الإعدادات متاح للمدير فقط.");
    return data;
  });
