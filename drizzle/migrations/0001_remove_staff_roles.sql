create or replace function public.remove_staff_roles(_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'manager') then
    raise exception 'manager role required' using errcode = '42501';
  end if;
  if _user_id = auth.uid() then
    raise exception 'cannot change own role' using errcode = '22023';
  end if;
  delete from public.user_roles where user_id = _user_id;
end;
$$;
revoke execute on function public.remove_staff_roles(uuid) from public, anon;
grant execute on function public.remove_staff_roles(uuid) to authenticated;