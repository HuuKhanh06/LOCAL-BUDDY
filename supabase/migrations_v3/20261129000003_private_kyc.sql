-- Supabase-only migration. Preserve existing objects and close their public URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kyc-documents', 'kyc-documents', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Restrictive policies also apply when an older permissive Storage policy exists.
create policy lb_kyc_read_guard on storage.objects as restrictive for select to public
using (bucket_id <> 'kyc-documents' or (
  public.is_admin() or (public.app_role() = 'GUIDE' and split_part(name, '/', 1) = public.app_uid()::text)
));

create policy lb_kyc_insert_guard on storage.objects as restrictive for insert to public
with check (bucket_id <> 'kyc-documents' or (
  public.app_role() = 'GUIDE' and split_part(name, '/', 1) = public.app_uid()::text
));

create policy lb_kyc_no_replace on storage.objects as restrictive for update to public
using (bucket_id <> 'kyc-documents') with check (bucket_id <> 'kyc-documents');

create policy lb_kyc_no_delete on storage.objects as restrictive for delete to public
using (bucket_id <> 'kyc-documents');

create policy lb_kyc_read on storage.objects for select to authenticated
using (bucket_id = 'kyc-documents');

create policy lb_kyc_upload on storage.objects for insert to authenticated
with check (bucket_id = 'kyc-documents');

create or replace function public.lb_check_kyc_storage_path() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid;
begin
  select guide_id into owner_id from public.kyc_submission where id = new.submission_id;
  if split_part(new.storage_path, '/', 1) is distinct from owner_id::text
     or not exists (select 1 from storage.objects
                     where bucket_id = 'kyc-documents' and name = new.storage_path) then
    raise exception 'INVALID_KYC_PATH';
  end if;
  return new;
end $$;

revoke execute on function public.lb_check_kyc_storage_path() from public, anon, authenticated;
create trigger lb_kyc_file_storage_check before insert or update of storage_path, submission_id
on public.kyc_file for each row execute function public.lb_check_kyc_storage_path();
