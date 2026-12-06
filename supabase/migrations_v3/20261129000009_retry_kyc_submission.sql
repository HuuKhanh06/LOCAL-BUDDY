-- Retrying the same uploaded documents must return the same receipt.
create or replace function public.submit_kyc(p_doc_type public.kyc_doc_type, p_paths text[])
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := lb_require('GUIDE');
  v_id bigint;
  v_verified boolean;
  sorted_paths text[];
begin
  if coalesce(array_length(p_paths, 1), 0) = 0 then raise exception 'VALIDATION'; end if;
  select is_verified into v_verified from local_guide where id = v_uid for update;
  if not found then raise exception 'NOT_FOUND'; end if;

  select array_agg(path order by path) into sorted_paths from unnest(p_paths) as path;
  select s.id into v_id
    from kyc_submission s
    where s.guide_id = v_uid and s.doc_type = p_doc_type
      and array(select f.storage_path from kyc_file f where f.submission_id = s.id order by f.storage_path) = sorted_paths
    order by s.id limit 1;
  if found then return v_id; end if;
  if v_verified then raise exception 'INVALID_STATE'; end if;

  insert into kyc_submission (guide_id, doc_type) values (v_uid, p_doc_type) returning id into v_id;
  insert into kyc_file (submission_id, storage_path) select v_id, path from unnest(p_paths) as path;
  update local_guide set kyc_status = 'PENDING' where id = v_uid;
  perform lb_notify_admins('KYC_SUBMITTED', null, jsonb_build_object('submission_id', v_id));
  return v_id;
end $$;
