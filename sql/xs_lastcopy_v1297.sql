-- ============================================================
-- v12.97 换卡孤卡保护（服务端硬兜底）：任何送出去的卡（换出/挂出/投入）必须持有 ≥2 张，
-- 换走唯一一张会让玩家永久失去该卡。前端已同步显示持有张数并禁用仅 1 张的卡。
-- 已挂出的旧单若挂主现在不足 2 张：被换时自动下架；口令换发起方不足 2 张：接单时自动作废。
-- 幂等：CREATE OR REPLACE，可重复执行。
-- ============================================================

CREATE OR REPLACE FUNCTION public.xs_trade_create_v1(p_from_code text, p_from_key text, p_nick text, p_want text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_token text; v_has int; v_nick text;
BEGIN
  IF p_from_code IS NULL OR length(p_from_code) < 4 THEN RAISE EXCEPTION 'bad code'; END IF;
  IF p_from_key IS NULL OR length(p_from_key) < 1 THEN RAISE EXCEPTION 'bad card'; END IF;
  SELECT COALESCE((data->'got'->>p_from_key)::int,0), COALESCE(data->>'nick','')
    INTO v_has, v_nick FROM xs_saves WHERE code=p_from_code;
  IF v_has IS NULL THEN RAISE EXCEPTION 'cloud save not found'; END IF;
  IF v_has < 2 THEN RAISE EXCEPTION '只有 1 张的卡不能换出（至少留 1 张）'; END IF;
  v_nick := NULLIF(btrim(coalesce(p_nick,'')),'');
  IF v_nick IS NULL THEN v_nick := NULLIF(btrim(coalesce((SELECT data->>'nick' FROM xs_saves WHERE code=p_from_code),'')),''); END IF;
  LOOP
    v_token := upper(substring(md5(random()::text||clock_timestamp()::text||p_from_code) from 1 for 6));
    v_token := translate(v_token,'0O1I','ABCDE');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM xs_trades_v1 WHERE token=v_token);
  END LOOP;
  INSERT INTO xs_trades_v1(token,from_code,from_key,from_nick,want_note,status)
  VALUES (v_token,p_from_code,p_from_key,coalesce(v_nick,p_from_code),left(coalesce(p_want,''),40),'pending');
  RETURN jsonb_build_object('ok',true,'token',v_token);
END $$;

