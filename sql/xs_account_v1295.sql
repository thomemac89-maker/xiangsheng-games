-- v12.95 账号机制完善：存档唯一指纹 / 登记时间 / 昵称不限次（30s 节流）/ 换码=迁移 / 榜单 v3（总卡数+稀有卡+详情）
-- 1) 列
ALTER TABLE public.xs_saves ADD COLUMN IF NOT EXISTS uid text;
ALTER TABLE public.xs_saves ADD COLUMN IF NOT EXISTS created_at timestamptz;
ALTER TABLE public.xs_saves ADD COLUMN IF NOT EXISTS nick_at timestamptz;

-- 2) 老号登记时间：只认能查到的证据（换卡大厅挂单 / 交易记录里最早一条），查不到留 NULL，不猜
UPDATE public.xs_saves s
   SET created_at = sub.first_at
  FROM (
    SELECT code, min(first_at) AS first_at FROM (
      SELECT code, min(created_at) AS first_at FROM public.xs_hall_list_v1 WHERE code IS NOT NULL GROUP BY code
      UNION ALL
      SELECT from_code AS code, min(created_at) FROM public.xs_trades_v1 WHERE from_code IS NOT NULL GROUP BY from_code
      UNION ALL
      SELECT to_code AS code, min(created_at) FROM public.xs_trades_v1 WHERE to_code IS NOT NULL GROUP BY to_code
    ) x GROUP BY code
  ) sub
 WHERE s.code = sub.code AND s.created_at IS NULL;

