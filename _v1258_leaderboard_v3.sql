-- v12.58 排行榜 v3：集卡数只算现存卡 + 新增总卡数指标
-- 应用 ID: wbapp_SyoIU1bJJNd8mDXQSrW1tE
-- 变更点：
--   1) 下架卡名单表 xs_card_removed_v1，集卡数/总卡数都排除名单内的 key（如 region-8 中国台湾）
--   2) p_metric 新增 'total'：总卡数 = 所有卡（含重复抽取）的数量和
--   3) 集卡数改为「现有卡中 value>=1 的种类数」（原实现数 got 全部 key，会把下架卡算进去）
-- 返回结构与 v2 完全一致：{metric,total,rows,me}

-- 1) 下架卡名单（key 在存档里保留占位，避免老存档下标错位；名单只作用于统计口径与展示）
CREATE TABLE IF NOT EXISTS public.xs_card_removed_v1 (
  key        text PRIMARY KEY,
  reason     text,
  removed_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.xs_card_removed_v1(key, reason)
VALUES ('region-8','中国台湾地区卡下架（一个中国原则）')
ON CONFLICT (key) DO NOTHING;

-- 2) 排行榜主函数
CREATE OR REPLACE FUNCTION public.xs_leaderboard_v2(p_metric text, p_limit integer, p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH src AS (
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
  ),
  base AS (
    SELECT
      code, nick,
      CASE
        WHEN p_metric = 'cards' THEN
          COALESCE((SELECT count(*) FROM jsonb_each(got) g
                     WHERE jsonb_typeof(g.value)='number'
                       AND (g.value)::text::bigint >= 1
                       AND NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = g.key)),0)::bigint
        WHEN p_metric = 'total' THEN
          COALESCE((SELECT sum((g.value)::text::bigint) FROM jsonb_each(got) g
                     WHERE jsonb_typeof(g.value)='number'
                       AND (g.value)::text::bigint >= 1
                       AND NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = g.key)),0)::bigint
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

GRANT EXECUTE ON FUNCTION public.xs_leaderboard_v2(text, integer, text) TO anon, authenticated;

-- ROLLBACK：DROP TABLE public.xs_card_removed_v1; 并用 _v1253_leaderboard.sql 恢复函数
