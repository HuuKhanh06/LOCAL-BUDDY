insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dispute-evidence', 'dispute-evidence', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create function public.can_access_dispute_evidence(p_path text, p_upload boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_uid() is not null and case when p_upload then
    (public.app_role() in ('TOURIST', 'GUIDE')
      and p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$'
      and split_part(p_path, '/', 1) = public.app_uid()::text
      and exists (select 1 from public.booking b
                   where b.id::text = split_part(p_path, '/', 2) and b.status = 'CONFIRMED'
                     and public.app_uid() in (b.tourist_id, b.guide_id)))
  else exists (select 1 from public.complaint_file f
                join public.complaint c on c.id = f.complaint_id
                where f.storage_path = p_path and (public.is_admin() or public.lb_is_party(c.booking_id))) end, false)
$$;

revoke all on function public.can_access_dispute_evidence(text, boolean) from public;
grant execute on function public.can_access_dispute_evidence(text, boolean) to anon, authenticated;

create policy lb_dispute_files_insert on storage.objects for insert to authenticated
with check (bucket_id = 'dispute-evidence' and public.can_access_dispute_evidence(name, true));
create policy lb_dispute_files_select on storage.objects for select to authenticated
using (bucket_id = 'dispute-evidence' and public.can_access_dispute_evidence(name, false));

create policy lb_dispute_files_guard_insert on storage.objects as restrictive for insert to public
with check (case when bucket_id = 'dispute-evidence' then
  case when current_user = 'authenticated' then public.can_access_dispute_evidence(name, true) else false end else true end);
create policy lb_dispute_files_guard_select on storage.objects as restrictive for select to public
using (case when bucket_id = 'dispute-evidence' then
  case when current_user = 'authenticated' then public.can_access_dispute_evidence(name, false) else false end else true end);
create policy lb_dispute_files_guard_update on storage.objects as restrictive for update to public
using (bucket_id <> 'dispute-evidence') with check (bucket_id <> 'dispute-evidence');
create policy lb_dispute_files_guard_delete on storage.objects as restrictive for delete to public
using (bucket_id <> 'dispute-evidence');

create function public.lb_check_dispute_evidence() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.complaint c join storage.objects o
      on o.bucket_id = 'dispute-evidence' and o.name = new.storage_path
     where c.id = new.complaint_id
       and split_part(o.name, '/', 1) = c.filed_by::text
       and split_part(o.name, '/', 2) = c.booking_id::text
  ) then raise exception 'INVALID_DISPUTE_FILE'; end if;
  if exists (select 1 from public.complaint_file f where f.complaint_id = new.complaint_id
              and f.storage_path = new.storage_path and f.id <> new.id)
     or (select count(*) from public.complaint_file f
          where f.complaint_id = new.complaint_id and f.id <> new.id) >= 5
  then raise exception 'INVALID_DISPUTE_FILE'; end if;
  return new;
end $$;

revoke all on function public.lb_check_dispute_evidence() from public, anon, authenticated;
create trigger lb_dispute_evidence_check before insert or update of storage_path, complaint_id
on public.complaint_file for each row execute function public.lb_check_dispute_evidence();
