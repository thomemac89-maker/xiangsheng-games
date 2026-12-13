-- 搭档江湖 · 云端（半边登记 / 换卡台 / 云存档 / 全服唯一 / 榜单）
-- 在 WorkBuddy 云服务「数据库 → SQL」里执行；函数部分幂等，可重复跑。
-- 本文件与线上实际定义一致（2026-12-13 v8）。
--
-- 规则要点：
--   · 每一对搭档，一个存档只能拿到其中一边。半边不再是全服唯一，
--     所以服务端不管「台口占用」，只记「谁的档里有哪些面」（xs_dp_holds）。
--   · 换卡时校验两边真的各持一面，成交后双方各记一条 xs_dp_done（榜单按它计数）。
--   · 全服唯一一张（xs_dp_legend，主键 cid）：只有上传过云存档（xs_dp_saves）才够格。

/* ---------------- 表 ---------------- */

create table if not exists xs_dp_holds (
  uid  text not null,
  cid  text not null,
  side text not null,
  nick text,
  ts   timestamptz not null default now(),
  primary key (uid, cid)
);
create index if not exists xs_dp_holds_cid on xs_dp_holds (cid, side);

create table if not exists xs_dp_saves (
  uid  text primary key,
  nick text,
  data jsonb not null default '{}'::jsonb,
  ts   timestamptz not null default now()
);

create table if not exists xs_dp_legend (
  cid  text primary key,
  uid  text not null,
  nick text,
  ts   timestamptz not null default now()
);

