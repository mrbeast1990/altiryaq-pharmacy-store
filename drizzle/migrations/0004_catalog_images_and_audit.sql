CREATE POLICY "Managers read product images" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'manager'));

CREATE POLICY "Managers add product images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND public.has_role(auth.uid(), 'manager')
    AND name ~ '^products/[0-9a-f]{32}\.(jpg|png|webp)$'
  );

CREATE FUNCTION public.log_catalog_action(_action text, _details jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'manager') THEN
    RAISE EXCEPTION 'manager only' USING ERRCODE = '42501';
  END IF;
  IF _action NOT IN ('catalog_draft_created', 'catalog_draft_updated', 'catalog_published', 'catalog_hidden') THEN
    RAISE EXCEPTION 'invalid action' USING ERRCODE = '22023';
  END IF;
  IF _details IS NULL OR jsonb_typeof(_details) <> 'object' OR pg_column_size(_details) > 2000 THEN
    RAISE EXCEPTION 'invalid details' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.audit_log (actor_id, target_user_id, action, details)
  VALUES (auth.uid(), auth.uid(), _action, _details);
END;
$$;

REVOKE ALL ON FUNCTION public.log_catalog_action(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_catalog_action(text, jsonb) TO authenticated;