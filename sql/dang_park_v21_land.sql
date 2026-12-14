/* ================================================================
   拾笑园 · 地市 v21（2026-12-14）
   ----------------------------------------------------------------
   一块地（场地）在本地存档里：等级、招牌、座位、设施、水牌。
   服务端只做撮合与防重，不碰钱（钱是本地存档）：

     · 一块地同一时刻只能挂一次：挂出去就从卖家手上交出来，不能再开锣
     · 买家可以按价直接买，也可以出个价；卖家应了价，那块地先"定"给他，
       等他回来付款（不到账就不交地，也不记账）
     · 成交时把场地快照塞进买家信箱，买家来取地时写出场子
     · 卖家那笔钱走 xs_dp_park_news（和让台费同一条道，进园子就到账）

   执行完必须：notify pgrst, 'reload schema';
   ================================================================ */

/* ---------- 表 ---------- */
create table if not exists xs_dp_park_land (
  key        text primary key,              -- uid:land_id
  uid        text not null,
  nick       text,
  land_id    text not null,
  title      text not null,
  price      int  not null,
  floor      int  not null default 0,       -- 卖家底价，不公示
  spot       jsonb not null,                -- 场地快照（不含班子）
  state      text not null default 'open',  -- open | deal
  deal_uid   text,
  deal_price int,
  at         timestamptz not null default now()
);
create index if not exists xs_dp_park_land_uid on xs_dp_park_land (uid);

create table if not exists xs_dp_park_lo (
  id    bigserial primary key,
  key   text not null,
  uid   text not null,
  nick  text,
  price int  not null,
  state text not null default 'open',       -- open | accepted | refused | done
  at    timestamptz not null default now()
);
create unique index if not exists xs_dp_park_lo_one on xs_dp_park_lo (key, uid);
create index if not exists xs_dp_park_lo_key on xs_dp_park_lo (key);

create table if not exists xs_dp_park_lbox (
  id    bigserial primary key,
  uid   text not null,
  title text not null,
  price int  not null,
  spot  jsonb not null,
  at    timestamptz not null default now()
);
create index if not exists xs_dp_park_lbox_uid on xs_dp_park_lbox (uid);

/* ---------- 挂牌 ---------- */
create or replace function public.xs_dp_park_land_put_v1(
  p_uid text, p_nick text, p_land_id text, p_title text,
  p_price int, p_floor int, p_spot jsonb)
returns json
language plpgsql security definer
as $function$
declare
  v_uid  text := nullif(btrim(coalesce(p_uid, '')), '');
  v_lid  text := nullif(btrim(coalesce(p_land_id, '')), '');
  v_key  text;
  v_price int := least(greatest(coalesce(p_price, 0), 100), 2000000);
  v_floor int := least(greatest(coalesce(p_floor, 0), 0), 2000000);
  v_n    int;
begin
  if v_uid is null or v_lid is null or p_spot is null then
    return json_build_object('ok', false, 'code', 'bad');
  end if;
  v_key := v_uid || ':' || v_lid;

  select count(*) into v_n from xs_dp_park_land where uid = v_uid and key <> v_key;
  if v_n >= 3 then return json_build_object('ok', false, 'code', 'full'); end if;

  insert into xs_dp_park_land (key, uid, nick, land_id, title, price, floor, spot, state, at)
  values (v_key, v_uid, nullif(p_nick, ''), v_lid,
          coalesce(nullif(btrim(coalesce(p_title, '')), ''), '一块地'),
          v_price, least(v_floor, v_price), p_spot, 'open', now())
  on conflict (key) do update
    set price = excluded.price, floor = least(excluded.floor, excluded.price),
        title = excluded.title, spot = excluded.spot, nick = excluded.nick,
        state = 'open', deal_uid = null, deal_price = null, at = now();

  /* 之前对这个地出的价，重挂之后一律作废，别让人拿着旧价来买 */
  update xs_dp_park_lo set state = 'done' where key = v_key and state in ('open', 'accepted');

  return json_build_object('ok', true, 'key', v_key, 'price', v_price);
end;
$function$;

/* ---------- 下架：把地拿回来（服务端把快照退给你） ---------- */
create or replace function public.xs_dp_park_land_pull_v1(p_uid text, p_key text)
returns json
language plpgsql security definer
as $function$
declare
  v_uid text := nullif(btrim(coalesce(p_uid, '')), '');
  v_spot jsonb; v_title text;
begin
  if v_uid is null or p_key is null then
    return json_build_object('ok', false, 'code', 'bad');
  end if;

  delete from xs_dp_park_land where key = p_key and uid = v_uid
   returning spot, title into v_spot, v_title;

  if v_spot is null then return json_build_object('ok', false, 'code', 'gone'); end if;

  update xs_dp_park_lo set state = 'done' where key = p_key and state in ('open', 'accepted');

  return json_build_object('ok', true, 'spot', v_spot, 'title', v_title);
end;
$function$;

