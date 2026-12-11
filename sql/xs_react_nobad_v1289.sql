-- v12.89 卡面去掉「踩」：服务端不再接受 kind='bad'
-- 撤销（p_kind = ''）仍允许，历史 bad 票由前端打开该卡时静默撤回
CREATE OR REPLACE FUNCTION public.xs_react_v1(p_key text, p_kind text, p_dev text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_key IS NULL OR length(p_key) < 1 OR length(p_key) > 80 THEN RAISE EXCEPTION 'bad key'; END IF;
  IF p_dev IS NULL OR length(p_dev) < 4 OR length(p_dev) > 64 THEN RAISE EXCEPTION 'bad dev'; END IF;
  IF p_kind IS NULL OR p_kind = '' THEN
    DELETE FROM xs_card_react WHERE card_key = p_key AND dev = p_dev;
  ELSE
    -- v12.89：卡面只保留赞 / 心，踩不再接受（历史数据仍在表内，仅不再展示与累加）
    IF p_kind NOT IN ('like','love') THEN RAISE EXCEPTION 'bad kind'; END IF;
    INSERT INTO xs_card_react(card_key, dev, kind) VALUES (p_key, p_dev, p_kind)
      ON CONFLICT (card_key, dev) DO UPDATE SET kind = EXCLUDED.kind, ts = now();
  END IF;
  RETURN jsonb_build_object(
    'like', (SELECT count(*) FROM xs_card_react WHERE card_key = p_key AND kind = 'like'),
    'love', (SELECT count(*) FROM xs_card_react WHERE card_key = p_key AND kind = 'love'),
    'bad',  (SELECT count(*) FROM xs_card_react WHERE card_key = p_key AND kind = 'bad'),
    'mine', coalesce((SELECT kind FROM xs_card_react WHERE card_key = p_key AND dev = p_dev), ''));
END $function$;
