-- 搭档江湖 · 榜单 v12.1
-- 榜只发前 N 名，但要把「我自己第几」单独带回来：
-- 玩家点开榜先找自己的名字，找不到就以为没上榜。返回 me = {n, rk} 或 null。

create or replace function public.xs_dp_rank_v1(p_uid text, p_limit integer)
returns json
language plpgsql security definer
as $function$
declare
  v_lim   int  := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_me    text := coalesce(p_uid, '');
  v_list  json;
  v_meRow json;
begin
  with r as (
    select uid, max(nick) as nick, count(*)::int as n, max(at) as last_at
      from xs_dp_done
     group by uid
  ), ranked as (
    select r.*, row_number() over (order by r.n desc, r.last_at) as rk
      from r
  )
  select coalesce(json_agg(json_build_object('uid', x.uid, 'nick', x.nick, 'n', x.n, 'rk', x.rk)
                           order by x.rk), '[]'::json)
    into v_list
    from ranked x
   where x.rk <= v_lim;

  select json_build_object('n', x.n, 'rk', x.rk)
    into v_meRow
    from (
      select uid, count(*)::int as n,
             row_number() over (order by count(*) desc, max(at)) as rk
        from xs_dp_done
       group by uid
    ) x
   where x.uid = v_me;

  return json_build_object('ok', true, 'list', v_list, 'me', v_meRow);
end;
$function$;

create or replace function public.xs_dp_ping_v1()
returns json
language sql security definer
as $function$
  select json_build_object('ok', true, 'v', 121);
$function$;
