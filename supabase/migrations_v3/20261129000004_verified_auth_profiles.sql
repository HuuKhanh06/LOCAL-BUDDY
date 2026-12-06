-- Run only on the v3 Supabase schema after reconciling existing Auth IDs.
-- Metadata chooses an ordinary signup path. Authorization comes from profiles.role.
alter table public.profiles
  drop constraint profiles_locale_check,
  add constraint profiles_locale_check check (locale in ('vi', 'en', 'zh-CN', 'ko', 'ja'));

create or replace function public.lb_add_verified_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  account_email text := lower(trim(new.email));
  requested_role public.account_role;
  normalized_phone text := regexp_replace(trim(new.raw_user_meta_data ->> 'phone'), '[[:space:]-]+', '', 'g');
  display_name text := trim(new.raw_user_meta_data ->> 'full_name');
  signup_locale text := new.raw_user_meta_data ->> 'locale';
begin
  if new.email_confirmed_at is null or coalesce(account_email, '') = '' then return new; end if;

  requested_role := case lower(new.raw_user_meta_data ->> 'role')
    when 'guide' then 'GUIDE'::public.account_role
    else 'TOURIST'::public.account_role end;
  if normalized_phone ~ '^0[0-9]{9,10}$' then
    normalized_phone := '+84' || substr(normalized_phone, 2);
  elsif normalized_phone is null or normalized_phone !~ '^\+84[0-9]{9,10}$' then
    normalized_phone := null;
  end if;
  if length(coalesce(display_name, '')) < 2 then display_name := 'LocalBuddy'; end if;
  if signup_locale is null or signup_locale not in ('vi', 'en', 'zh-CN', 'ko', 'ja') then
    signup_locale := 'vi';
  end if;

  insert into public.profiles (id, role, full_name, email, phone, locale)
  values (new.id, requested_role, left(display_name, 120), account_email, normalized_phone, signup_locale)
  on conflict (id) do nothing;
  if not found then
    update public.profiles set email = account_email where id = new.id and email is distinct from account_email;
    return new;
  end if;

  if requested_role = 'GUIDE' then
    insert into public.local_guide (id, slug) values (new.id, 'guide-' || new.id::text);
  else
    insert into public.tourist (id) values (new.id);
  end if;
  return new;
end $$;

revoke execute on function public.lb_add_verified_profile() from public, anon, authenticated;
create trigger lb_verified_profile after insert or update of email_confirmed_at, email on auth.users
for each row execute function public.lb_add_verified_profile();

create or replace function public.app_uid() returns uuid
language sql stable security definer set search_path = ''
as $$
  select p.id
  from auth.users u join public.profiles p on p.id = u.id
  where u.id = auth.uid() and u.email_confirmed_at is not null
    and coalesce(u.email, '') <> '' and p.status = 'ACTIVE'
$$;
