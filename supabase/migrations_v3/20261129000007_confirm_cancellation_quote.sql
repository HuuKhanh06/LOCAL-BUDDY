-- The authenticated caller confirms what was shown in preview_cancellation.
-- The existing cancellation function remains the source of all financial rules.
create function public.confirm_cancellation(
  p_booking uuid, p_reason text, p_case_code text,
  p_penalty_amount bigint, p_refund_amount bigint
)
returns table (case_code text, penalty_amount bigint, refund_amount bigint)
language plpgsql security definer set search_path = ''
as $$
declare quote record;
begin
  -- The preview locks the booking until the enclosing RPC transaction finishes.
  select * into quote from public.preview_cancellation(p_booking);
  if quote.case_code is distinct from p_case_code
     or quote.penalty_amount is distinct from p_penalty_amount
     or quote.refund_amount is distinct from p_refund_amount then
    raise exception 'CANCELLATION_QUOTE_CHANGED';
  end if;

  return query select * from public.cancel_booking(p_booking, p_reason);
end $$;

revoke execute on function public.cancel_booking(uuid, text) from public, anon, authenticated;
revoke execute on function public.confirm_cancellation(uuid, text, text, bigint, bigint) from public, anon, authenticated;
grant execute on function public.confirm_cancellation(uuid, text, text, bigint, bigint) to authenticated;
