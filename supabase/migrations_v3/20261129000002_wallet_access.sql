-- Keep the guide's balance RPC while limiting it to the account owner and admins.
create or replace function public.wallet_available(p_guide uuid) returns bigint
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() and
     (public.app_role() is distinct from 'GUIDE' or p_guide is distinct from public.app_uid()) then
    raise exception 'FORBIDDEN';
  end if;
  return coalesce((select balance from public.wallet where guide_id = p_guide), 0)
       - coalesce((select sum(amount) from public.payout_request
                   where guide_id = p_guide and status in ('PENDING', 'APPROVED')), 0);
end $$;
