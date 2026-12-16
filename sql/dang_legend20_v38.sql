-- 搭档江湖 · 限量传奇 v38（2026-12-16）
-- 马三立·张庆森（p070）从「全服唯一一张」改成「全服限量 20 张」：
--   · 一张小表最多 20 行（cid, uid, nick, ts），主键 (cid, uid)：同一个人不重复占位
--   · 抽中才插一行，第 21 个来的人返回 full
--   · 读取只返计数 + 最多 20 条持有人，不存存档、不存大 JSON
-- 旧表 xs_dp_legend 里已抽出的那 1 位搬过来当第 1 张；旧的 v1 函数收回权限，防止老客户端继续占唯一卡。

/* ---------- 表 ---------- */
create table if not exists xs_dp_legend20 (
  cid  text not null default 'p070',
  uid  text not null,
  nick text,
  ts   timestamptz not null default now(),
  primary key (cid, uid)
);
create index if not exists xs_dp_legend20_cid_ts on xs_dp_legend20 (cid, ts);

/* 旧唯一卡的那一位搬进来当第 1 张（只搬一次，已存在就跳过） */
insert into xs_dp_legend20 (cid, uid, nick, ts)
select 'p070', uid, nick, ts from xs_dp_legend where cid = 'p070'
on conflict (cid, uid) do nothing;

/* ---------- 抽一张：有云存档才够格；满 20 张就抽不出来 ---------- */
create or replace function public.xs_dp_legend_v2(p_uid text, p_nick text)
returns json
language plpgsql security definer
as $function$
declare
  v_n  int;
  v_me text;
begin
  if p_uid is null or p_uid = '' then
    return json_build_object('ok', false, 'code', 'bad');
  end if;

  if not exists (select 1 from xs_dp_saves where uid = p_uid) then
    return json_build_object('ok', false, 'code', 'nosave');
  end if;

  /* 同一时刻只让一个人数数、插行，保证不会超过 20 张 */
  perform pg_advisory_xact_lock(hashtext('xs_dp_legend20'));

  select count(*) into v_n from xs_dp_legend20 where cid = 'p070';
  select uid into v_me from xs_dp_legend20 where cid = 'p070' and uid = p_uid;

  if v_me is not null then
    return json_build_object('ok', true, 'taken', false, 'mine', true,
      'n', least(v_n, 20), 'left', greatest(0, 20 - v_n));
  end if;

  if v_n >= 20 then
    return json_build_object('ok', true, 'taken', false, 'full', true, 'n', 20, 'left', 0);
  end if;

  insert into xs_dp_legend20 (cid, uid, nick)
  values ('p070', p_uid, nullif(p_nick, ''))
  on conflict (cid, uid) do nothing;

  v_n := v_n + 1;

  /* 这一张也算一张搭档整卡，搭档榜要认 */
  insert into xs_dp_done (cid, uid, nick, other)
  values ('p070', p_uid, nullif(p_nick, ''), '限量20')
  on conflict (cid, uid) do nothing;

  return json_build_object('ok', true, 'taken', true,
    'n', least(v_n, 20), 'left', greatest(0, 20 - v_n));
end;
$function$;

/* ---------- 只看不抽：返计数、余几张、最多 20 位持有人 ---------- */
create or replace function public.xs_dp_legend_get_v2()
returns json
language plpgsql security definer
as $function$
declare
  v_n    int;
  v_list json;
begin
  select count(*) into v_n from xs_dp_legend20 where cid = 'p070';

  select coalesce(json_agg(json_build_object('uid', uid, 'nick', nick, 'at', ts) order by ts), '[]'::json)
    into v_list
    from (
      select uid, nick, ts
        from xs_dp_legend20
       where cid = 'p070'
       order by ts desc
       limit 20
    ) q;

  return json_build_object('ok', true, 'n', least(v_n, 20),
    'left', greatest(0, 20 - v_n), 'holders', v_list);
end;
$function$;

/* ---------- 权限：表不外露，只走 rpc；旧的唯一卡函数停用 ---------- */
revoke all on table xs_dp_legend20 from anon, authenticated;
revoke all on function public.xs_dp_legend_v1(text, text) from anon, authenticated;
revoke all on function public.xs_dp_legend_get_v1() from anon, authenticated;
