-- v12.65 后台协作：审核员在线状态 + 内部留言板
-- 应用 wbapp_SyoIU1bJJNd8mDXQSrW1tE
-- 所有表只经 SECURITY DEFINER 函数访问（内部 auth.uid + xs_is_reviewer_v2 鉴权），
-- 不开 RLS policy、不 GRANT 给 authenticated/anon。

CREATE TABLE IF NOT EXISTS public.xs_reviewer_presence_v2(
  uid text PRIMARY KEY, last_seen timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.xs_reviewer_msgs_v2(
  id bigserial PRIMARY KEY, uid text NOT NULL, nick text, body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now());

ALTER TABLE public.xs_reviewer_presence_v2 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_reviewer_msgs_v2 ENABLE ROW LEVEL SECURITY;

-- 心跳：进后台/每 30 秒上报，在线阈值 75 秒
CREATE OR REPLACE FUNCTION public.xs_reviewer_ping_v2()
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid text;
BEGIN
  v_uid := auth.uid()::text;
  IF v_uid IS NULL OR NOT xs_is_reviewer_v2(v_uid) THEN RAISE EXCEPTION 'reviewer not authorized'; END IF;
  INSERT INTO xs_reviewer_presence_v2(uid,last_seen) VALUES(v_uid,now())
    ON CONFLICT(uid) DO UPDATE SET last_seen=now();
  RETURN jsonb_build_object('ok',true);
END $function$;

-- 在线列表：全部 active 审核员 + 在线标记
CREATE OR REPLACE FUNCTION public.xs_reviewer_presence_v2()
 RETURNS TABLE(uid text, display_name text, role text, online boolean, last_seen timestamptz)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid text;
BEGIN
  v_uid := auth.uid()::text;
  IF v_uid IS NULL OR NOT xs_is_reviewer_v2(v_uid) THEN RAISE EXCEPTION 'reviewer not authorized'; END IF;
  RETURN QUERY
    SELECT r.owner_id, r.display_name, r.role,
      (p.last_seen IS NOT NULL AND p.last_seen > now() - interval '75 seconds') AS online,
      p.last_seen
    FROM xs_reviewers_v2 r
    LEFT JOIN xs_reviewer_presence_v2 p ON p.uid=r.owner_id
    WHERE r.active=TRUE
    ORDER BY (p.last_seen IS NOT NULL AND p.last_seen > now()-interval '75 seconds') DESC, r.display_name;
END $function$;

-- 发留言（500 字以内）
CREATE OR REPLACE FUNCTION public.xs_reviewer_msg_post_v2(p_body text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid text; v_nick text; v_body text; v_id bigint;
BEGIN
  v_uid := auth.uid()::text;
  IF v_uid IS NULL OR NOT xs_is_reviewer_v2(v_uid) THEN RAISE EXCEPTION 'reviewer not authorized'; END IF;
  v_body := btrim(coalesce(p_body,''));
  IF length(v_body)<1 THEN RAISE EXCEPTION '留言不能为空'; END IF;
  v_body := left(v_body,500);
  SELECT display_name INTO v_nick FROM xs_reviewers_v2 WHERE owner_id=v_uid;
  INSERT INTO xs_reviewer_msgs_v2(uid,nick,body) VALUES(v_uid,v_nick,v_body) RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok',true,'id',v_id);
END $function$;

-- 读留言（最近 N 条，上限 100）
CREATE OR REPLACE FUNCTION public.xs_reviewer_msg_list_v2(p_limit int)
 RETURNS TABLE(id bigint, uid text, nick text, body text, created_at timestamptz)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid text;
BEGIN
  v_uid := auth.uid()::text;
  IF v_uid IS NULL OR NOT xs_is_reviewer_v2(v_uid) THEN RAISE EXCEPTION 'reviewer not authorized'; END IF;
  RETURN QUERY SELECT m.id,m.uid,m.nick,m.body,m.created_at FROM xs_reviewer_msgs_v2 m
    ORDER BY m.id DESC LIMIT least(coalesce(p_limit,50),100);
END $function$;

-- 孤卡保护（v12.65）：大厅挂出/换出、念招换出，用来换的卡必须 >=2 张（留一张收藏）。
-- xs_hall_put_v1 / xs_hall_take_v1 已在线上更新为 v_has<2 拒绝。
