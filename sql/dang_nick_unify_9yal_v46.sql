-- 搭档江湖 · v46 把 游侠9YAL 新设备号上被自动改写的昵称统一回「游侠9YAL」
-- （新设备默认名 游侠YJ4K 曾顶掉 done/saves/holds/部分 trades 的昵称；park 与限量卡名仍是 游侠9YAL）
do $u$
begin
  update xs_dp_saves  set nick = '游侠9YAL' where uid = 'umxrakynu32yj4k' and nick <> '游侠9YAL';
  update xs_dp_done   set nick = '游侠9YAL' where uid = 'umxrakynu32yj4k' and nick <> '游侠9YAL';
  update xs_dp_trades set nick = '游侠9YAL' where uid = 'umxrakynu32yj4k' and nick <> '游侠9YAL';
  update xs_dp_holds  set nick = '游侠9YAL' where uid = 'umxrakynu32yj4k' and nick <> '游侠9YAL';
  update xs_dp_legend20 set nick = '游侠9YAL' where uid = 'umxrakynu32yj4k' and nick <> '游侠9YAL';
  update xs_dp_park   set nick = '游侠9YAL' where uid = 'umxrakynu32yj4k' and nick <> '游侠9YAL';
end $u$;
