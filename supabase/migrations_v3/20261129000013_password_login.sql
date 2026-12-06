create table public.login_attempt_window (
  identifier_hash text primary key,
  expires_at timestamptz not null,
  attempts integer not null
);
alter table public.login_attempt_window enable row level security;
revoke all on public.login_attempt_window from public, anon, authenticated;
create index on public.login_attempt_window (expires_at);

create function public.prepare_password_login(p_identifier text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  allowed boolean;
  login_email text;
  window_start timestamptz := clock_timestamp();
begin
  if p_identifier is null or length(p_identifier) > 254 or p_identifier = '' then return null; end if;
  delete from public.login_attempt_window where expires_at <= window_start;
  insert into public.login_attempt_window as attempts (identifier_hash, expires_at, attempts)
    values (encode(sha256(convert_to(p_identifier, 'UTF8')), 'hex'), window_start + interval '5 minutes', 1)
  on conflict (identifier_hash) do update set attempts = attempts.attempts + 1
    where attempts.attempts < 5
  returning true into allowed;
  if allowed is not true then return null; end if;

  select u.email into login_email from public.profiles p join auth.users u on u.id = p.id
   where p.status = 'ACTIVE' and u.email_confirmed_at is not null
     and case when left(p_identifier, 1) = '+' then p.phone = p_identifier else lower(u.email) = p_identifier end;
  return coalesce(login_email, gen_random_uuid()::text || '@invalid.invalid');
end $$;

revoke all on function public.prepare_password_login(text) from public, anon, authenticated;
grant execute on function public.prepare_password_login(text) to service_role;
