-- KYC downloads use short-lived URLs authorized by the database.
-- Signed URLs and object paths are never stored in the audit table.
create table public.kyc_file_access_log (
  id bigint generated always as identity primary key,
  file_id bigint not null,
  actor_id uuid not null,
  authorized_at timestamptz not null default now()
);

alter table public.kyc_file_access_log enable row level security;
revoke all on public.kyc_file_access_log from public, anon, authenticated;
grant select on public.kyc_file_access_log to service_role;

alter policy lb_kyc_read_guard on storage.objects
using (bucket_id <> 'kyc-documents');
drop policy lb_kyc_read on storage.objects;

create function public.authorize_kyc_file_link(p_file_id bigint) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := public.app_uid();
  object_path text;
begin
  if actor is null then return null; end if;

  select f.storage_path into object_path
    from public.kyc_file f
    join public.kyc_submission s on s.id = f.submission_id
    where f.id = p_file_id
      and (s.guide_id = actor or public.is_admin())
      and split_part(f.storage_path, '/', 1) = s.guide_id::text
      and exists (
        select 1 from storage.objects o
        where o.bucket_id = 'kyc-documents' and o.name = f.storage_path
      );
  if not found then return null; end if;

  insert into public.kyc_file_access_log (file_id, actor_id) values (p_file_id, actor);
  return object_path;
end $$;

revoke execute on function public.authorize_kyc_file_link(bigint) from public, anon, authenticated;
grant execute on function public.authorize_kyc_file_link(bigint) to authenticated;