/* ---------- 出价（买家） ---------- */
create or replace function public.xs_dp_park_land_offer_v1(
  p_uid text, p_nick text, p_key text, p_price int)
returns json
language plpgsql security definer
as $function$
declare
  v_uid text := nullif(btrim(coalesce(p_uid, '')), '');
  v_owner text; v_state text;
  v_price int := least(greatest(coalesce(p_price, 0), 100), 2000000);
begin
  if v_uid is null or p_key is null then
    return json_build_object('ok', false, 'code', 'bad');
  end if;

  select uid, state into v_owner, v_state from xs_dp_park_land where key = p_key;
  if v_owner is null then return json_build_object('ok', false, 'code', 'gone'); end if;
  if v_owner = v_uid then return json_build_object('ok', false, 'code', 'own'); end if;
  if v_state <> 'open' then return json_build_object('ok', false, 'code', 'locked'); end if;

  insert into xs_dp_park_lo (key, uid, nick, price, state, at)
  values (p_key, v_uid, nullif(p_nick, ''), v_price, 'open', now())
  on conflict (key, uid) do update
    set price = excluded.price, state = 'open', nick = excluded.nick, at = now();

  return json_build_object('ok', true, 'price', v_price);
end;
$function$;

/* ---------- 撤价（买家自己收回出价） ---------- */
create or replace function public.xs_dp_park_land_drop_v1(p_uid text, p_key text)
returns json
language plpgsql security definer
as $function$
declare
  v_uid text := nullif(btrim(coalesce(p_uid, '')), '');
  v_state text;
begin
  if v_uid is null or p_key is null then return json_build_object('ok', false, 'code', 'bad'); end if;

  select state into v_state from xs_dp_park_lo where key = p_key and uid = v_uid;
  if v_state is null then return json_build_object('ok', false, 'code', 'gone'); end if;
  /* 卖家已经应了价，这时候撤就太赖了：只能去付 */
  if v_state = 'accepted' then return json_build_object('ok', false, 'code', 'taken'); end if;

  delete from xs_dp_park_lo where key = p_key and uid = v_uid;
  return json_build_object('ok', true);
end;
$function$;

/* ---------- 应价（卖家）：先把地定给他，等他来付 ---------- */
create or replace function public.xs_dp_park_land_take_v1(p_uid text, p_id bigint)
returns json
language plpgsql security definer
as $function$
declare
  v_uid text := nullif(btrim(coalesce(p_uid, '')), '');
  v_key text; v_buyer text; v_price int; v_nick text; v_state text;
begin
  if v_uid is null or p_id is null then return json_build_object('ok', false, 'code', 'bad'); end if;

  select key, uid, price, nick, state into v_key, v_buyer, v_price, v_nick, v_state
    from xs_dp_park_lo where id = p_id for update;

  if v_key is null then return json_build_object('ok', false, 'code', 'gone'); end if;
  if v_state <> 'open' then return json_build_object('ok', false, 'code', 'stale'); end if;

  update xs_dp_park_land
     set state = 'deal', deal_uid = v_buyer, deal_price = v_price
   where key = v_key and uid = v_uid and state = 'open';
  if not found then return json_build_object('ok', false, 'code', 'gone'); end if;

  update xs_dp_park_lo
     set state = case when id = p_id then 'accepted' else 'refused' end
   where key = v_key and state = 'open';

  return json_build_object('ok', true, 'price', v_price,
    'nick', coalesce(v_nick, '同行'), 'key', v_key);
end;
$function$;

/* ---------- 回绝（卖家） ---------- */
create or replace function public.xs_dp_park_land_deny_v1(p_uid text, p_id bigint)
returns json
language plpgsql security definer
as $function$
declare
  v_uid text := nullif(btrim(coalesce(p_uid, '')), '');
  v_key text;
begin
  if v_uid is null or p_id is null then return json_build_object('ok', false, 'code', 'bad'); end if;

  select l.key into v_key
    from xs_dp_park_lo o join xs_dp_park_land l on l.key = o.key
   where o.id = p_id and l.uid = v_uid;
  if v_key is null then return json_build_object('ok', false, 'code', 'gone'); end if;

  update xs_dp_park_lo set state = 'refused' where id = p_id and state = 'open';
  return json_build_object('ok', true);
end;
$function$;

/* ---------- 买 / 付款：地进买家信箱，钱记到卖家账上 ---------- */
create or replace function public.xs_dp_park_land_buy_v1(
  p_uid text, p_nick text, p_key text)
returns json
language plpgsql security definer
as $function$
declare
  v_uid text := nullif(btrim(coalesce(p_uid, '')), '');
  v_owner text; v_state text; v_deal text; v_price int;
  v_list int; v_title text; v_spot jsonb; v_nick text;
  v_pay int;
