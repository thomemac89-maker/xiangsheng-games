-- v12.56 玩家间换卡机制：云端交易表 + 函数
-- 设计：服务端只做撮合/校验/记账，不直接改存档快照；双方客户端各自增量应用（扣出卡、加进卡），
--       用交易 id 去重，不整包覆盖，杜绝吞卡。身份 = 存档码（xs_saves.code）。
-- 应用 ID: wbapp_SyoIU1bJJNd8mDXQSrW1tE

-- 1. 交易表（已建）
CREATE TABLE IF NOT EXISTS public.xs_trades_v1 (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  from_code TEXT NOT NULL,
  from_key TEXT NOT NULL,
  from_nick TEXT,
  want_note text DEFAULT '',
  to_code TEXT,
  to_key TEXT,
  to_nick TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  done_at TIMESTAMPTZ
);
ALTER TABLE public.xs_trades_v1 ADD COLUMN IF NOT EXISTS want_note text DEFAULT '';

-- 2. 发起：校验发起方云端存档确有该卡，生成 6 位一次性口令码，写 pending 单
CREATE OR REPLACE FUNCTION public.xs_trade_create_v1(p_from_code text, p_from_key text, p_nick text, p_want text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_token text; v_has int; v_nick text;
BEGIN
  IF p_from_code IS NULL OR length(p_from_code) < 4 THEN RAISE EXCEPTION 'bad code'; END IF;
  IF p_from_key IS NULL OR length(p_from_key) < 1 THEN RAISE EXCEPTION 'bad card'; END IF;
  SELECT COALESCE((data->'got'->>p_from_key)::int,0), COALESCE(data->>'nick','')
    INTO v_has, v_nick FROM xs_saves WHERE code=p_from_code;
  IF v_has IS NULL THEN RAISE EXCEPTION 'cloud save not found'; END IF;
  IF v_has < 1 THEN RAISE EXCEPTION 'you do not own this card'; END IF;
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

-- 3. 查询：接受方输口令码看对方要出的卡（小写也认，7 天过期）
CREATE OR REPLACE FUNCTION public.xs_trade_query_v1(p_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record; v_has int;
BEGIN
  IF p_token IS NULL OR length(trim(p_token))<4 THEN RAISE EXCEPTION 'bad token'; END IF;
  SELECT * INTO r FROM xs_trades_v1 WHERE token=upper(btrim(p_token)) AND status='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'trade not found or closed'; END IF;
  IF r.created_at < now() - interval '7 days' THEN
    UPDATE xs_trades_v1 SET status='expired' WHERE id=r.id AND status='pending';
    RAISE EXCEPTION 'trade expired';
  END IF;
  SELECT COALESCE((data->'got'->>r.from_key)::int,0) INTO v_has FROM xs_saves WHERE code=r.from_code;
  RETURN jsonb_build_object('ok',true,'token',r.token,'from_nick',r.from_nick,'from_key',r.from_key,
    'want_note',COALESCE(r.want_note,''),'maker_has',COALESCE(v_has,0),'created_at',r.created_at);
END $$;

-- 4. 接受：状态机 + 防作弊（自换/同卡/无卡/发起方已用掉），FOR UPDATE 防并发抢单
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
  IF v_has < 1 THEN RAISE EXCEPTION 'you do not own this card'; END IF;
  SELECT COALESCE((data->'got'->>r.from_key)::int,0) INTO v_has FROM xs_saves WHERE code=r.from_code;
  IF COALESCE(v_has,0) < 1 THEN
    UPDATE xs_trades_v1 SET status='failed' WHERE id=r.id; RAISE EXCEPTION 'maker no longer owns the card';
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

-- 5. 我的交易列表（客户端增量同步的数据源）
CREATE OR REPLACE FUNCTION public.xs_trade_mine_v1(p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE arr jsonb := '[]'::jsonb;
BEGIN
  IF p_code IS NULL OR length(p_code)<4 THEN RAISE EXCEPTION 'bad code'; END IF;
  SELECT coalesce(jsonb_agg(x ORDER BY (x->>'created_at') DESC), '[]'::jsonb) INTO arr
  FROM (
    SELECT jsonb_build_object(
      'id',id,'token',token,'status',status,
      'from_code',from_code,'from_key',from_key,'from_nick',from_nick,
      'to_code',to_code,'to_key',to_key,'to_nick',to_nick,
      'created_at',created_at,'done_at',done_at
    ) AS x, created_at
    FROM xs_trades_v1 WHERE from_code=p_code OR to_code=p_code
  ) t;
  RETURN arr;
END $$;

-- 6. 发起方取消 pending 单
CREATE OR REPLACE FUNCTION public.xs_trade_cancel_v1(p_token text, p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF p_token IS NULL OR p_code IS NULL THEN RAISE EXCEPTION 'bad args'; END IF;
  UPDATE xs_trades_v1 SET status='cancelled'
   WHERE token=upper(btrim(p_token)) AND from_code=p_code AND status='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'trade not found or not cancellable'; END IF;
  RETURN jsonb_build_object('ok',true);
END $$;

-- 7. 权限
GRANT EXECUTE ON FUNCTION public.xs_trade_create_v1(text,text,text,text),
  public.xs_trade_query_v1(text), public.xs_trade_accept_v1(text,text,text,text),
  public.xs_trade_mine_v1(text), public.xs_trade_cancel_v1(text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xs_trade_mine_v1(text) TO anon, authenticated;
