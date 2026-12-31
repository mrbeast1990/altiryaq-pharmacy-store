CREATE TABLE public.site_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  name_ar text NOT NULL DEFAULT 'صيدلية الترياق الشافي' CHECK (char_length(name_ar) BETWEEN 1 AND 80),
  name_en text NOT NULL DEFAULT 'Al Teriaq Pharmacy' CHECK (char_length(name_en) BETWEEN 1 AND 80),
  address text NOT NULL DEFAULT '' CHECK (char_length(address) <= 200),
  phone text NOT NULL DEFAULT '' CHECK (phone = '' OR phone ~ '^\+?[0-9]{7,15}$'),
  whatsapp text NOT NULL DEFAULT '' CHECK (whatsapp = '' OR whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  email text NOT NULL DEFAULT '' CHECK (char_length(email) <= 255),
  opening_hours text NOT NULL DEFAULT '' CHECK (char_length(opening_hours) <= 200),
  delivery_available boolean NOT NULL DEFAULT false,
  delivery_text text NOT NULL DEFAULT '' CHECK (char_length(delivery_text) <= 200),
  banner_heading text NOT NULL DEFAULT E'لصحتك نهتم،\nولجمالك نعتني.' CHECK (char_length(banner_heading) BETWEEN 1 AND 120),
  banner_subheading text NOT NULL DEFAULT E'كل ما تحتاجه لصحتك وعنايتك اليومية،\nفي مكان واحد تثق به.' CHECK (char_length(banner_subheading) <= 240),
  banner_image_url text NOT NULL DEFAULT '' CHECK (banner_image_url = '' OR (banner_image_url ~ '^https://[^\s]+$' AND char_length(banner_image_url) <= 500)),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

REVOKE ALL ON public.site_settings FROM anon, authenticated;
GRANT SELECT (id, name_ar, name_en, address, phone, whatsapp, email, opening_hours, delivery_available, delivery_text, banner_heading, banner_subheading, banner_image_url, updated_at)
  ON public.site_settings TO anon, authenticated;
GRANT UPDATE (name_ar, name_en, address, phone, whatsapp, email, opening_hours, delivery_available, delivery_text, banner_heading, banner_subheading, banner_image_url)
  ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone reads public site settings" ON public.site_settings
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Managers update site settings" ON public.site_settings
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'manager'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'manager'::public.app_role)));

CREATE FUNCTION public.stamp_site_settings() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.id := true;
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.stamp_site_settings() FROM public, anon, authenticated;

CREATE TRIGGER stamp_site_settings BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.stamp_site_settings();

INSERT INTO public.site_settings DEFAULT VALUES;