/* ================================================================
   搭档江湖 · 三个榜 v22
   ----------------------------------------------------------------
   1) xs_dp_park 加 lands（手上有几块地）
   2) put 带上 lands（加参数：先 drop 旧签名）
   3) board_v2：kind = 'money' 按累计净利 / 'land' 按地块数
   执行完必须：notify pgrst, 'reload schema';
   ================================================================ */

alter table xs_dp_park add column if not exists lands int not null default 1;

drop function if exists public.xs_dp_park_put_v1(text,text,int,int,int,int,int,int,bigint,text,text);

create or replace function public.xs_dp_park_put_v1(
  p_uid text, p_nick text, p_sign int, p_lv int, p_seats int,
  p_occ int, p_net int, p_nights int, p_total bigint, p_pair text,
  p_name text default null, p_lands int default 1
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

  insert into xs_dp_park (uid, nick, name, sign, lv, seats, occ, net, nights, total, pair, lands, ts)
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
    least(greatest(coalesce(p_lands, 1), 1), 99),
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
    lands  = excluded.lands,
    ts     = now();

  return json_build_object('ok', true, 'lands', least(greatest(coalesce(p_lands, 1), 1), 99));
end;
$function$;

/* ---------- 榜：一个函数两种排法 ---------- */
create or replace function public.xs_dp_park_board_v2(
  p_kind text default 'money', p_limit int default 30, p_uid text default null)
returns json
language plpgsql security definer
as $function$
declare
  v_lim  int  := least(greatest(coalesce(p_limit, 30), 1), 100);
  v_uid  text := nullif(btrim(coalesce(p_uid, '')), '');
  v_kind text := lower(btrim(coalesce(p_kind, 'money')));
  v_list json;
  v_me   json;
  v_all  int;
  v_rk   int;
begin
  if v_kind not in ('money', 'land') then v_kind := 'money'; end if;

  select count(*) into v_all
    from xs_dp_park
   where ts > now() - interval '30 days';

  if v_kind = 'land' then
    select coalesce(json_agg(t.j order by t.rk), '[]'::json) into v_list
      from (
        select row_number() over (order by p.lands desc, p.total desc, p.sign desc, p.ts desc) as rk,
               json_build_object(
                 'uid', p.uid, 'nick', p.nick, 'name', p.name,
                 'sign', p.sign, 'lv', p.lv, 'seats', p.seats,
                 'total', p.total, 'lands', p.lands, 'nights', p.nights,
                 'rank', row_number() over (order by p.lands desc, p.total desc, p.sign desc, p.ts desc)
               ) as j
          from xs_dp_park p
         where p.ts > now() - interval '30 days'
         order by p.lands desc, p.total desc, p.sign desc, p.ts desc
         limit v_lim
      ) t;
  else
    select coalesce(json_agg(t.j order by t.rk), '[]'::json) into v_list
      from (
        select row_number() over (order by p.total desc, p.sign desc, p.ts desc) as rk,
               json_build_object(
                 'uid', p.uid, 'nick', p.nick, 'name', p.name,
                 'sign', p.sign, 'lv', p.lv, 'seats', p.seats,
                 'total', p.total, 'lands', p.lands, 'nights', p.nights,
                 'rank', row_number() over (order by p.total desc, p.sign desc, p.ts desc)
               ) as j
          from xs_dp_park p
         where p.ts > now() - interval '30 days'
         order by p.total desc, p.sign desc, p.ts desc
         limit v_lim
      ) t;
  end if;

  if v_uid is not null then
    select case when v_kind = 'land'
             then (select count(*) + 1 from xs_dp_park q
                    where q.ts > now() - interval '30 days'
                      and (q.lands > p.lands
                           or (q.lands = p.lands and q.total > p.total)
                           or (q.lands = p.lands and q.total = p.total and q.sign > p.sign)))
             else (select count(*) + 1 from xs_dp_park q
                    where q.ts > now() - interval '30 days'
                      and (q.total > p.total
                           or (q.total = p.total and q.sign > p.sign))) end
      into v_rk
      from xs_dp_park p where p.uid = v_uid;

    select json_build_object(
             'uid', p.uid, 'nick', p.nick, 'name', p.name,
             'sign', p.sign, 'lv', p.lv, 'total', p.total, 'lands', p.lands,
             'rank', v_rk, 'n', v_all
           )
      into v_me
      from xs_dp_park p where p.uid = v_uid;

    if v_me is null then
      v_me := json_build_object('uid', v_uid, 'name', null, 'total', 0, 'lands', 1,
                                'rank', 0, 'n', v_all);
    end if;
  end if;

  return json_build_object('ok', true, 'v', 22, 'kind', v_kind,
    'n', v_all, 'list', v_list, 'me', v_me);
end;
$function$;

revoke all on function public.xs_dp_park_put_v1(text,text,int,int,int,int,int,int,bigint,text,text,int) from anon, authenticated;
revoke all on function public.xs_dp_park_board_v2(text,int,text) from anon, authenticated;

notify pgrst, 'reload schema';
