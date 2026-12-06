-- Keep retries of the same payout request from reserving the balance twice.
create function public.request_payout_once(
  p_request_id uuid, p_amount bigint, p_bank_name text, p_bank_account text, p_holder text
)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := public.lb_require('GUIDE');
  receipt bigint;
begin
  if p_request_id is null then raise exception 'VALIDATION'; end if;
  perform 1 from public.local_guide where id = actor for update;

  select (result ->> 'payout_id')::bigint into receipt
  from public.idempotency_key
  where key = p_request_id and actor_id = actor and action = 'request_payout';
  if found then return receipt; end if;

  receipt := public.request_payout(p_amount, p_bank_name, p_bank_account, p_holder);
  insert into public.idempotency_key (key, actor_id, action, result)
    values (p_request_id, actor, 'request_payout', jsonb_build_object('payout_id', receipt));
  return receipt;
end $$;

revoke execute on function public.request_payout_once(uuid, bigint, text, text, text) from public, anon, authenticated;
grant execute on function public.request_payout_once(uuid, bigint, text, text, text) to authenticated;
revoke execute on function public.request_payout(bigint, text, text, text) from public, anon, authenticated;