begin
  if v_uid is null or p_key is null then return json_build_object('ok', false, 'code', 'bad'); end if;

  select uid, state, deal_uid, price, deal_price, title, spot, nick
    into v_owner, v_state, v_deal, v_price, v_pay, v_title, v_spot, v_nick
    from xs_dp_park_land where key = p_key for update;

  if v_owner is null then return json_build_object('ok', false, 'code', 'gone'); end if;
  if v_owner = v_uid then return json_build_object('ok', false, 'code', 'own'); end if;

  if v_state = 'deal' then
    if v_deal is distinct from v_uid then
      return json_build_object('ok', false, 'code', 'locked');
    end if;
    v_list := coalesce(v_pay, v_price);
  else
    v_list := v_price;
  end if;

  insert into xs_dp_park_lbox (uid, title, price, spot)
  values (v_uid, v_title, v_list, v_spot);

  delete from xs_dp_park_land where key = p_key;
  update xs_dp_park_lo set state = 'done' where key = p_key;

  insert into xs_dp_park_news (uid, txt, amt)
  values (v_owner,
          coalesce(nullif(p_nick, ''), '同行') || ' 花 ' || v_list || ' 洋收了你的「' || v_title || '」',
          v_list);

  /* 也会合到全服累计上（榜单与净利一起动） */
  update xs_dp_park set total = coalesce(total, 0) + v_list where uid = v_owner;

  return json_build_object('ok', true, 'price', v_list, 'title', v_title);
end;
$function$;

/* ---------- 地市页：一次拉全 ---------- */
create or replace function public.xs_dp_park_land_page_v1(p_uid text)
returns json
language plpgsql security definer
as $function$
declare
  v_uid text := nullif(btrim(coalesce(p_uid, '')), '');
  v_list json; v_mine json; v_got json; v_offers json; v_deals json; v_box json;
begin
  if v_uid is null then return json_build_object('ok', false, 'code', 'bad'); end if;

  select coalesce(json_agg(json_build_object(
           'key', key, 'nick', nick, 'title', title, 'price', price,
           'spot', spot - 'lineup', 'at', at) order by price asc), '[]'::json)
    into v_list
    from (select * from xs_dp_park_land
           where state = 'open' and uid <> v_uid order by at desc limit 40) t;

  select coalesce(json_agg(json_build_object(
           'key', key, 'land_id', land_id, 'title', title, 'price', price,
           'floor', floor, 'state', state, 'deal_price', deal_price, 'at', at)
           order by at desc), '[]'::json)
    into v_mine
    from xs_dp_park_land where uid = v_uid;

  select coalesce(json_agg(json_build_object(
           'id', o.id, 'key', o.key, 'title', l.title, 'nick', o.nick,
           'price', o.price, 'at', o.at) order by o.price desc), '[]'::json)
    into v_got
    from xs_dp_park_lo o join xs_dp_park_land l on l.key = o.key
   where l.uid = v_uid and o.state = 'open';

  select coalesce(json_agg(json_build_object(
           'id', o.id, 'key', o.key, 'title', l.title, 'nick', l.nick,
           'price', o.price, 'ask', l.price, 'state', o.state, 'lstate', l.state,
           'at', o.at) order by o.at desc), '[]'::json)
    into v_offers
    from xs_dp_park_lo o join xs_dp_park_land l on l.key = o.key
   where o.uid = v_uid;

  select coalesce(json_agg(json_build_object(
           'key', key, 'title', title, 'price', deal_price, 'nick', nick)
           order by at desc), '[]'::json)
    into v_deals
    from xs_dp_park_land where state = 'deal' and deal_uid = v_uid;

  select coalesce(json_agg(json_build_object(
           'id', id, 'title', title, 'price', price, 'spot', spot, 'at', at)
           order by id), '[]'::json)
    into v_box
    from xs_dp_park_lbox where uid = v_uid;

  return json_build_object('ok', true, 'v', 21,
    'list', v_list, 'mine', v_mine, 'got', v_got,
    'offers', v_offers, 'deals', v_deals, 'box', v_box);
end;
$function$;

/* ---------- 取地：把信箱里那块地落进本地存档 ---------- */
create or replace function public.xs_dp_park_land_claim_v1(p_uid text, p_id bigint)
returns json
language plpgsql security definer
as $function$
declare
  v_uid text := nullif(btrim(coalesce(p_uid, '')), '');
  v_spot jsonb; v_title text; v_price int;
begin
  if v_uid is null or p_id is null then return json_build_object('ok', false, 'code', 'bad'); end if;

  delete from xs_dp_park_lbox where id = p_id and uid = v_uid
   returning spot, title, price into v_spot, v_title, v_price;

  if v_spot is null then return json_build_object('ok', false, 'code', 'gone'); end if;

  return json_build_object('ok', true, 'spot', v_spot, 'title', v_title, 'price', v_price);
end;
$function$;

/* 表不外露，只走 rpc */
revoke all on xs_dp_park_land from anon, authenticated;
revoke all on xs_dp_park_lo from anon, authenticated;
revoke all on xs_dp_park_lbox from anon, authenticated;

create or replace function public.xs_dp_ping_v1()
returns json
language sql security definer
as $function$
  select json_build_object('ok', true, 'v', 21);
$function$;
