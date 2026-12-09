-- v12.53 全国排行榜（多指标并列）+ 玩家昵称
-- 应用 ID: wbapp_SyoIU1bJJNd8mDXQSrW1tE
-- 说明：旧 xs_leaderboard_v1 / xs_user_rank_v1 仅按 exp 排名，已废弃。
-- 新函数 xs_leaderboard_v2(p_metric, p_limit, p_code) 一次返回：
--   rows: [{rank, code, nick, val}, ...]  三套指标由 p_metric 切换
--   me:   当前存档码 p_code 的 {rank, code, nick, val} 或 null（不在榜）
--   total: 参与排名的用户数
-- 返回单个 jsonb，规避 PostgREST SETOF 1000 行截断。

-- 1) 确保昵称可写：昵称存在 xs_saves.data->>'nick'，复用现有 xs_save_put 全量覆盖即可，
--    但为避免整份存档覆盖冲突，提供专门的昵称更新函数。
CREATE OR REPLACE FUNCTION public.xs_nick_set_v1(p_code text, p_nick text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_nick text;
BEGIN
  IF p_code IS NULL OR length(p_code) < 4 THEN RAISE EXCEPTION 'bad code'; END IF;
  v_nick := btrim(coalesce(p_nick,''));
  IF length(v_nick) < 1 OR length(v_nick) > 12 THEN RAISE EXCEPTION 'nick 1-12 chars'; END IF;
  -- 过滤明显控制字符，保留中文/字母/数字/下划线/短横线
  IF v_nick ~ '[\x00-\x1f\x7f]' THEN RAISE EXCEPTION 'bad nick chars'; END IF;
  -- 限频：同一存档码 60 秒内只能改一次，防恶意刷昵称（无登录系统的现实约束）
  IF EXISTS (
    SELECT 1 FROM public.xs_saves s
    WHERE s.code = p_code
      AND s.data->>'nick' IS NOT NULL
      AND s.data->>'nick' <> v_nick
      AND s.updated_at > now() - interval '60 seconds'
  ) THEN
    RAISE EXCEPTION '昵称修改太频繁，请 1 分钟后再试';
  END IF;
  UPDATE public.xs_saves
     SET data = coalesce(data,'{}'::jsonb) || jsonb_build_object('nick', v_nick),
         updated_at = now()
   WHERE code = p_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  RETURN jsonb_build_object('ok', true, 'code', p_code, 'nick', v_nick);
END $function$;

-- 2) 排行榜主函数
CREATE OR REPLACE FUNCTION public.xs_leaderboard_v2(p_metric text, p_limit integer, p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH base AS (
    SELECT
      s.code AS code,
      coalesce(nullif(btrim(s.data->>'nick'),''), s.code) AS nick,
      CASE
        WHEN p_metric = 'cards' THEN COALESCE((SELECT count(*) FROM jsonb_object_keys(s.data->'got')),0)::bigint
        WHEN p_metric = 'lv'    THEN COALESCE((s.data->>'lv')::bigint,0)
        WHEN p_metric = 'draws' THEN COALESCE((s.data->>'draws')::bigint,0)
        ELSE COALESCE((SELECT count(*) FROM jsonb_object_keys(s.data->'got')),0)::bigint
      END AS val
    FROM public.xs_saves s
    WHERE s.data IS NOT NULL
      AND (
        (p_metric = 'cards' AND s.data ? 'got')
        OR (p_metric = 'lv'    AND s.data ? 'lv')
        OR (p_metric = 'draws' AND s.data ? 'draws')
      )
  ),
  ranked AS (
    SELECT code, nick, val, row_number() OVER (ORDER BY val DESC, code ASC) AS rank
    FROM base
  ),
  top AS (
    SELECT rank, code, nick, val FROM ranked WHERE rank <= LEAST(COALESCE(p_limit,50),100) ORDER BY rank
  ),
  mine AS (
    SELECT rank, code, nick, val FROM ranked WHERE code = p_code
  )
  SELECT jsonb_build_object(
    'metric', p_metric,
    'total', (SELECT count(*) FROM ranked),
    'rows', COALESCE((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.rank) FROM top t),'[]'::jsonb),
    'me', (SELECT to_jsonb(m) FROM mine m)
  )
$function$;

-- 3) 权限：与现有 xs_* 公开函数一致，anon/authenticated 可执行
GRANT EXECUTE ON FUNCTION public.xs_leaderboard_v2(text, integer, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xs_nick_set_v1(text, text) TO anon, authenticated;

-- ROLLBACK_DEFINITION（回滚用）
-- DROP FUNCTION IF EXISTS public.xs_leaderboard_v2(text, integer, text);
-- DROP FUNCTION IF EXISTS public.xs_nick_set_v1(text, text);
