-- 搭档江湖 · 拾笑园 v23：淤了的人上街（2026-12-15）
-- 园主把人「淤了」（踢出园子）之后，这个人落到全服街市上：别家园子收他便宜些。
-- 一张小表：谁淤的、放到街上什么价、什么时候；谁收走谁删行。
-- 钱仍由客户端扣；表只管「还剩这一个、不会两个号同时收走」。

/* ---------- 表 ---------- */
create table if not exists xs_dp_park_letgo (
  actor text primary key,
  uid   text not null,
  nick  text,
  price int  not null default 0,
  at    timestamptz not null default now()
);
create index if not exists xs_dp_park_letgo_at on xs_dp_park_letgo (at desc);

/* ---------- 淤了：从「谁的角儿」里抹掉，挂到街上 ---------- */
create or replace function public.xs_dp_park_letgo_put_v1(
  p_uid text, p_nick text, p_actor text, p_price int)
returns json
language plpgsql security definer
as $function$
declare
  v_actor text := nullif(btrim(coalesce(p_actor, '')), '');
  v_price int := least(greatest(coalesce(p_price, 0), 100), 2000000);
begin
  if p_uid is null or p_uid = '' or v_actor is null then
    return json_build_object('ok', false, 'code', 'bad');
  end if;
  delete from xs_dp_park_hold where actor = v_actor;
  insert into xs_dp_park_letgo (actor, uid, nick, price, at)
  values (v_actor, p_uid, nullif(p_nick, ''), v_price, now())
  on conflict (actor) do update
    set uid = excluded.uid, nick = excluded.nick, price = excluded.price, at = now();
  return json_build_object('ok', true, 'price', v_price);
end;
$function$;

/* ---------- 街上摆着的：别家放出来的，七天内，最多 40 个 ---------- */
create or replace function public.xs_dp_park_letgo_list_v1(p_uid text)
returns json
language sql security definer
as $function$
  select json_build_object('ok', true, 'list', coalesce((
    select json_agg(json_build_object(
             'actor', actor, 'nick', nick, 'price', price, 'at', at
           ) order by at desc)
      from (
        select actor, uid, nick, price, at
          from xs_dp_park_letgo
         where (p_uid is null or p_uid = '' or uid <> p_uid)
           and at > now() - interval '7 days'
         order by at desc
         limit 40
      ) t
  ), '[]'::json));
$function$;

/* ---------- 收下：锁行删掉，顺手记到自己名下 ---------- */
create or replace function public.xs_dp_park_letgo_take_v1(
  p_uid text, p_nick text, p_actor text)
returns json
language plpgsql security definer
as $function$
declare
  v_actor text := nullif(btrim(coalesce(p_actor, '')), '');
  v_uid   text; v_price int; v_nick text;
begin
  if p_uid is null or p_uid = '' or v_actor is null then
    return json_build_object('ok', false, 'code', 'bad');
  end if;
  select uid, price, nick into v_uid, v_price, v_nick
    from xs_dp_park_letgo where actor = v_actor for update;
  if v_uid is null then return json_build_object('ok', false, 'code', 'gone'); end if;
  if v_uid = p_uid then return json_build_object('ok', false, 'code', 'own'); end if;
  delete from xs_dp_park_letgo where actor = v_actor;
  delete from xs_dp_park_hold where actor = v_actor;
  insert into xs_dp_park_hold (actor, uid, nick, price)
  values (v_actor, p_uid, nullif(p_nick, ''), v_price)
  on conflict (actor) do update
    set uid = excluded.uid, nick = excluded.nick, price = excluded.price, since = now();
  return json_build_object('ok', true, 'price', v_price, 'from', coalesce(v_nick, '同行'));
end;
$function$;
