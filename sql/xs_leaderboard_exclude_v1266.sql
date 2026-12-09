-- v12.66 全国排行榜：排除管理员存档码（用户点名：Kiki、871566330）
-- 做法：建排除表 xs_leaderboard_excluded_v1，xs_leaderboard_v2 的 src CTE 加 NOT EXISTS
-- 以后要加减「不上榜」的存档码，只改表数据即可，不用改函数
-- 基于线上真实函数定义（含 xs_cardkeys_v1 白名单层），其余逻辑逐字保留

-- 1) 排除表（migrate）
CREATE TABLE IF NOT EXISTS public.xs_leaderboard_excluded_v1 (
  code       text PRIMARY KEY,
  reason     text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2) 写入管理员存档码（write）
INSERT INTO public.xs_leaderboard_excluded_v1(code, reason) VALUES
  ('Kiki','管理员（用户点名移除出全国排行）'),
  ('871566330','管理员（用户点名移除出全国排行）')
ON CONFLICT (code) DO NOTHING;

-- 3) 替换函数（migrate）—— 仅 src CTE 增加一行 NOT EXISTS，其余与线上定义完全一致
CREATE OR REPLACE FUNCTION public.xs_leaderboard_v2(p_metric text, p_limit integer, p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH km AS (
    SELECT (SELECT jsonb_object_agg(k,1) FROM jsonb_array_elements_text(
      (SELECT list FROM public.xs_cardkeys_v1 WHERE id=1 AND jsonb_typeof(list)='array')
    ) k) AS m
  ),
  src AS (
    SELECT
      s.code AS code,
      coalesce(nullif(btrim(s.data->>'nick'),''), s.code) AS nick,
      CASE WHEN jsonb_typeof(s.data->'got')='object' THEN s.data->'got' ELSE '{}'::jsonb END AS got,
      (s.data ? 'got')   AS has_got,
      (s.data ? 'lv')    AS has_lv,
      (s.data ? 'draws') AS has_draw,
      COALESCE((s.data->>'lv')::bigint,0)    AS lv_val,
      COALESCE((s.data->>'draws')::bigint,0) AS draws_val
    FROM public.xs_saves s
    WHERE s.data IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM public.xs_leaderboard_excluded_v1 e WHERE e.code = s.code)
  ),
  base AS (
    SELECT
      code, nick,
      CASE
        WHEN p_metric = 'cards' THEN
          COALESCE((SELECT count(*) FROM jsonb_each(got) g
                     WHERE jsonb_typeof(g.value)='number'
                       AND (g.value)::text::bigint >= 1
                       AND NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = g.key)
                       AND ((SELECT m FROM km) IS NULL OR ((SELECT m FROM km) ? g.key))),0)::bigint
        WHEN p_metric = 'total' THEN
          COALESCE((SELECT sum((g.value)::text::bigint) FROM jsonb_each(got) g
                     WHERE jsonb_typeof(g.value)='number'
                       AND (g.value)::text::bigint >= 1
                       AND NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = g.key)
                       AND ((SELECT m FROM km) IS NULL OR ((SELECT m FROM km) ? g.key))),0)::bigint
        WHEN p_metric = 'lv'    THEN lv_val
        WHEN p_metric = 'draws' THEN draws_val
        ELSE 0::bigint
      END AS val
    FROM src
    WHERE (p_metric IN ('cards','total') AND has_got)
       OR (p_metric = 'lv'    AND has_lv)
       OR (p_metric = 'draws' AND has_draw)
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

-- ROLLBACK：
-- DROP FUNCTION IF EXISTS public.xs_leaderboard_v2(text,integer,text);
-- 用线上原定义恢复（本文件注释掉的旧定义），并 DROP TABLE public.xs_leaderboard_excluded_v1;
-- 注意：删表前先确认不再需要排除名单。
