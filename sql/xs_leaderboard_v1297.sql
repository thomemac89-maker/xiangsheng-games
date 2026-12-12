/* v12.97 榜单定版（性能版）：一次展开 got，再聚合，避免每个玩家重复 jsonb_each 六次
   榜1 = 集卡数（独立）；榜2 = 稀有种数（UR/X/H/SX/SH/ZR 六档，带构成明细）
   口径与图鉴一致：只算当前卡池（xs_cardkeys_v1）、排除下架（xs_card_removed_v1） */
CREATE OR REPLACE FUNCTION public.xs_leaderboard_v2(p_metric text, p_limit integer, p_code text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
WITH km AS (
  SELECT (SELECT jsonb_object_agg(k,1) FROM jsonb_array_elements_text(
            (SELECT list FROM public.xs_cardkeys_v1 WHERE id=1 AND jsonb_typeof(list)='array')) k) AS m
),
pool AS (
  SELECT ARRAY(SELECT jsonb_array_elements_text(
           (SELECT list FROM public.xs_cardkeys_v1 WHERE id=1 AND jsonb_typeof(list)='array'))) AS keys
),
src AS (
  SELECT s.code AS code, s.uid AS uid,
         coalesce(nullif(btrim(s.data->>'nick'),''), s.code) AS nick,
         CASE WHEN jsonb_typeof(s.data->'got')='object' THEN s.data->'got' ELSE '{}'::jsonb END AS got,
         (s.data ? 'got') AS has_got,
         (s.data ? 'lv') AS has_lv,
         (s.data ? 'draws') AS has_draw,
         COALESCE((s.data->>'lv')::bigint,0) AS lv_val,
         COALESCE((s.data->>'draws')::bigint,0) AS draws_val,
         s.updated_at AS upd
  FROM public.xs_saves s
  WHERE s.data IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.xs_leaderboard_excluded_v1 e WHERE e.code = s.code)
),
own AS (
  SELECT s.code, g.key, (g.value)::text::bigint AS n, rr.rare
  FROM public.xs_saves s
  CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(s.data->'got')='object' THEN s.data->'got' ELSE '{}'::jsonb END) g
  LEFT JOIN public.xs_card_rare_v1 rr ON rr.key = g.key
  WHERE s.data IS NOT NULL
    AND jsonb_typeof(g.value)='number' AND (g.value)::text::bigint >= 1
    AND NOT EXISTS (SELECT 1 FROM public.xs_leaderboard_excluded_v1 e WHERE e.code = s.code)
    AND NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = g.key)
    AND ((SELECT m FROM km) IS NULL OR ((SELECT m FROM km) ? g.key))
),
agg AS (
  SELECT code,
         count(*) AS cards_cnt,
         sum(n)  AS total_cnt,
         count(*) FILTER (WHERE rare IN ('UR','X','H','SX','SH','ZR')) AS rare_kinds,
         sum(n)   FILTER (WHERE rare IN ('UR','X','H','SX','SH','ZR')) AS rare_total
  FROM own GROUP BY code
),
split AS (
  SELECT code, jsonb_object_agg(rare, c) AS rare_split
  FROM (SELECT code, rare, count(*) AS c FROM own
        WHERE rare IN ('UR','X','H','SX','SH','ZR') GROUP BY code, rare) t
  GROUP BY code
),
base AS (
  SELECT s.code, s.uid, s.nick, s.lv_val, s.draws_val, s.upd,
         COALESCE(a.cards_cnt,0)::bigint AS cards_cnt,
         COALESCE(a.total_cnt,0)::bigint AS total_cnt,
         COALESCE(a.rare_kinds,0)::bigint AS rare_kinds,
         COALESCE(a.rare_total,0)::bigint AS rare_total,
         COALESCE(sp.rare_split,'{}'::jsonb) AS rare_split,
         md5(s.got::text) AS fp,
         CASE WHEN p_metric = 'cards' THEN COALESCE(a.cards_cnt,0)
              WHEN p_metric = 'rare'  THEN COALESCE(a.rare_kinds,0)
              WHEN p_metric = 'total' THEN COALESCE(a.total_cnt,0)
              WHEN p_metric = 'lv'    THEN s.lv_val
              WHEN p_metric = 'draws' THEN s.draws_val
              ELSE 0::bigint END AS val
  FROM src s
  LEFT JOIN agg a ON a.code = s.code
  LEFT JOIN split sp ON sp.code = s.code
  WHERE (p_metric IN ('cards','total','rare') AND s.has_got)
     OR (p_metric = 'lv'    AND s.has_lv)
     OR (p_metric = 'draws' AND s.has_draw)
),
keyed AS (
  SELECT *, CASE WHEN total_cnt > 0 THEN coalesce(uid, CASE WHEN draws_val >= 50 THEN 'd:'||draws_val::text END, fp) ELSE 'code:'||code END AS dk
  FROM base
),
dedup AS (
  SELECT *, row_number() OVER (PARTITION BY dk ORDER BY val DESC, total_cnt DESC, upd DESC NULLS LAST) AS dup FROM keyed
),
ranked AS (
  SELECT code, nick, val, cards_cnt, total_cnt, rare_kinds, rare_total, rare_split, lv_val, draws_val,
         row_number() OVER (ORDER BY val DESC, total_cnt DESC, rare_kinds DESC, code ASC) AS rank
  FROM dedup WHERE dup = 1
),
top AS (SELECT * FROM ranked WHERE rank <= LEAST(COALESCE(p_limit,50),100) ORDER BY rank),
mine AS (SELECT * FROM ranked WHERE code = p_code)
SELECT jsonb_build_object(
  'metric', p_metric,
  'total', (SELECT count(*) FROM ranked),
  'rareMax', (SELECT count(*) FROM public.xs_card_rare_v1 rr
               WHERE rr.rare IN ('UR','X','H','SX','SH','ZR')
                 AND rr.key = ANY((SELECT keys FROM pool))),
  'poolMax', (SELECT count(*) FROM unnest((SELECT keys FROM pool)) k
               WHERE NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = k)),
  'rows', COALESCE((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.rank) FROM top t),'[]'::jsonb),
  'me', (SELECT to_jsonb(m) FROM mine m)
) $function$;
