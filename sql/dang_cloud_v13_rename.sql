-- v13：改昵称要落到云端
-- 原来前端 setNick 只写 localStorage，榜单读 xs_dp_done.nick、换卡台读 xs_dp_trades.nick，
-- 全是旧名，于是「改了昵称不生效」。这里一次把该改的都改掉。

create or replace function public.xs_dp_rename_v1(p_uid text, p_nick text)
returns json language plpgsql security definer as $function$
declare
  v_n text := left(btrim(coalesce(p_nick, '')), 12);
begin
  if p_uid is null or p_uid = '' or v_n = '' then
    return json_build_object('ok', false, 'code', 'bad');
  end if;
  update xs_dp_done   set nick = v_n where uid = p_uid;
  update xs_dp_trades set nick = v_n where uid = p_uid and status = 'open';
  update xs_dp_holds  set nick = v_n where uid = p_uid;
  update xs_dp_saves  set nick = v_n where uid = p_uid;
  return json_build_object('ok', true, 'nick', v_n);
end;
$function$;

-- 重要：每次 migrate 之后必须刷新 PostgREST 的 schema 缓存
-- v13 事故根因：重建 xs_dp_ping_v1() 后没刷新缓存，前端 ping 全 404，
-- 所有人都显示「云·断」。前端已改为走轻量 GET 探活，但这条仍必须执行。
notify pgrst, 'reload schema';
