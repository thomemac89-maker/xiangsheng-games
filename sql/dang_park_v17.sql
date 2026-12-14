/* ================================================================
   拾笑园 · 联机街坊 v17
   ----------------------------------------------------------------
   街上的邻居 = 同字号里招牌最接近的其他玩家。
   表里只放"摊子"的公开快照：招牌、字号、座位、最近一夜的上座与净利。
   班子不进云端，钱不进云端 —— 被看见的只有名声和门面。

   执行顺序：先建表 → 先建 street 函数 → 再建 put（put 内部调 street）
   执行完必须：notify pgrst, 'reload schema';
   ================================================================ */

create table if not exists xs_dp_park (
  uid    text primary key,
  nick   text,
  sign   int not null default 0,
  lv     int not null default 0,
  seats  int not null default 40,
  occ    int not null default 0,
  net    int not null default 0,
  nights int not null default 0,
  total  bigint not null default 0,
  pair   text,
  ts     timestamptz not null default now()
);
create index if not exists xs_dp_park_lv on xs_dp_park (lv, sign desc);
create index if not exists xs_dp_park_ts on xs_dp_park (ts);

/* 只读，写入一律走 security definer 的函数 */
revoke insert, update, delete on xs_dp_park from anon;

/* ---------- 这条街：同字号、招牌最接近的 n 家 ---------- */
create or replace function public.xs_dp_park_street_v1(
  p_uid text, p_lv int, p_sign int, p_n int)
returns json
language plpgsql security definer
as $function$
declare
  v_uid  text := coalesce(nullif(btrim(coalesce(p_uid, '')), ''), '');
  v_lv   int  := least(greatest(coalesce(p_lv, 0), 0), 4);
  v_sign int  := greatest(coalesce(p_sign, 0), 0);
  v_n    int  := least(greatest(coalesce(p_n, 7), 1), 12);
  v_list json;
begin
  select coalesce(json_agg(t.j order by t.d, t.ts desc), '[]'::json) into v_list
    from (
      select json_build_object(
               'uid',    p.uid,
               'nick',   p.nick,
               'sign',   p.sign,
               'lv',     p.lv,
               'seats',  p.seats,
               'occ',    p.occ,
               'net',    p.net,
               'nights', p.nights,
               'total',  p.total,
               'pair',   p.pair,
               'at',     p.ts
             ) as j,
             abs(p.sign - v_sign) as d,
             p.ts
        from xs_dp_park p
       where p.lv = v_lv
         and p.uid <> v_uid
         and p.ts > now() - interval '30 days'
       order by abs(p.sign - v_sign) asc, p.ts desc
       limit v_n
    ) t;

  return json_build_object('ok', true, 'lv', v_lv, 'list', v_list);
end;
$function$;

/* ---------- 上传自己的摊子，顺手把这条街捎回去 ---------- */
create or replace function public.xs_dp_park_put_v1(
  p_uid text, p_nick text, p_sign int, p_lv int, p_seats int,
  p_occ int, p_net int, p_nights int, p_total bigint, p_pair text)
returns json
language plpgsql security definer
as $function$
declare
  v_uid  text := nullif(btrim(coalesce(p_uid, '')), '');
  v_lv   int;
  v_sign int;
begin
  if v_uid is null or length(v_uid) < 4 then
    return json_build_object('ok', false, 'code', 'nouid');
  end if;

  v_lv   := least(greatest(coalesce(p_lv, 0), 0), 4);
  v_sign := least(greatest(coalesce(p_sign, 0), 0), 100000);

  insert into xs_dp_park (uid, nick, sign, lv, seats, occ, net, nights, total, pair, ts)
  values (
    v_uid,
    nullif(btrim(coalesce(p_nick, '')), ''),
    v_sign, v_lv,
    least(greatest(coalesce(p_seats, 40), 40), 400),
    least(greatest(coalesce(p_occ, 0), 0), 500),
    least(greatest(coalesce(p_net, -999999), -999999), 999999),
    least(greatest(coalesce(p_nights, 0), 0), 100000),
    coalesce(p_total, 0),
    nullif(btrim(coalesce(p_pair, '')), ''),
    now()
  )
  on conflict (uid) do update set
    nick   = coalesce(excluded.nick, xs_dp_park.nick),
    sign   = excluded.sign,
    lv     = excluded.lv,
    seats  = excluded.seats,
    occ    = excluded.occ,
    net    = excluded.net,
    nights = excluded.nights,
    total  = excluded.total,
    pair   = excluded.pair,
    ts     = now();

  return xs_dp_park_street_v1(v_uid, v_lv, v_sign, 7);
end;
$function$;

/* ---------- 全服园子榜：按字号、再按招牌 ---------- */
create or replace function public.xs_dp_park_board_v1(p_limit int)
returns json
language plpgsql security definer
as $function$
declare
  v_lim  int := least(greatest(coalesce(p_limit, 30), 1), 100);
  v_list json;
begin
  select coalesce(json_agg(t.j order by t.total desc, t.sign desc, t.ts desc), '[]'::json) into v_list
    from (
      select json_build_object(
               'uid', p.uid, 'nick', p.nick, 'sign', p.sign, 'lv', p.lv,
               'seats', p.seats, 'occ', p.occ, 'net', p.net,
               'nights', p.nights, 'total', p.total, 'pair', p.pair, 'at', p.ts
             ) as j,
             p.lv, p.sign, p.total, p.ts
        from xs_dp_park p
       where p.ts > now() - interval '30 days'
       order by p.total desc, p.sign desc, p.ts desc
       limit v_lim
    ) t;
  return json_build_object('ok', true, 'list', v_list);
end;
$function$;

/* ---------- 探活（新函数名，避开旧缓存） ---------- */
create or replace function public.xs_dp_park_ping_v1()
returns json
language sql security definer
as $function$
  select json_build_object('ok', true, 'v', 17);
$function$;
