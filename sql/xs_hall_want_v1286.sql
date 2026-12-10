-- ============================================================
-- v12.86 换卡大厅：指定换入卡（挂主写「想换到哪张」，别人只能用那张换）
-- 背景：原来挂单的「想要」只是 40 字文本，换的人随便挑一张自己的卡也能换走，
--       挂主想求那张反而换不到，吃亏。现在 want_key 落到服务端强制校验。
-- 兼容：xs_hall_put_v1 第五个参数带默认值，旧客户端只传 4 个参数仍能挂（不限定）。
-- 幂等：ADD COLUMN IF NOT EXISTS / CREATE OR REPLACE，可重复执行。
-- ============================================================

ALTER TABLE public.xs_hall_list_v1 ADD COLUMN IF NOT EXISTS want_key text;

-- 旧的 4 参数版本与新版本会构成重载，先删掉，避免 PostgREST 选错候选
DROP FUNCTION IF EXISTS public.xs_hall_put_v1(text,text,text,text);

CREATE OR REPLACE FUNCTION public.xs_hall_put_v1(p_code text, p_card_key text, p_nick text, p_want text, p_want_key text DEFAULT NULL::text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE v_has int; v_id bigint; v_wk text;
BEGIN
  IF p_code IS NULL OR length(p_code)<4 THEN RAISE EXCEPTION 'bad code'; END IF;
  IF p_card_key IS NULL OR length(p_card_key)<1 THEN RAISE EXCEPTION 'bad card'; END IF;
  v_wk := NULLIF(btrim(coalesce(p_want_key,'')),'');
  IF v_wk IS NOT NULL AND (length(v_wk)>80 OR v_wk=p_card_key) THEN RAISE EXCEPTION 'want equals offer'; END IF;
  SELECT COALESCE((data->'got'->>p_card_key)::int,0) INTO v_has FROM xs_saves WHERE code=p_code;
  IF COALESCE(v_has,0)<1 THEN RAISE EXCEPTION '你已没有这张卡了'; END IF;
  IF EXISTS(SELECT 1 FROM xs_hall_list_v1 WHERE code=p_code AND card_key=p_card_key AND status='open') THEN
    RAISE EXCEPTION '这张卡已挂在大厅';
  END IF;
  INSERT INTO xs_hall_list_v1(code,card_key,nick,want,want_key)
    VALUES(p_code,p_card_key,NULLIF(btrim(coalesce(p_nick,'')),''),left(coalesce(p_want,''),40),v_wk)
    RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok',true,'id',v_id,'want_key',v_wk);
END $fn$;
GRANT EXECUTE ON FUNCTION public.xs_hall_put_v1(text,text,text,text,text) TO anon, authenticated;

-- 换走：挂单写了 want_key 就只能用那张卡，别的卡一律拒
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
  IF COALESCE(v_has,0)<1 THEN RAISE EXCEPTION '你已没有这张卡了'; END IF;
  SELECT COALESCE((data->'got'->>v_row.card_key)::int,0) INTO v_has FROM xs_saves WHERE code=v_row.code;
  IF COALESCE(v_has,0)<1 THEN
    UPDATE xs_hall_list_v1 SET status='cancelled' WHERE id=p_id;
    RAISE EXCEPTION '对方已经没有这张卡了';
  END IF;
  v_mynick := NULLIF(btrim(coalesce(p_nick,'')),'');
  v_token := upper(substring(md5(random()::text||clock_timestamp()::text||p_code) from 1 for 6));
  v_token := translate(v_token,'0O1I','ABCDE');
  INSERT INTO xs_trades_v1(token,from_code,from_key,from_nick,to_code,to_key,to_nick,status,done_at)
    VALUES(v_token,p_code,p_my_key,v_mynick,v_row.code,v_row.card_key,v_row.nick,'done',now());
  UPDATE xs_hall_list_v1 SET status='taken', taken_at=now() WHERE id=p_id AND status='open';
  RETURN jsonb_build_object('ok',true,'got_key',v_row.card_key,'from_key',p_my_key,'want_key',v_wk);
END $fn$;

-- 列表 / 我的挂单都带回 want_key
CREATE OR REPLACE FUNCTION public.xs_hall_list_v1(p_code text, p_limit int)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE arr jsonb := '[]'::jsonb;
BEGIN
  IF p_code IS NULL OR length(p_code)<4 THEN RAISE EXCEPTION 'bad code'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'code',code,'card_key',card_key,'nick',nick,'want',want,'want_key',want_key,'created_at',created_at)
      ORDER BY created_at DESC),'[]'::jsonb)
    INTO arr FROM (
      SELECT * FROM xs_hall_list_v1
      WHERE status='open' AND code<>p_code
      ORDER BY created_at DESC
      LIMIT least(coalesce(p_limit,50),50)
    ) t;
  RETURN arr;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_hall_mine_v1(p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE arr jsonb := '[]'::jsonb;
BEGIN
  IF p_code IS NULL OR length(p_code)<4 THEN RAISE EXCEPTION 'bad code'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'card_key',card_key,'want',want,'want_key',want_key,'status',status,
      'created_at',created_at,'taken_at',taken_at) ORDER BY created_at DESC),'[]'::jsonb)
    INTO arr FROM xs_hall_list_v1 WHERE code=p_code;
  RETURN arr;
END $fn$;
