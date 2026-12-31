revoke all on public.profiles, public.user_roles, public.audit_log from anon, authenticated;
grant select on public.profiles, public.user_roles, public.audit_log to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;