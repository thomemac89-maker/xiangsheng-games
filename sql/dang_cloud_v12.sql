-- 搭档江湖 · 云端 v12
-- 1) 黑名单：xs_dp_blocks + 两个函数；换卡台、挂单、接单三处都按它过滤（双向）
-- 2) 挂单：同一对重复挂单先把旧单作废，不再堆一堆 open；成交只作废当事人的单
-- 3) 收口：xs_dp_done / xs_dp_trades / xs_dp_saves / xs_dp_holds 收回 anon 写权限
-- 逐条执行（一次一条），函数部分幂等。

/* ---------------- 黑名单表 ---------------- */
create table if not exists xs_dp_blocks (
  uid  text not null,
  buid text not null,
  at   timestamptz not null default now(),
  primary key (uid, buid)
);
alter table xs_dp_blocks enable row level security;

/* ---------------- 函数 ---------------- */

create or replace function public.xs_dp_block_v1(p_uid text, p_buid text, p_on boolean)
returns json
language plpgsql security definer
as $function$
begin
  if p_uid is null or p_uid = '' or p_buid is null or p_buid = '' or p_uid = p_buid then
    return json_build_object('ok', false, 'code', 'bad');
  end if;
  if coalesce(p_on, true) then
    insert into xs_dp_blocks (uid, buid) values (p_uid, p_buid) on conflict do nothing;
  else
    delete from xs_dp_blocks where uid = p_uid and buid = p_buid;
  end if;
  return json_build_object('ok', true);
end;
$function$;

create or replace function public.xs_dp_blocks_v1(p_uid text)
returns json
language sql security definer
as $function$
  select json_build_object('ok', true, 'list', coalesce((
    select json_agg(json_build_object('uid', b.buid, 'at', b.at) order by b.at desc)
      from xs_dp_blocks b where b.uid = p_uid
  ), '[]'::json));
$function$;

/* 换卡台：台上挂着的单（带上 uid 供拉黑，双向过滤） */
create or replace function public.xs_dp_board_v1(p_uid text, p_g text, p_offset integer, p_limit integer)
returns json
language plpgsql security definer
as $function$
declare
  v_g   text := coalesce(nullif(p_g, ''), '');
  v_off int  := greatest(coalesce(p_offset, 0), 0);
  v_lim int  := least(greatest(coalesce(p_limit, 60), 1), 120);
  v_me  text := coalesce(p_uid, '');
  v_open json;
begin
  select coalesce(json_agg(t order by t.created_at desc), '[]'::json) into v_open from (
    select t.id, t.cid, t.side, t.uid, t.nick, t.created_at
      from xs_dp_trades t
     where t.status = 'open'
       and t.uid <> v_me
       and (v_g = '' or left(t.cid, 1) = v_g)
       and exists (select 1 from xs_dp_holds h
                    where h.uid = t.uid and h.cid = t.cid and h.side = t.side)
       and not exists (select 1 from xs_dp_blocks b
                        where (b.uid = v_me and b.buid = t.uid)
                           or (b.uid = t.uid and b.buid = v_me))
     order by t.created_at desc
     limit v_lim offset v_off
  ) t;

  return json_build_object('ok', true, 'open', v_open, 'pools', '[]'::json);
end;
$function$;

/* 挂单：有这一半才能挂；自动和持对面的人成交 */
create or replace function public.xs_dp_offer_v1(p_uid text, p_nick text, p_cid text, p_side text)
returns json
language plpgsql security definer
as $function$
declare
  v_mine  bigint;
  v_oid   bigint;
  v_ouid  text;
  v_onick text;
begin
  if p_uid is null or p_uid = '' or p_cid is null or p_cid = ''
     or p_side not in ('a', 'b') then
    return json_build_object('ok', false, 'code', 'bad');
  end if;

  if exists (select 1 from xs_dp_done where cid = p_cid and uid = p_uid) then
    return json_build_object('ok', false, 'code', 'done');
  end if;

  /* 本地开的半边可能还没同步上来，这里补登记（已有别的面时不覆盖） */
  insert into xs_dp_holds (uid, cid, side, nick)
  values (p_uid, p_cid, p_side, nullif(p_nick, ''))
  on conflict (uid, cid) do nothing;

  if not exists (select 1 from xs_dp_holds where uid = p_uid and cid = p_cid and side = p_side) then
    return json_build_object('ok', false, 'code', 'no_side');
  end if;

  /* 同一对自己只留一单：重挂就把旧单作废，别在台上堆一串 */
  update xs_dp_trades set status = 'void', updated_at = now()
   where uid = p_uid and cid = p_cid and status = 'open';

  insert into xs_dp_trades (cid, side, uid, nick)
  values (p_cid, p_side, p_uid, nullif(p_nick, ''))
  returning id into v_mine;

  select t.id, t.uid, t.nick into v_oid, v_ouid, v_onick
    from xs_dp_trades t
   where t.cid = p_cid
     and t.side = case when p_side = 'a' then 'b' else 'a' end
     and t.status = 'open'
     and t.uid <> p_uid
     and exists (select 1 from xs_dp_holds h
                  where h.uid = t.uid and h.cid = p_cid and h.side = t.side)
     and not exists (select 1 from xs_dp_blocks b
                      where (b.uid = p_uid and b.buid = t.uid)
                         or (b.uid = t.uid and b.buid = p_uid))
   order by t.created_at
   limit 1 for update;

  if v_oid is null then
    return json_build_object('ok', true, 'matched', false);
  end if;

  update xs_dp_trades set status = 'done', paired_id = v_oid, updated_at = now() where id = v_mine;
  update xs_dp_trades set status = 'done', paired_id = v_mine, updated_at = now() where id = v_oid;

  insert into xs_dp_done (cid, uid, nick, other)
  values (p_cid, p_uid, nullif(p_nick, ''), coalesce(v_onick, '某人'))
  on conflict (cid, uid) do nothing;
  insert into xs_dp_done (cid, uid, nick, other)
  values (p_cid, v_ouid, coalesce(v_onick, '某人'), nullif(p_nick, ''))
  on conflict (cid, uid) do nothing;

  delete from xs_dp_holds where cid = p_cid and uid in (p_uid, v_ouid);
  /* 作废的只限当事人这一对的其它单，别人的单不动 */
  update xs_dp_trades set status = 'void', updated_at = now()
   where cid = p_cid and status = 'open' and uid in (p_uid, v_ouid);

  return json_build_object('ok', true, 'matched', true, 'other_nick', coalesce(v_onick, '某人'));
