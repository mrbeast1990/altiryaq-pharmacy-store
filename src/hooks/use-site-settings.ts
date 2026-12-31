import { getRouteApi } from "@tanstack/react-router";
import { defaultSettings, type PublicSettings, type SiteSettings } from "@/lib/settings";

const root = getRouteApi("__root__");
const fallback: PublicSettings = { settings: defaultSettings, loaded: false };

/** Pharmacy settings loaded once by the root route, with whether the saved copy was read. */
export function usePublicSettings(): PublicSettings {
  return (root.useLoaderData() as PublicSettings | undefined) ?? fallback;
}

/** Pharmacy display settings for the storefront and admin screens. */
export function useSiteSettings(): SiteSettings {
  return usePublicSettings().settings;
}
