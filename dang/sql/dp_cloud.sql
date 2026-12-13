-- 搭档江湖 · 云端换卡（台口占用 / 换卡台 / 整卡归档）
-- 在 WorkBuddy 云服务「数据库 → SQL」里整段执行一次即可（幂等，可重复跑）。
-- 执行后前端 cloud.js 里的 key 填上该应用的 publishableKey，云端模式即生效。

/* ---------------- 表 ---------------- */

-- 台口：一个台口全服只能开一次，记下开出的是哪一面
create table if not exists xs_dp_pools (
  cid   text primary key,
  side  text not null check (side in ('a','b')),
  uid   text not null,
  nick  text,
  at    timestamptz not null default now()
);

-- 换卡台：一张挂单 = 我手上的一面的「出让意愿」
create table if not exists xs_dp_trades (
  id          bigserial primary key,
  cid         text not null,
  side        text not null check (side in ('a','b')),
  uid         text not null,
  nick        text,
  status      text not null default 'open' check (status in ('open','done','void')),
  paired_id   bigint,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists ix_dp_tr_lookup on xs_dp_trades (cid, side, status);
-- 同一个人同一张卡的同一面，同时只能有一张未成交挂单
create unique index if not exists ux_dp_tr_open
  on xs_dp_trades (cid, side, uid) where status = 'open';

-- 整卡归档：谁已经合璧了哪张
create table if not exists xs_dp_done (
  cid   text not null,
  uid   text not null,
  other text,
  at    timestamptz not null default now(),
  primary key (cid, uid)
);

/* ---------------- 探活 ---------------- */
create or replace function xs_dp_ping_v1()
returns json language sql security definer as $$
  select json_build_object('ok', true, 'v', 1)::json;
$$;

/* ---------------- 开台口（原子占位） ---------------- */
-- 返回 {ok:true, side:'a'|'b'} / {ok:false, code:'taken'} / 若本人已开过则返回原面
create or replace function xs_dp_draw_v1(p_uid text, p_nick text, p_cid text)
returns json language plpgsql security definer as $$
declare
  v_side text;
  v_own  record;
begin
  if p_uid is null or p_uid = '' or p_cid is null or p_cid = '' then
    return json_build_object('ok', false, 'code', 'bad');
  end if;

  insert into xs_dp_pools (cid, side, uid, nick)
  values (p_cid, case when random() < 0.5 then 'a' else 'b' end, p_uid, p_nick)
  on conflict (cid) do nothing
  returning side into v_side;

  if v_side is not null then
    return json_build_object('ok', true, 'side', v_side);
  end if;

  -- 已被占：若是本人之前开的，视作幂等成功
  select side, uid into v_own.side, v_own.uid from xs_dp_pools where cid = p_cid;
  if v_own.uid = p_uid then
    return json_build_object('ok', true, 'side', v_own.side, 'again', true);
  end if;

  return json_build_object('ok', false, 'code', 'taken');
end;
$$;

/* ---------------- 上台挂单 + 自动配对 ---------------- */
-- 返回 {ok:true, matched:false}
--    / {ok:true, matched:true, other_nick:'xxx'}
--    / {ok:false, code:'no_side'|'done'|'bad'}
create or replace function xs_dp_offer_v1(p_uid text, p_nick text, p_cid text, p_side text)
returns json language plpgsql security definer as $$
declare
  v_pool   record;
  v_mine   bigint;
  v_other  record;
begin
  if p_uid is null or p_uid = '' or p_cid is null or p_cid = '' or p_side not in ('a','b') then
    return json_build_object('ok', false, 'code', 'bad');
  end if;

  -- 必须真的开过这个台口、且开出的正是这一面
  select side, uid into v_pool.side, v_pool.uid from xs_dp_pools where cid = p_cid;
  if v_pool.uid is null or v_pool.uid <> p_uid or v_pool.side <> p_side then
    return json_build_object('ok', false, 'code', 'no_side');
  end if;

  if exists (select 1 from xs_dp_done where cid = p_cid and uid = p_uid) then
    return json_build_object('ok', false, 'code', 'done');
  end if;

  -- 上台（同一面重复挂单视为幂等）
  insert into xs_dp_trades (cid, side, uid, nick)
  values (p_cid, p_side, p_uid, p_nick)
  on conflict do nothing;

  select id into v_mine from xs_dp_trades
   where cid = p_cid and side = p_side and uid = p_uid and status = 'open'
   limit 1;

  -- 找对面：同卡、反面的 open 单，且不是自己
  select id, uid, nick into v_other
    from xs_dp_trades
   where cid = p_cid
     and side = case when p_side = 'a' then 'b' else 'a' end
     and status = 'open'
     and uid <> p_uid
   order by created_at
   limit 1
   for update;

  if v_other.id is null then
    return json_build_object('ok', true, 'matched', false);
  end if;

  -- 成交：两张单一起置 done，双方各记一张整卡
  update xs_dp_trades
     set status = 'done', paired_id = v_other.id, updated_at = now()
   where id = v_mine;

  update xs_dp_trades
     set status = 'done', paired_id = v_mine, updated_at = now()
   where id = v_other.id;

  insert into xs_dp_done (cid, uid, other) values (p_cid, p_uid, v_other.nick)
    on conflict (cid, uid) do nothing;
  insert into xs_dp_done (cid, uid, other) values (p_cid, v_other.uid, p_nick)
    on conflict (cid, uid) do nothing;

  -- 这一对成交后，把该卡其余仍在台上的单全部作废，防止一卡多换
  update xs_dp_trades
     set status = 'void', updated_at = now()
   where cid = p_cid and status = 'open';

  return json_build_object('ok', true, 'matched', true, 'other_nick', coalesce(v_other.nick, '某人'));
end;
$$;

/* ---------------- 撤回挂单 ---------------- */
create or replace function xs_dp_cancel_v1(p_uid text, p_cid text, p_side text)
returns json language plpgsql security definer as $$
begin
  update xs_dp_trades
     set status = 'void', updated_at = now()
   where cid = p_cid and side = p_side and uid = p_uid and status = 'open';
  return json_build_object('ok', true);
end;
$$;

/* ---------------- 我的挂单与已得整卡 ---------------- */
create or replace function xs_dp_mine_v1(p_uid text)
returns json language plpgsql security definer as $$
declare r json;
begin
  select json_build_object(
    'ok', true,
    'mine', coalesce((
      select json_agg(json_build_object('cid', cid, 'side', side, 'at', created_at) order by created_at desc)
        from xs_dp_trades where uid = p_uid and status = 'open'
    ), '[]'::json),
    'done', coalesce((
      select json_agg(json_build_object('cid', cid, 'other', other, 'at', at) order by at desc)
        from xs_dp_done where uid = p_uid
    ), '[]'::json)
  ) into r;
  return r;
end;
$$;

/* ---------------- 换卡台上的单 / 全服台口 ---------------- */
-- p_g: '' = 全部，'p' 搭档 / 'a' 人物 / 'w' 作品
create or replace function xs_dp_board_v1(p_uid text, p_g text, p_offset int, p_limit int)
returns json language plpgsql security definer as $$
declare
  v_g      text := coalesce(nullif(p_g, ''), '');
  v_off    int  := greatest(coalesce(p_offset, 0), 0);
  v_lim    int  := least(greatest(coalesce(p_limit, 60), 1), 120);
  v_open   json;
  v_pools  json;
begin
  select coalesce(json_agg(t order by t.created_at), '[]'::json) into v_open from (
    select id, cid, side, nick, created_at
      from xs_dp_trades
     where status = 'open'
       and uid <> coalesce(p_uid, '')
       and (v_g = '' or left(cid, 1) = v_g)
     order by created_at desc
     limit v_lim offset v_off
  ) t;

  select coalesce(json_agg(p), '[]'::json) into v_pools from (
    select cid, side, nick
      from xs_dp_pools
     where (v_g = '' or left(cid, 1) = v_g)
     order by cid
     limit 400
  ) p;

  return json_build_object('ok', true, 'open', v_open, 'pools', v_pools);
end;
$$;

/* ---------------- 权限（Supabase 风格的匿名角色） ---------------- */
do $$
begin
  begin
    execute 'grant select, insert, update on xs_dp_pools, xs_dp_trades, xs_dp_done to anon, authenticated';
    execute 'grant usage, select on sequence xs_dp_trades_id_seq to anon, authenticated';
    execute 'grant execute on function xs_dp_ping_v1() to anon, authenticated';
    execute 'grant execute on function xs_dp_draw_v1(text,text,text) to anon, authenticated';
    execute 'grant execute on function xs_dp_offer_v1(text,text,text,text) to anon, authenticated';
    execute 'grant execute on function xs_dp_cancel_v1(text,text,text) to anon, authenticated';
    execute 'grant execute on function xs_dp_mine_v1(text) to anon, authenticated';
    execute 'grant execute on function xs_dp_board_v1(text,text,int,int) to anon, authenticated';
  exception when others then
    raise notice '权限授予跳过：%', sqlerrm;
  end;
end $$;
