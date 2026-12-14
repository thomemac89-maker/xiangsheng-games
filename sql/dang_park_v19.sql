-- v19：园子名 + 全服榜 + 押底口径
-- 相对 v18 的改动：
--   1. 函数创建顺序修正：street 必须在 put 之前（put 内部调用 street）
--   2. ping 版本号 19
--   3. 其余与 v18 一致：name 列、put 带 p_name、street 返回 n/avg、board 带 p_uid + rank
--
-- 注意：加参数必须 drop 旧签名再建，否则 PG 会留下重载，PostgREST 按名匹配会 ambiguous。

alter table xs_dp_park add column if not exists name text;

/* ---------- 1. 街坊：同字号、招牌最接近的十来家 + 全服同字号人数与均值 ---------- */
create or replace function public.xs_dp_park_street_v1(p_uid text, p_lv int, p_sign int, p_n int)
returns json
language plpgsql security definer
as $function$
declare
  v_uid  text := coalesce(nullif(btrim(coalesce(p_uid, '')), ''), '');
  v_lv   int  := least(greatest(coalesce(p_lv, 0), 0), 4);
  v_sign int  := greatest(coalesce(p_sign, 0), 0);
  v_n    int  := least(greatest(coalesce(p_n, 12), 1), 24);
  v_list json;
  v_all  int;
  v_avg  int;
begin
  select count(*), coalesce(round(avg(sign)), 0)::int
    into v_all, v_avg
    from xs_dp_park
   where lv = v_lv
     and ts > now() - interval '30 days';

  select coalesce(json_agg(t.j order by t.d, t.ts desc), '[]'::json) into v_list
    from (
      select json_build_object(
               'uid',    p.uid,
               'nick',   p.nick,
               'name',   p.name,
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

  return json_build_object('ok', true, 'lv', v_lv, 'n', v_all, 'avg', v_avg, 'list', v_list);
end;
$function$;

/* ---------- 2. 上云：园名、招牌、字号、累计净利 ---------- */
drop function if exists public.xs_dp_park_put_v1(text,text,int,int,int,int,int,int,bigint,text);

create or replace function public.xs_dp_park_put_v1(
  p_uid text, p_nick text, p_sign int, p_lv int, p_seats int,
  p_occ int, p_net int, p_nights int, p_total bigint, p_pair text,
  p_name text default null
)
returns json
language plpgsql security definer
as $function$
declare
  v_uid  text := nullif(btrim(coalesce(p_uid, '')), '');
  v_lv   int;
  v_sign int;
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if v_uid is null or length(v_uid) < 4 then
    return json_build_object('ok', false, 'code', 'nouid');
  end if;
  v_lv   := least(greatest(coalesce(p_lv, 0), 0), 4);
  v_sign := least(greatest(coalesce(p_sign, 0), 0), 100000);

  insert into xs_dp_park (uid, nick, name, sign, lv, seats, occ, net, nights, total, pair, ts)
  values (
    v_uid,
    nullif(btrim(coalesce(p_nick, '')), ''),
    left(v_name, 16),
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
    name   = coalesce(excluded.name, xs_dp_park.name),
    sign   = excluded.sign,
    lv     = excluded.lv,
    seats  = excluded.seats,
    occ    = excluded.occ,
    net    = excluded.net,
    nights = excluded.nights,
    total  = excluded.total,
    pair   = excluded.pair,
    ts     = now();

  return xs_dp_park_street_v1(v_uid, v_lv, v_sign, 12);
end;
$function$;

/* ---------- 3. 江湖榜：全服按累计净利，附我的名次 ---------- */
drop function if exists public.xs_dp_park_board_v1(int);

create or replace function public.xs_dp_park_board_v1(p_limit int default 30, p_uid text default null)
returns json
language plpgsql security definer
as $function$
declare
  v_lim  int  := least(greatest(coalesce(p_limit, 30), 1), 100);
  v_uid  text := nullif(btrim(coalesce(p_uid, '')), '');
  v_list json;
  v_me   json;
  v_all  int;
begin
  select count(*) into v_all
    from xs_dp_park
   where ts > now() - interval '30 days';

  select coalesce(json_agg(t.j order by t.rk), '[]'::json) into v_list
    from (
      select row_number() over (order by p.total desc, p.sign desc, p.ts desc) as rk,
             json_build_object(
               'uid', p.uid, 'nick', p.nick, 'name', p.name,
               'sign', p.sign, 'lv', p.lv, 'seats', p.seats,
               'occ', p.occ, 'net', p.net, 'nights', p.nights,
               'total', p.total, 'pair', p.pair,
               'rank', row_number() over (order by p.total desc, p.sign desc, p.ts desc)
             ) as j
        from xs_dp_park p
       where p.ts > now() - interval '30 days'
       order by p.total desc, p.sign desc, p.ts desc
       limit v_lim
    ) t;

  if v_uid is not null then
    select json_build_object(
             'uid', p.uid, 'nick', p.nick, 'name', p.name,
             'sign', p.sign, 'lv', p.lv, 'total', p.total,
             'rank', (select count(*) + 1 from xs_dp_park q
                       where q.ts > now() - interval '30 days'
                         and (q.total > p.total
                              or (q.total = p.total and q.sign > p.sign)))
           )
      into v_me
      from xs_dp_park p
     where p.uid = v_uid;
  end if;

  return json_build_object('ok', true, 'n', v_all, 'list', v_list, 'me', v_me);
end;
$function$;

/* ---------- 4. 探活 ---------- */
create or replace function public.xs_dp_park_ping_v1()
returns json
language sql security definer
as $function$
  select json_build_object('ok', true, 'v', 19)
$function$;