create table if not exists xs_dp_trades (
  id         bigserial primary key,
  cid        text not null,
  side       text not null,
  uid        text not null,
  nick       text,
  status     text not null default 'open',
  paired_id  bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists xs_dp_trades_open on xs_dp_trades (cid, side, status);

create table if not exists xs_dp_done (
  cid   text not null,
  uid   text not null,
  nick  text,
  other text,
  at    timestamptz not null default now(),
  primary key (cid, uid)
);

/* ---------------- 函数 ---------------- */

/* 半边登记：用本地存档的 halfs 覆盖该 uid 的面 */
create or replace function public.xs_dp_sync_v1(p_uid text, p_nick text, p_halfs jsonb)
returns json
language plpgsql security definer
as $function$
begin
  if p_uid is null or p_uid = '' then
    return json_build_object('ok', false, 'code', 'bad');
  end if;

  delete from xs_dp_holds h
   where h.uid = p_uid
     and not exists (
       select 1 from jsonb_object_keys(coalesce(p_halfs, '{}'::jsonb)) k
        where k = h.cid || '_' || h.side
     );

  insert into xs_dp_holds (uid, cid, side, nick)
  select p_uid, split_part(k, '_', 1), split_part(k, '_', 2), nullif(p_nick, '')
    from jsonb_object_keys(coalesce(p_halfs, '{}'::jsonb)) k
   where split_part(k, '_', 1) <> ''
     and split_part(k, '_', 2) in ('a', 'b')
  on conflict (uid, cid) do update
    set side = excluded.side, nick = coalesce(excluded.nick, xs_dp_holds.nick), ts = now();

  return json_build_object('ok', true);
end;
$function$;

/* 云存档：上传了才有资格抽全服唯一那张 */
create or replace function public.xs_dp_save_v1(p_uid text, p_nick text, p_data jsonb)
returns json
language plpgsql security definer
as $function$
begin
  if p_uid is null or p_uid = '' then
    return json_build_object('ok', false, 'code', 'bad');
  end if;

  insert into xs_dp_saves (uid, nick, data, ts)
  values (p_uid, nullif(p_nick, ''), coalesce(p_data, '{}'::jsonb), now())
  on conflict (uid) do update
    set nick = coalesce(nullif(excluded.nick, ''), xs_dp_saves.nick),
        data = excluded.data, ts = now();

  perform xs_dp_sync_v1(p_uid, p_nick, coalesce(p_data -> 'halfs', '{}'::jsonb));

  return json_build_object('ok', true);
end;
$function$;

/* 全服唯一：一张，先到先得；没云存档不给 */
create or replace function public.xs_dp_legend_v1(p_uid text, p_nick text)
returns json
language plpgsql security definer
as $function$
declare
  v_uid  text;
  v_nick text;
begin
  if p_uid is null or p_uid = '' then
    return json_build_object('ok', false, 'code', 'bad');
  end if;

  if not exists (select 1 from xs_dp_saves where uid = p_uid) then
    return json_build_object('ok', false, 'code', 'nosave');
  end if;

  insert into xs_dp_legend (cid, uid, nick) values ('p070', p_uid, nullif(p_nick, ''))
    on conflict (cid) do nothing
    returning uid into v_uid;

  if v_uid is not null then
    /* 这一张也算一张搭档整卡，榜单要认 */
    insert into xs_dp_done (cid, uid, nick, other)
    values ('p070', p_uid, nullif(p_nick, ''), '全服唯一')
    on conflict (cid, uid) do nothing;
    return json_build_object('ok', true, 'taken', true, 'uid', p_uid, 'nick', p_nick);
  end if;

  select uid, nick into v_uid, v_nick from xs_dp_legend where cid = 'p070';
  return json_build_object('ok', true, 'taken', false,
    'holder', json_build_object('uid', v_uid, 'nick', v_nick));
end;
$function$;

create or replace function public.xs_dp_legend_get_v1()
returns json
language plpgsql security definer
as $function$
declare r json;
begin
  select json_build_object('uid', uid, 'nick', nick, 'at', ts)
    into r from xs_dp_legend where cid = 'p070';
  return json_build_object('ok', true, 'holder', r);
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

  insert into xs_dp_trades (cid, side, uid, nick)
  values (p_cid, p_side, p_uid, nullif(p_nick, ''))
  on conflict do nothing;

  select id into v_mine from xs_dp_trades
   where cid = p_cid and side = p_side and uid = p_uid and status = 'open'
   order by id desc limit 1;

  select t.id, t.uid, t.nick into v_oid, v_ouid, v_onick
    from xs_dp_trades t
   where t.cid = p_cid
     and t.side = case when p_side = 'a' then 'b' else 'a' end
     and t.status = 'open'
     and t.uid <> p_uid
     and exists (select 1 from xs_dp_holds h
                  where h.uid = t.uid and h.cid = p_cid and h.side = t.side)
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
  update xs_dp_trades set status = 'void', updated_at = now() where cid = p_cid and status = 'open';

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
  update xs_dp_trades set status = 'void', updated_at = now() where cid = v_cid and status = 'open';

  return json_build_object('ok', true, 'matched', true, 'other_nick', coalesce(v_onick, '某人'));
end;
$function$;

/* 换卡台：台上挂着的单 */
create or replace function public.xs_dp_board_v1(p_uid text, p_g text, p_offset integer, p_limit integer)
returns json
language plpgsql security definer
as $function$
declare
  v_g   text := coalesce(nullif(p_g, ''), '');
  v_off int  := greatest(coalesce(p_offset, 0), 0);
  v_lim int  := least(greatest(coalesce(p_limit, 60), 1), 120);
  v_open json;
begin
  select coalesce(json_agg(t order by t.created_at desc), '[]'::json) into v_open from (
    select t.id, t.cid, t.side, t.nick, t.created_at
      from xs_dp_trades t
     where t.status = 'open'
       and t.uid <> coalesce(p_uid, '')
       and (v_g = '' or left(t.cid, 1) = v_g)
       and exists (select 1 from xs_dp_holds h
                    where h.uid = t.uid and h.cid = t.cid and h.side = t.side)
     order by t.created_at desc
     limit v_lim offset v_off
  ) t;

  return json_build_object('ok', true, 'open', v_open, 'pools', '[]'::json);
end;
$function$;

/* 我的挂单 + 已合璧 */
create or replace function public.xs_dp_mine_v1(p_uid text)
returns json
language plpgsql security definer
as $function$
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
$function$;

/* 撤单 */
create or replace function public.xs_dp_cancel_v1(p_uid text, p_cid text, p_side text)
returns json
language plpgsql security definer
as $function$
begin
  update xs_dp_trades set status = 'void', updated_at = now()
   where uid = p_uid and cid = p_cid
     and (p_side is null or side = p_side)
     and status = 'open';
  return json_build_object('ok', true);
end;
$function$;

/* 榜单：只数搭档整卡 */
create or replace function public.xs_dp_rank_v1(p_uid text, p_limit integer)
returns json
language plpgsql security definer
as $function$
declare
  v_lim int := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_list json;
begin
  select coalesce(json_agg(x order by x.n desc, x.last_at), '[]'::json) into v_list from (
    select uid, max(nick) as nick, count(*)::int as n, max(at) as last_at
      from xs_dp_done
     group by uid
     order by count(*) desc, max(at)
     limit v_lim
  ) x;
  return json_build_object('ok', true, 'list', v_list);
end;
$function$;

/* 探活 */
create or replace function public.xs_dp_ping_v1()
returns json
language sql security definer
as $function$
  select json_build_object('ok', true, 'v', 8);
$function$;

/* ================= v9：观众申请搭档 + 审查站 =================
   口令写在函数里（xs_dp_apply_list_v1 / xs_dp_apply_review_v1 里的 v_key），
   审查站只要知道这个口令就能看队列、点通过。要换口令，改这两处重新执行即可。 */

create table if not exists xs_dp_apply (
  id        bigserial primary key,
  uid       text not null,
  nick      text,
  a         text not null,
  b         text not null,
  descr     text,
  img_a     text,
  img_b     text,
  status    text not null default 'wait',   /* wait / ok / no */
  note      text,
  tier      text not null default 'SR',
  at        timestamptz not null default now(),
  rv_at     timestamptz
);
create index if not exists xs_dp_apply_status on xs_dp_apply (status, at);

/* 交一对搭档 */
create or replace function public.xs_dp_apply_v1(
  p_uid text, p_nick text, p_a text, p_b text, p_desc text, p_img_a text, p_img_b text)
returns json
language plpgsql security definer
as $function$
declare
  v_wait int;
begin
  if coalesce(p_uid,'') = '' then return json_build_object('ok', false, 'code', 'bad'); end if;
  if coalesce(btrim(p_a),'') = '' or coalesce(btrim(p_b),'') = '' then
    return json_build_object('ok', false, 'code', 'noname');
  end if;
  if btrim(p_a) = btrim(p_b) then return json_build_object('ok', false, 'code', 'same'); end if;
  if length(p_a) > 24 or length(p_b) > 24 then return json_build_object('ok', false, 'code', 'long'); end if;
  if length(coalesce(p_desc,'')) > 120 then return json_build_object('ok', false, 'code', 'long'); end if;
  if coalesce(length(p_img_a),0) > 500000 or coalesce(length(p_img_b),0) > 500000 then
    return json_build_object('ok', false, 'code', 'big');
  end if;

  select count(*) into v_wait from xs_dp_apply
   where uid = p_uid and status = 'wait';
  if v_wait >= 6 then return json_build_object('ok', false, 'code', 'many'); end if;

  if exists (select 1 from xs_dp_apply
              where status in ('wait','ok') and a = btrim(p_a) and b = btrim(p_b)) then
    return json_build_object('ok', false, 'code', 'dup');
  end if;

  insert into xs_dp_apply (uid, nick, a, b, descr, img_a, img_b)
  values (p_uid, nullif(p_nick,''), btrim(p_a), btrim(p_b),
          nullif(btrim(coalesce(p_desc,'')),''), nullif(p_img_a,''), nullif(p_img_b,''));

  return json_build_object('ok', true, 'id', currval('xs_dp_apply_id_seq'));
end;
$function$;

/* 我交过的 */
create or replace function public.xs_dp_apply_mine_v1(p_uid text)
returns json
language plpgsql security definer
as $function$
declare v_list json;
begin
  if coalesce(p_uid,'') = '' then return json_build_object('ok', false, 'code', 'bad'); end if;
  select coalesce(json_agg(x order by x.at desc), '[]'::json) into v_list from (
    select id, a, b, descr as d, status, note, at
      from xs_dp_apply where uid = p_uid order by at desc limit 20
  ) x;
  return json_build_object('ok', true, 'list', v_list);
end;
$function$;

/* 审查站：队列（带口令） */
create or replace function public.xs_dp_apply_list_v1(p_key text, p_status text)
returns json
language plpgsql security definer
as $function$
declare
  v_key text := 'DP-REVIEW-2612';
  v_st  text := coalesce(nullif(p_status,''), 'wait');
  v_list json;
begin
  if p_key is distinct from v_key then
    return json_build_object('ok', false, 'code', 'key');
  end if;
  select coalesce(json_agg(x order by x.at), '[]'::json) into v_list from (
    select id, uid, nick, a, b, descr as d, img_a, img_b, status, note, at
      from xs_dp_apply where status = v_st order by at limit 60
  ) x;
  return json_build_object('ok', true, 'list', v_list);
end;
$function$;

/* 审查站：通过 / 驳回 */
create or replace function public.xs_dp_apply_review_v1(
  p_key text, p_id bigint, p_action text, p_note text)
returns json
language plpgsql security definer
as $function$
declare
  v_key text := 'DP-REVIEW-2612';
  v_st  text;
begin
  if p_key is distinct from v_key then
    return json_build_object('ok', false, 'code', 'key');
  end if;
  v_st := case lower(coalesce(p_action,''))
            when 'ok' then 'ok'
            when 'approve' then 'ok'
            when 'pass' then 'ok'
            when 'no' then 'no'
            when 'reject' then 'no'
            else null end;
  if v_st is null then return json_build_object('ok', false, 'code', 'act'); end if;

  update xs_dp_apply
     set status = v_st, note = nullif(btrim(coalesce(p_note,'')),''), rv_at = now()
   where id = p_id;
  if not found then return json_build_object('ok', false, 'code', 'none'); end if;
  return json_build_object('ok', true, 'status', v_st);
end;
$function$;

/* 已过审的搭档：所有人开机时并进卡池 */
create or replace function public.xs_dp_pairs_v1()
returns json
language plpgsql security definer
as $function$
declare v_list json;
begin
  select coalesce(json_agg(x order by x.id), '[]'::json) into v_list from (
    select id, a, b, descr as d, img_a, img_b, tier
      from xs_dp_apply where status = 'ok' order by id limit 300
  ) x;
  return json_build_object('ok', true, 'list', v_list);
end;
$function$;

/* 探活带上版本号 */
create or replace function public.xs_dp_ping_v1()
returns json
language sql security definer
as $function$
  select json_build_object('ok', true, 'v', 9);
$function$;

/* ================= v10：审查站改用 WorkBuddy 账号登录 =================
   去掉口令，改成平台身份：
   - xs_dp_admin 登记审查员的 WorkBuddy uid（auth.uid() 的值）
   - xs_dp_is_admin() 判断当前请求者是否审查员
   - xs_dp_apply 开 RLS：只有审查员能读/改（anon 直读已 revoke，申请表里的照片不再对外可读）
   - xs_dp_whoami_v1() 只回答「我是谁、是不是审查员」，不做自动认领
   - 旧的 xs_dp_apply_list_v1 / xs_dp_apply_review_v1（带口令）已 drop
   注意：匿名请求下 auth.uid() 返回的是字符串 'anon'，不是空，所有判断都要显式排除。 */

create table if not exists xs_dp_admin (
  uid  text primary key,
  name text,
  at   timestamptz not null default now()
);
alter table xs_dp_admin enable row level security;
grant select on table public.xs_dp_admin to authenticated;

drop policy if exists xs_dp_admin_self on xs_dp_admin;
create policy xs_dp_admin_self on xs_dp_admin
  for select to authenticated using (uid = auth.uid());

create or replace function public.xs_dp_is_admin() returns boolean
language sql stable security definer as $fn$
  select exists (
    select 1 from xs_dp_admin
     where uid = auth.uid()
       and coalesce(auth.uid(),'') not in ('', 'anon', 'service_role', 'authenticated')
  );
$fn$;

alter table xs_dp_apply enable row level security;
revoke select on table public.xs_dp_apply from anon;
grant select, update on table public.xs_dp_apply to authenticated;

drop policy if exists xs_dp_apply_admin_read on xs_dp_apply;
create policy xs_dp_apply_admin_read on xs_dp_apply
  for select to authenticated using (public.xs_dp_is_admin());

drop policy if exists xs_dp_apply_admin_write on xs_dp_apply;
create policy xs_dp_apply_admin_write on xs_dp_apply
  for update to authenticated
  using (public.xs_dp_is_admin()) with check (public.xs_dp_is_admin());

create or replace function public.xs_dp_whoami_v1() returns json
language plpgsql security definer as $fn$
declare
  v_uid  text := auth.uid();
  v_role text := coalesce(current_setting('request.jwt.claims', true)::json->>'role', '');
begin
  if coalesce(v_uid,'') in ('', 'anon', 'service_role', 'authenticated') or v_role = 'anon' then
    return json_build_object('ok', false, 'code', 'nologin');
  end if;
  return json_build_object('ok', true, 'uid', v_uid, 'admin', public.xs_dp_is_admin());
end;
$fn$;

drop function if exists public.xs_dp_apply_list_v1(text, text);
drop function if exists public.xs_dp_apply_review_v1(text, bigint, text, text);

/* 登记一位审查员（手动执行，uid 从审查站登录后页面上抄）：
   insert into xs_dp_admin(uid, name) values ('EchhGXFadSANiCSaVim2wQ', '鸡翅')
     on conflict (uid) do nothing; */
