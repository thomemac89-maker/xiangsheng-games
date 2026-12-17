-- 搭档江湖 · v45 合并「游侠9YAL」旧号到新设备号「游侠YJ4K」（2026-12-17）
-- 游侠9YAL：旧号 umxqw2l0ct99yal（云档 09:55 完整：977 卡、限量卡 p070 在手、园子 day7）
-- 游侠YJ4K：新号 umxrakynu32yj4k（16:26 全新空档，云表各榜全空）
-- 新设备号作统一身份；旧号存档与全部榜单记录并到新号名下，昵称仍保留「游侠9YAL」
do $merge$
declare
  o_uid text := 'umxqw2l0ct99yal';
  n_uid text := 'umxrakynu32yj4k';
  o_nick text := '游侠9YAL';
begin
  -- 云存档：删掉新号那条空档，把旧号完整档改挂到新号名下
  delete from xs_dp_saves where uid = n_uid;
  update xs_dp_saves set uid = n_uid, nick = o_nick where uid = o_uid;

  -- 搭档榜 / 换卡台 / 持有半边 / 限量传奇
  update xs_dp_done set uid = n_uid where uid = o_uid;
  update xs_dp_trades set uid = n_uid where uid = o_uid;
  update xs_dp_holds set uid = n_uid where uid = o_uid;
  update xs_dp_legend20 set uid = n_uid where uid = o_uid;

  -- 园子榜及附属
  update xs_dp_park set uid = n_uid where uid = o_uid;
  update xs_dp_park_favor set target_uid = n_uid where target_uid = o_uid;
  update xs_dp_park_favor set from_uid = n_uid where from_uid = o_uid;
  update xs_dp_park_hold set uid = n_uid where uid = o_uid;
  update xs_dp_park_hold set actor = n_uid where actor = o_uid;
  update xs_dp_park_letgo set uid = n_uid where uid = o_uid;
  update xs_dp_park_letgo set actor = n_uid where actor = o_uid;
  update xs_dp_park_lo set uid = n_uid where uid = o_uid;
  update xs_dp_park_news set uid = n_uid where uid = o_uid;
  update xs_dp_park_land set uid = n_uid where uid = o_uid;
  update xs_dp_park_land set deal_uid = n_uid where deal_uid = o_uid;
  update xs_dp_park_lbox set uid = n_uid where uid = o_uid;
  update xs_dp_apply set uid = n_uid where uid = o_uid;
  update xs_dp_pools set uid = n_uid where uid = o_uid;
  update xs_dp_blocks set uid = n_uid where uid = o_uid;
  update xs_dp_blocks set buid = n_uid where buid = o_uid;
end $merge$;
