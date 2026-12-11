-- v12.93 排行榜换指标：新增「稀有种数」（UR 及以上收集种类数，天花板 71 种）
-- 背景：抽卡零成本（包自动补、每张返蔓、每 10 抽赠包），抽卡数/总卡数/等级三个榜
--       只是同一个「抽卡次数」的三种刻度。线上中位数：1.2 万抽 / 1.2 万张 / 3000 级，
--       榜首 40 万抽 / 8 万级，属于把无限循环刷到极限，不是外挂。
-- 做法：保留原四个指标（老前端仍可用），新增 'rare'；前端只展示 cards 与 rare 两个。
-- 依赖：xs_card_rare_v1（稀有度白名单）、xs_card_removed_v1（下架卡）、xs_leaderboard_excluded_v1（排除名单）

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
  base1 AS (
    /* 集卡数先算一遍：既作为 cards 指标，也作为并列时的破同分依据（稀有 70 种有 13 人并列） */
    SELECT code, nick, got, has_got, has_lv, has_draw, lv_val, draws_val,
      COALESCE((SELECT count(*) FROM jsonb_each(got) g
                 WHERE jsonb_typeof(g.value)='number'
                   AND (g.value)::text::bigint >= 1
                   AND NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = g.key)
                   AND ((SELECT m FROM km) IS NULL OR ((SELECT m FROM km) ? g.key))),0)::bigint AS cards_cnt
    FROM src
  ),
  base AS (
    SELECT
      code, nick, cards_cnt,
      CASE
        WHEN p_metric = 'cards' THEN cards_cnt
        WHEN p_metric = 'rare' THEN
          COALESCE((SELECT count(*) FROM jsonb_each(got) g
                     JOIN public.xs_card_rare_v1 rr ON rr.key = g.key
                     WHERE jsonb_typeof(g.value)='number'
                       AND (g.value)::text::bigint >= 1
                       AND rr.rare IN ('UR','X','H','SX','SH','ZR')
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
    FROM base1
    WHERE (p_metric IN ('cards','total','rare') AND has_got)
       OR (p_metric = 'lv'    AND has_lv)
       OR (p_metric = 'draws' AND has_draw)
  ),
  ranked AS (
    SELECT code, nick, val, row_number() OVER (ORDER BY val DESC, cards_cnt DESC, code ASC) AS rank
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

-- ROLLBACK：重跑 sql/xs_leaderboard_exclude_v1266.sql 的同名 CREATE OR REPLACE 即恢复（不含 rare）