-- 3) 存档写入：同指纹绑定唯一码；昵称以服务端为准（避免老设备整包覆盖把新昵称冲回去）；首次写入定格 created_at
DROP FUNCTION IF EXISTS public.xs_save_put(text, jsonb);
CREATE OR REPLACE FUNCTION public.xs_save_put(p_code text, p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid text; v_other text; v_uid_now text;
BEGIN
  IF p_code IS NULL OR length(p_code) < 4 THEN RAISE EXCEPTION 'bad code'; END IF;
  v_uid := nullif(btrim(coalesce(p_data->>'__uid','')),'');
  IF v_uid IS NOT NULL THEN
    SELECT code INTO v_other FROM public.xs_saves WHERE uid = v_uid AND code <> p_code LIMIT 1;
    IF v_other IS NOT NULL THEN
      RAISE EXCEPTION '这份存档已经绑在存档码「%」上，不能复制成第二个号。要换码请用「换成新存档码」（旧码作废、数据迁移过去）', v_other;
    END IF;
  END IF;
  INSERT INTO public.xs_saves(code, data, ua, uid, created_at)
  VALUES (
    p_code, p_data,
    left(coalesce(current_setting('request.headers', true)::json->>'user-agent',''),200),
    v_uid, now()
  )
  ON CONFLICT (code) DO UPDATE
    SET data = EXCLUDED.data ||
               (CASE WHEN xs_saves.nick_at IS NOT NULL AND (xs_saves.data ? 'nick')
                     THEN jsonb_build_object('nick', xs_saves.data->>'nick')
                     ELSE '{}'::jsonb END),
        uid = coalesce(xs_saves.uid, EXCLUDED.uid),
        updated_at = now();
  SELECT uid INTO v_uid_now FROM public.xs_saves WHERE code = p_code;
  RETURN jsonb_build_object('ok', true, 'code', p_code, 'uid', v_uid_now);
END $function$;

-- 4) 昵称：不再按 updated_at 节流（自动备份一直在刷新它，导致永远改不了）；改用 nick_at，30 秒一次
CREATE OR REPLACE FUNCTION public.xs_nick_set_v1(p_code text, p_nick text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_nick text; v_cur text; v_at timestamptz;
BEGIN
  IF p_code IS NULL OR length(p_code) < 4 THEN RAISE EXCEPTION 'bad code'; END IF;
  v_nick := btrim(coalesce(p_nick,''));
  IF length(v_nick) < 1 OR length(v_nick) > 12 THEN RAISE EXCEPTION '昵称 1~12 个字'; END IF;
  IF v_nick ~ '[\x00-\x1f\x7f]' THEN RAISE EXCEPTION '昵称里有非法字符'; END IF;
  SELECT data->>'nick', nick_at INTO v_cur, v_at FROM public.xs_saves WHERE code = p_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF v_cur IS DISTINCT FROM v_nick AND v_at IS NOT NULL AND v_at > now() - interval '30 seconds' THEN
    RAISE EXCEPTION '昵称 30 秒内只能改一次，稍等一下再点保存';
  END IF;
  UPDATE public.xs_saves
     SET data = coalesce(data,'{}'::jsonb) || jsonb_build_object('nick', v_nick),
         nick_at = now()
   WHERE code = p_code;
  RETURN jsonb_build_object('ok', true, 'code', p_code, 'nick', v_nick);
END $function$;

-- 5) 换存档码 = 迁移（不是复制）：新码被占用直接拒；旧码原地消失；挂单/交易里的码一起改
CREATE OR REPLACE FUNCTION public.xs_code_rename_v1(p_old text, p_new text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_ct int;
BEGIN
  IF p_old IS NULL OR p_new IS NULL THEN RAISE EXCEPTION 'bad code'; END IF;
  p_new := btrim(p_new);
  IF length(p_new) < 4 OR length(p_new) > 12 THEN RAISE EXCEPTION '存档码 4~12 位'; END IF;
  IF p_new ~ '\s' OR p_new ~ '[\x00-\x1f\x7f]' THEN RAISE EXCEPTION '存档码不能有空格或特殊字符'; END IF;
  IF p_new = p_old THEN RAISE EXCEPTION '新旧存档码一样'; END IF;
  IF EXISTS (SELECT 1 FROM public.xs_saves WHERE code = p_new) THEN
    RAISE EXCEPTION '存档码「%」已经有人用了，换一个', p_new;
  END IF;
  SELECT count(*) INTO v_ct FROM public.xs_saves WHERE code = p_old;
  IF v_ct = 0 THEN RAISE EXCEPTION 'not found'; END IF;
  UPDATE public.xs_saves
     SET code = p_new,
         data = data || jsonb_build_object('cloud',
                  coalesce(data->'cloud','{}'::jsonb) || jsonb_build_object('code', p_new))
   WHERE code = p_old;
  UPDATE public.xs_hall_list_v1 SET code = p_new WHERE code = p_old;
  UPDATE public.xs_trades_v1 SET from_code = p_new WHERE from_code = p_old;
  UPDATE public.xs_trades_v1 SET to_code   = p_new WHERE to_code   = p_old;
  RETURN jsonb_build_object('ok', true, 'old', p_old, 'new', p_new);
END $function$;

-- 6) 榜单 v3：指标 total(总卡数) / rare(稀有种数，上限即卡池) / cards / lv / draws 兼容；
--    每行带详情（集卡种数、总卡数、稀有种数与张数、等级、抽卡数）；
--    同一份存档只上一次榜：有 uid 按 uid 去重，没 uid 按卡库指纹去重（空卡库不参与去重）
CREATE OR REPLACE FUNCTION public.xs_leaderboard_v2(p_metric text, p_limit integer, p_code text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
WITH km AS (
  SELECT (SELECT jsonb_object_agg(k,1) FROM jsonb_array_elements_text(
            (SELECT list FROM public.xs_cardkeys_v1 WHERE id=1 AND jsonb_typeof(list)='array')) k) AS m
), src AS (
  SELECT s.code AS code, s.uid AS uid,
         coalesce(nullif(btrim(s.data->>'nick'),''), s.code) AS nick,
         CASE WHEN jsonb_typeof(s.data->'got')='object' THEN s.data->'got' ELSE '{}'::jsonb END AS got,
         (s.data ? 'got') AS has_got, (s.data ? 'lv') AS has_lv, (s.data ? 'draws') AS has_draw,
         COALESCE((s.data->>'lv')::bigint,0) AS lv_val,
         COALESCE((s.data->>'draws')::bigint,0) AS draws_val,
         s.updated_at AS upd
  FROM public.xs_saves s
  WHERE s.data IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.xs_leaderboard_excluded_v1 e WHERE e.code = s.code)
), agg AS (
  SELECT code, uid, nick, has_got, has_lv, has_draw, lv_val, draws_val, upd,
    COALESCE((SELECT count(*) FROM jsonb_each(got) g
               WHERE jsonb_typeof(g.value)='number' AND (g.value)::text::bigint >= 1
                 AND NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = g.key)
                 AND ((SELECT m FROM km) IS NULL OR ((SELECT m FROM km) ? g.key))),0)::bigint AS cards_cnt,
    COALESCE((SELECT sum((g.value)::text::bigint) FROM jsonb_each(got) g
               WHERE jsonb_typeof(g.value)='number' AND (g.value)::text::bigint >= 1
                 AND NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = g.key)
                 AND ((SELECT m FROM km) IS NULL OR ((SELECT m FROM km) ? g.key))),0)::bigint AS total_cnt,
    COALESCE((SELECT count(*) FROM jsonb_each(got) g JOIN public.xs_card_rare_v1 rr ON rr.key = g.key
               WHERE jsonb_typeof(g.value)='number' AND (g.value)::text::bigint >= 1
                 AND rr.rare IN ('UR','X','H','SX','SH','ZR')
                 AND NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = g.key)),0)::bigint AS rare_kinds,
    COALESCE((SELECT sum((g.value)::text::bigint) FROM jsonb_each(got) g JOIN public.xs_card_rare_v1 rr ON rr.key = g.key
               WHERE jsonb_typeof(g.value)='number' AND (g.value)::text::bigint >= 1
                 AND rr.rare IN ('UR','X','H','SX','SH','ZR')
                 AND NOT EXISTS (SELECT 1 FROM public.xs_card_removed_v1 r WHERE r.key = g.key)),0)::bigint AS rare_total,
    md5(got::text) AS fp
  FROM src
), base AS (
  SELECT code, uid, nick, cards_cnt, total_cnt, rare_kinds, rare_total, lv_val, draws_val, upd,
    CASE WHEN p_metric = 'cards' THEN cards_cnt
         WHEN p_metric = 'total' THEN total_cnt
         WHEN p_metric = 'rare'  THEN rare_kinds
         WHEN p_metric = 'lv'    THEN lv_val
         WHEN p_metric = 'draws' THEN draws_val
         ELSE 0::bigint END AS val
  FROM agg
  WHERE (p_metric IN ('cards','total','rare') AND has_got)
     OR (p_metric = 'lv'    AND has_lv)
     OR (p_metric = 'draws' AND has_draw)
), keyed AS (
  /* 同一份存档只上一次榜：优先按存档指纹 uid；老号没有 uid 时按「抽卡次数完全相同」判定同源
     （四十万次抽卡撞出同一个数字基本不可能，实测就是复制号），再退到卡库指纹 */
  SELECT *, CASE WHEN total_cnt > 0 THEN coalesce(uid, CASE WHEN draws_val >= 50 THEN 'd:'||draws_val::text END, fp)
                 ELSE 'code:'||code END AS dk FROM base
), dedup AS (
  SELECT *, row_number() OVER (PARTITION BY dk ORDER BY val DESC, total_cnt DESC, upd DESC NULLS LAST) AS dup
  FROM keyed
), ranked AS (
  SELECT code, nick, val, cards_cnt, total_cnt, rare_kinds, rare_total, lv_val, draws_val,
         row_number() OVER (ORDER BY val DESC, total_cnt DESC, rare_kinds DESC, code ASC) AS rank
  FROM dedup WHERE dup = 1
), top AS (
  SELECT * FROM ranked WHERE rank <= LEAST(COALESCE(p_limit,50),100) ORDER BY rank
), mine AS (
  SELECT * FROM ranked WHERE code = p_code
)
SELECT jsonb_build_object(
  'metric', p_metric,
  'total', (SELECT count(*) FROM ranked),
  'rows', COALESCE((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.rank) FROM top t),'[]'::jsonb),
  'me', (SELECT to_jsonb(m) FROM mine m)
) $function$;

REVOKE ALL ON FUNCTION public.xs_code_rename_v1(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.xs_code_rename_v1(text,text) TO anon, authenticated;