CREATE OR REPLACE FUNCTION public.xs_trade_accept_v1(p_token text, p_to_code text, p_to_key text, p_nick text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record; v_has int; v_nick text;
BEGIN
  IF p_to_code IS NULL OR length(p_to_code)<4 THEN RAISE EXCEPTION 'bad code'; END IF;
  IF p_to_key IS NULL OR length(p_to_key)<1 THEN RAISE EXCEPTION 'bad card'; END IF;
  SELECT * INTO r FROM xs_trades_v1 WHERE token=upper(btrim(p_token)) AND status='pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'trade not found or closed'; END IF;
  IF r.from_code = p_to_code THEN RAISE EXCEPTION 'cannot trade with yourself'; END IF;
  IF r.from_key = p_to_key THEN RAISE EXCEPTION 'cannot swap same card'; END IF;
  IF r.created_at < now() - interval '7 days' THEN
    UPDATE xs_trades_v1 SET status='expired' WHERE id=r.id; RAISE EXCEPTION 'trade expired';
  END IF;
  SELECT COALESCE((data->'got'->>p_to_key)::int,0), COALESCE(data->>'nick','')
    INTO v_has, v_nick FROM xs_saves WHERE code=p_to_code;
  IF v_has IS NULL THEN RAISE EXCEPTION 'cloud save not found'; END IF;
  IF v_has < 2 THEN RAISE EXCEPTION '只有 1 张的卡不能换出（至少留 1 张）'; END IF;
  SELECT COALESCE((data->'got'->>r.from_key)::int,0) INTO v_has FROM xs_saves WHERE code=r.from_code;
  IF COALESCE(v_has,0) < 2 THEN
    UPDATE xs_trades_v1 SET status='failed' WHERE id=r.id; RAISE EXCEPTION '对方已不足 2 张，这单已作废';
  END IF;
  v_nick := NULLIF(btrim(coalesce(p_nick,'')),'');
  UPDATE xs_trades_v1
     SET to_code=p_to_code, to_key=p_to_key,
         to_nick=coalesce(v_nick,p_to_code), status='done', done_at=now()
   WHERE id=r.id AND status='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'trade already closed'; END IF;
  RETURN jsonb_build_object('ok',true,'token',r.token,'from_code',r.from_code,'from_key',r.from_key,
    'to_code',p_to_code,'to_key',p_to_key,'from_nick',r.from_nick,'to_nick',coalesce(v_nick,p_to_code));
END $$;

CREATE OR REPLACE FUNCTION public.xs_hall_put_v1(p_code text, p_card_key text, p_nick text, p_want text, p_want_key text DEFAULT NULL::text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE v_has int; v_id bigint; v_wk text;
BEGIN
  IF p_code IS NULL OR length(p_code)<4 THEN RAISE EXCEPTION 'bad code'; END IF;
  IF p_card_key IS NULL OR length(p_card_key)<1 THEN RAISE EXCEPTION 'bad card'; END IF;
  v_wk := NULLIF(btrim(coalesce(p_want_key,'')),'');
  IF v_wk IS NOT NULL AND (length(v_wk)>80 OR v_wk=p_card_key) THEN RAISE EXCEPTION 'want equals offer'; END IF;
  SELECT COALESCE((data->'got'->>p_card_key)::int,0) INTO v_has FROM xs_saves WHERE code=p_code;
  IF COALESCE(v_has,0)<2 THEN RAISE EXCEPTION '只有 1 张的卡不能挂出（至少留 1 张）'; END IF;
  IF EXISTS(SELECT 1 FROM xs_hall_list_v1 WHERE code=p_code AND card_key=p_card_key AND status='open') THEN
    RAISE EXCEPTION '这张卡已挂在大厅';
  END IF;
  INSERT INTO xs_hall_list_v1(code,card_key,nick,want,want_key)
    VALUES(p_code,p_card_key,NULLIF(btrim(coalesce(p_nick,'')),''),left(coalesce(p_want,''),40),v_wk)
    RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok',true,'id',v_id,'want_key',v_wk);
END $fn$;
GRANT EXECUTE ON FUNCTION public.xs_hall_put_v1(text,text,text,text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.xs_hall_take_v1(p_code text, p_id bigint, p_my_key text, p_nick text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE
  v_row record; v_has int; v_token text; v_mynick text; v_wk text;
BEGIN
  IF p_code IS NULL OR length(p_code)<4 THEN RAISE EXCEPTION 'bad code'; END IF;
  IF p_my_key IS NULL OR length(p_my_key)<1 THEN RAISE EXCEPTION 'bad card'; END IF;
  SELECT * INTO v_row FROM xs_hall_list_v1 WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR v_row.status<>'open' THEN RAISE EXCEPTION '挂单已被换走'; END IF;
  IF v_row.code=p_code THEN RAISE EXCEPTION '不能换自己的挂单'; END IF;
  v_wk := NULLIF(btrim(coalesce(v_row.want_key,'')),'');
  IF v_wk IS NOT NULL AND v_wk<>p_my_key THEN RAISE EXCEPTION 'hall only accepts the wanted card'; END IF;
  IF v_row.card_key=p_my_key THEN RAISE EXCEPTION '不能换同一张卡'; END IF;
  SELECT COALESCE((data->'got'->>p_my_key)::int,0) INTO v_has FROM xs_saves WHERE code=p_code;
  IF COALESCE(v_has,0)<2 THEN RAISE EXCEPTION '只有 1 张的卡不能换出（至少留 1 张）'; END IF;
  SELECT COALESCE((data->'got'->>v_row.card_key)::int,0) INTO v_has FROM xs_saves WHERE code=v_row.code;
  IF COALESCE(v_has,0)<2 THEN
    UPDATE xs_hall_list_v1 SET status='cancelled' WHERE id=p_id;
    RAISE EXCEPTION '对方已不足 2 张，这单已自动下架';
  END IF;
  v_mynick := NULLIF(btrim(coalesce(p_nick,'')),'');
  v_token := upper(substring(md5(random()::text||clock_timestamp()::text||p_code) from 1 for 6));
  v_token := translate(v_token,'0O1I','ABCDE');
  INSERT INTO xs_trades_v1(token,from_code,from_key,from_nick,to_code,to_key,to_nick,status,done_at)
    VALUES(v_token,p_code,p_my_key,v_mynick,v_row.code,v_row.card_key,v_row.nick,'done',now());
  UPDATE xs_hall_list_v1 SET status='taken', taken_at=now() WHERE id=p_id AND status='open';
  RETURN jsonb_build_object('ok',true,'got_key',v_row.card_key,'from_key',p_my_key,'want_key',v_wk);
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_mjr_put_v1(p_code text, p_card_key text, p_nick text, p_rare text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE
  v_sr text[] := ARRAY['SR','SSR','UR','X','ZR','H','SH','SX'];
  v_real text; v_has int; v_my_id bigint; v_other record;
  v_token text; v_matched boolean := false; v_got text; v_mynick text;
BEGIN
  IF p_code IS NULL OR length(p_code)<4 THEN RAISE EXCEPTION 'bad code'; END IF;
  IF p_card_key IS NULL OR length(p_card_key)<1 THEN RAISE EXCEPTION 'bad card'; END IF;
  IF p_rare IS NULL OR NOT (p_rare = ANY(v_sr)) THEN RAISE EXCEPTION '仅限 SR 及以上'; END IF;
  SELECT rare INTO v_real FROM xs_card_rare_v1 WHERE key=p_card_key;
  IF v_real IS NULL OR NOT (v_real = ANY(v_sr)) THEN RAISE EXCEPTION '这张卡不满足 SR+'; END IF;
  SELECT COALESCE((data->'got'->>p_card_key)::int,0) INTO v_has FROM xs_saves WHERE code=p_code;
  IF COALESCE(v_has,0)<2 THEN RAISE EXCEPTION '只有 1 张的卡不能投入（至少留 1 张）'; END IF;
  IF EXISTS(SELECT 1 FROM xs_mjr_pool_v1 WHERE code=p_code AND card_key=p_card_key AND status='waiting') THEN
    RAISE EXCEPTION '这张卡已在池中';
  END IF;
  v_mynick := NULLIF(btrim(coalesce(p_nick,'')),'');
  INSERT INTO xs_mjr_pool_v1(code,card_key,nick,rare) VALUES(p_code,p_card_key,v_mynick,v_real) RETURNING id INTO v_my_id;
  PERFORM pg_advisory_xact_lock(hashtext('xs_mjr_match'));
  LOOP
    SELECT * INTO v_other FROM xs_mjr_pool_v1
      WHERE status='waiting' AND code<>p_code
      ORDER BY created_at, id
      FOR UPDATE SKIP LOCKED LIMIT 1;
    IF NOT FOUND THEN EXIT; END IF;
    SELECT COALESCE((data->'got'->>v_other.card_key)::int,0) INTO v_has FROM xs_saves WHERE code=v_other.code;
    IF COALESCE(v_has,0)<2 THEN
      UPDATE xs_mjr_pool_v1 SET status='cancelled' WHERE id=v_other.id;
      CONTINUE;
    END IF;
    v_token := upper(substring(md5(random()::text||clock_timestamp()::text||p_code) from 1 for 6));
    v_token := translate(v_token,'0O1I','ABCDE');
    INSERT INTO xs_trades_v1(token,from_code,from_key,from_nick,to_code,to_key,to_nick,status,done_at)
      VALUES(v_token,p_code,p_card_key,v_mynick,v_other.code,v_other.card_key,v_other.nick,'done',now());
    UPDATE xs_mjr_pool_v1 SET status='matched', matched_at=now() WHERE id IN (v_my_id, v_other.id);
    v_matched := true; v_got := v_other.card_key;
    EXIT;
  END LOOP;
  RETURN jsonb_build_object('ok',true,'matched',v_matched,'got_key',v_got,'rare',v_real,'pool_id',v_my_id);
END $fn$;