end;
$function$;

/* 主动接单：对面真有那一半、自己真有这一半，才成交 */
create or replace function public.xs_dp_take_v1(p_uid text, p_nick text, p_trade_id bigint)
returns json
language plpgsql security definer
as $function$
declare
  v_cid text; v_side text; v_ouid text; v_onick text; v_status text;
  v_mine bigint; v_opp text;
begin
  if p_uid is null or p_uid = '' or p_trade_id is null then
    return json_build_object('ok', false, 'code', 'bad');
  end if;

  select cid, side, uid, nick, status into v_cid, v_side, v_ouid, v_onick, v_status
    from xs_dp_trades where id = p_trade_id for update;

  if v_cid is null then return json_build_object('ok', false, 'code', 'gone'); end if;
  if v_status <> 'open' then return json_build_object('ok', false, 'code', 'closed'); end if;
  if v_ouid = p_uid then return json_build_object('ok', false, 'code', 'own'); end if;

  /* 拉黑过就不成交，两个方向都算 */
  if exists (select 1 from xs_dp_blocks b
              where (b.uid = p_uid and b.buid = v_ouid)
                 or (b.uid = v_ouid and b.buid = p_uid)) then
    return json_build_object('ok', false, 'code', 'blocked');
  end if;

  v_opp := case when v_side = 'a' then 'b' else 'a' end;

  if not exists (select 1 from xs_dp_holds
                  where uid = v_ouid and cid = v_cid and side = v_side) then
    return json_build_object('ok', false, 'code', 'gone');
  end if;

  if not exists (select 1 from xs_dp_holds
                  where uid = p_uid and cid = v_cid and side = v_opp) then
    return json_build_object('ok', false, 'code', 'no_side');
  end if;

  select id into v_mine from xs_dp_trades
   where cid = v_cid and side = v_opp and uid = p_uid and status = 'open' limit 1;

  if v_mine is null then
    insert into xs_dp_trades (cid, side, uid, nick)
    values (v_cid, v_opp, p_uid, nullif(p_nick, '')) returning id into v_mine;
  end if;

  update xs_dp_trades set status = 'done', paired_id = v_mine, updated_at = now() where id = p_trade_id;
  update xs_dp_trades set status = 'done', paired_id = p_trade_id, updated_at = now() where id = v_mine;

  insert into xs_dp_done (cid, uid, nick, other)
  values (v_cid, p_uid, nullif(p_nick, ''), coalesce(v_onick, '某人'))
  on conflict (cid, uid) do nothing;
  insert into xs_dp_done (cid, uid, nick, other)
  values (v_cid, v_ouid, coalesce(v_onick, '某人'), nullif(p_nick, ''))
  on conflict (cid, uid) do nothing;

  delete from xs_dp_holds where cid = v_cid and uid in (p_uid, v_ouid);
  update xs_dp_trades set status = 'void', updated_at = now()
   where cid = v_cid and status = 'open' and uid in (p_uid, v_ouid);

  return json_build_object('ok', true, 'matched', true, 'other_nick', coalesce(v_onick, '某人'));
end;
$function$;

/* ---------------- 收口 ---------------- */
-- 这几张表只该由上面的函数读写；anon 的写权限收回，读留着（云存档列表还要读）
revoke insert, update, delete on xs_dp_done, xs_dp_trades, xs_dp_saves, xs_dp_holds from anon;
revoke all on xs_dp_blocks from anon, authenticated;

/* 探活版本号 */
create or replace function public.xs_dp_ping_v1()
returns json
language sql security definer
as $function$
  select json_build_object('ok', true, 'v', 12);
$function$;
