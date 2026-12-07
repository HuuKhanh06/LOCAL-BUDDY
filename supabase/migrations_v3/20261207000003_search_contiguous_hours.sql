create or replace function public.search_guides(p_q text default null, p_langs int[] default null, p_areas int[] default null,
  p_skills int[] default null, p_min_rating numeric default null, p_price_min bigint default null, p_price_max bigint default null,
  p_date date default null, p_hour int default null, p_hours int default 1, p_sort text default 'rating',
  p_page int default 1, p_page_size int default 12)
returns table (id uuid, slug text, full_name text, headline text, portrait_url text, hourly_rate bigint,
               avg_rating numeric, review_count int, languages text[], areas text[], total_count bigint)
language sql stable security definer set search_path = public as $$
  with base as (
    select g.id, g.slug, p.full_name, g.headline, g.portrait_url, g.hourly_rate, g.avg_rating, g.review_count
      from local_guide g join profiles p on p.id = g.id
     where g.is_verified and p.status = 'ACTIVE' and g.hourly_rate is not null
       and (p_q is null or lb_unaccent(p.full_name || ' ' || coalesce(g.headline, '') || ' ' || coalesce(g.bio, '')) like '%' || lb_unaccent(p_q) || '%')
       and (p_langs is null or exists (select 1 from guide_ngon_ngu x where x.guide_id = g.id and x.ngon_ngu_id = any(p_langs)))
       and (p_areas is null or exists (select 1 from guide_khu_vuc x where x.guide_id = g.id and x.khu_vuc_id = any(p_areas)))
       and (p_skills is null or exists (select 1 from guide_chuyen_mon x where x.guide_id = g.id and x.chuyen_mon_id = any(p_skills)))
       and (p_min_rating is null or coalesce(g.avg_rating, 0) >= p_min_rating)
       and (p_price_min is null or g.hourly_rate >= p_price_min)
       and (p_price_max is null or g.hourly_rate <= p_price_max)
       and ((p_date is null and p_hour is null and coalesce(p_hours, 1) <= 1) or exists (
         select 1 from availability_slot first_slot
          where first_slot.guide_id = g.id and first_slot.state = 'AVAILABLE'
            and first_slot.start_at >= now() + interval '26 hours'
            and first_slot.start_at < now() + interval '35 days'
            and (p_date is null or (first_slot.start_at at time zone 'Asia/Ho_Chi_Minh')::date = p_date)
            and (p_hour is null or extract(hour from first_slot.start_at at time zone 'Asia/Ho_Chi_Minh') = p_hour)
            and (select count(*) from availability_slot s
                  where s.guide_id = g.id and s.state = 'AVAILABLE'
                    and s.start_at >= first_slot.start_at
                    and s.start_at < first_slot.start_at + make_interval(hours => greatest(coalesce(p_hours, 1), 1))
                ) = greatest(coalesce(p_hours, 1), 1)
       ))
  )
  select b.id, b.slug, b.full_name, b.headline, b.portrait_url, b.hourly_rate, b.avg_rating, b.review_count,
    array(select n.code from guide_ngon_ngu x join ngon_ngu n on n.id = x.ngon_ngu_id where x.guide_id = b.id order by n.id),
    array(select k.name_vi from guide_khu_vuc x join khu_vuc k on k.id = x.khu_vuc_id where x.guide_id = b.id order by k.id),
    count(*) over ()
  from base b
  order by case when p_sort = 'price_asc' then b.hourly_rate end asc nulls last,
           case when p_sort = 'price_desc' then b.hourly_rate end desc nulls last,
           b.avg_rating desc nulls last, b.review_count desc, b.full_name
  limit least(greatest(coalesce(p_page_size, 12), 1), 50) offset (greatest(coalesce(p_page, 1), 1) - 1) * least(greatest(coalesce(p_page_size, 12), 1), 50)
$$;
