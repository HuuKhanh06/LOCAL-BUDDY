-- Publish reviews through get_guide_public, which omits booking and tourist IDs.
revoke select on public.review from anon, authenticated;
drop policy public_read on public.review;

create or replace function public.submit_review(p_booking uuid, p_rating int, p_comment text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := lb_require('TOURIST');
  b booking%rowtype;
begin
  select * into b from booking where id = p_booking and tourist_id = v_uid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if b.status <> 'COMPLETED' or b.payment_status <> 'PAID' then raise exception 'INVALID_STATE'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'VALIDATION'; end if;
  if exists (select 1 from review where booking_id = b.id) then raise exception 'REVIEW_EXISTS'; end if;

  -- Serialize reviews for the same guide before reading the new aggregate.
  perform 1 from local_guide where id = b.guide_id for no key update;
  insert into review (booking_id, tourist_id, guide_id, rating, comment)
    values (b.id, v_uid, b.guide_id, p_rating, nullif(trim(p_comment), ''));
  update local_guide g
     set avg_rating = summary.rating, review_count = summary.total
    from (select round(avg(rating), 2) as rating, count(*) as total
            from review where guide_id = b.guide_id) summary
   where g.id = b.guide_id;
end $$;
