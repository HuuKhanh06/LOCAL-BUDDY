-- Resolve the active, verified identity from the validated JWT.
-- Account roles come from the database, never from user-editable metadata.
create function public.get_current_account()
returns table (id uuid, role public.account_role, full_name text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.role, p.full_name
  from public.profiles p
  where p.id = public.app_uid();
$$;

revoke execute on function public.get_current_account() from public, anon, authenticated;
grant execute on function public.get_current_account() to authenticated;
