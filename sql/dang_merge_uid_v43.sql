-- 搭档江湖 · v43 合并同人双设备号（2026-12-17）
-- 背景：云存档码取回（v41）只是把旧档接到新设备，但设备号（uid）没换，
--       于是同一个人新旧两个 uid 都留在榜单上：搭档榜、园子榜（赚洋/分店）各多一行，
--       且旧号排在前。v43 起取回时直接把设备号换成旧档的码（adoptUid），不再生新号；
--       这里把已经产生的两对旧号并进现在的号。
--   99 ：旧 umxlr83e35c5pnp -> 现 umxqagegc7nud1g
--   空 ：旧 umxlrp0lbl1i3rh -> 现 umxqb7cafnd0taj
do $merge$
declare
  p record;
begin
  for p in select * from (values
    ('umxlr83e35c5pnp','umxqagegc7nud1g','99'),
    ('umxlrp0lbl1i3rh','umxqb7cafnd0taj','空')
  ) as t(old_uid, new_uid, nick)
  loop
    -- 搭档榜计数（xs_dp_done）
    delete from xs_dp_done o where o.uid = p.old_uid
      and exists (select 1 from xs_dp_done n where n.uid = p.new_uid and n.cid = o.cid);
    update xs_dp_done set uid = p.new_uid, nick = p.nick where uid = p.old_uid;

    -- 换卡台挂单/历史
    update xs_dp_trades set uid = p.new_uid, nick = p.nick where uid = p.old_uid;

    -- 持有半边（同一张卡新号已持有就留新号的）
    delete from xs_dp_holds o where o.uid = p.old_uid
      and exists (select 1 from xs_dp_holds n where n.uid = p.new_uid and n.cid = o.cid);
    update xs_dp_holds set uid = p.new_uid, nick = p.nick where uid = p.old_uid;

    -- 限量传奇持有者记到现号名下
    delete from xs_dp_legend20 o where o.uid = p.old_uid
      and exists (select 1 from xs_dp_legend20 n where n.uid = p.new_uid and n.cid = o.cid);
    update xs_dp_legend20 set uid = p.new_uid, nick = p.nick where uid = p.old_uid;

    -- 园子榜/分店榜：旧那行删掉，现号那行（更新、更全）留着
    delete from xs_dp_park where uid = p.old_uid;

    -- 园子附属：被人记着、记着别人、放出的人、信箱、招的地、水池、申请
    delete from xs_dp_park_hold o where o.uid = p.old_uid
      and exists (select 1 from xs_dp_park_hold n where n.actor = o.actor and n.uid <> p.old_uid);
    update xs_dp_park_hold set uid = p.new_uid, nick = p.nick where uid = p.old_uid;

    delete from xs_dp_park_letgo o where o.uid = p.old_uid
      and exists (select 1 from xs_dp_park_letgo n where n.actor = o.actor and n.uid <> p.old_uid);
    update xs_dp_park_letgo set uid = p.new_uid, nick = p.nick where uid = p.old_uid;

    update xs_dp_park_lo set uid = p.new_uid, nick = p.nick where uid = p.old_uid;
    update xs_dp_park_news set uid = p.new_uid where uid = p.old_uid;
    update xs_dp_park_favor set target_uid = p.new_uid where target_uid = p.old_uid;
    update xs_dp_park_favor set from_uid = p.new_uid where from_uid = p.old_uid;
    update xs_dp_park_land set uid = p.new_uid, nick = p.nick where uid = p.old_uid;
    update xs_dp_park_land set deal_uid = p.new_uid where deal_uid = p.old_uid;
    update xs_dp_park_lbox set uid = p.new_uid where uid = p.old_uid;
    update xs_dp_apply set uid = p.new_uid, nick = p.nick where uid = p.old_uid;

    delete from xs_dp_pools o where o.uid = p.old_uid
      and exists (select 1 from xs_dp_pools n where n.cid = o.cid and n.side = o.side and n.uid <> p.old_uid);
    update xs_dp_pools set uid = p.new_uid, nick = p.nick where uid = p.old_uid;

    delete from xs_dp_blocks o where o.uid = p.old_uid
      and exists (select 1 from xs_dp_blocks n where n.buid = o.buid and n.uid <> p.old_uid);
    update xs_dp_blocks set uid = p.new_uid where uid = p.old_uid;
    update xs_dp_blocks set buid = p.new_uid where buid = p.old_uid;

    -- 旧号的云存档删掉（现号已有一份完整存档）
    delete from xs_dp_saves where uid = p.old_uid;
  end loop;
end
$merge$;
