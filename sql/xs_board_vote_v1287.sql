-- ============================================================
-- v12.87 留言板点赞 / 点踩：一人一条一票，可换可撤；踩到 10 个人自动下架
-- 原则：下架 = 置 hidden（前台不再出现），行永远不删，审查端仍能看全量。
-- 权限：新表对 anon / authenticated 全部 REVOKE，只暴露两个 SECURITY DEFINER 函数。
-- 幂等：IF NOT EXISTS / CREATE OR REPLACE，可重复执行。
-- ============================================================

CREATE TABLE IF NOT EXISTS public.xs_board_react_v1(
  board_id bigint NOT NULL,
  dev text NOT NULL,
  kind text NOT NULL,
  ts timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT xs_board_react_pk PRIMARY KEY (board_id, dev),
  CONSTRAINT xs_board_react_kind CHECK (kind IN ('up','down'))
);
REVOKE ALL ON public.xs_board_react_v1 FROM anon, authenticated;

-- 投票：p_kind = 'up' / 'down' / ''（空即取消）
-- 返回缇计、我的选择、是否触发了下架。踩到 BD_HIDE=10 人即 hidden=true。
CREATE OR REPLACE FUNCTION public.xs_board_vote_v1(p_id bigint, p_kind text, p_dev text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE
  v_up int := 0; v_down int := 0; v_mine text; v_hide int := 10; v_msg text;
BEGIN
  IF p_id IS NULL OR p_id < 1 THEN RAISE EXCEPTION 'bad id'; END IF;
  IF p_dev IS NULL OR length(p_dev) < 4 OR length(p_dev) > 64 THEN RAISE EXCEPTION 'bad dev'; END IF;
  IF p_kind IS NOT NULL AND p_kind NOT IN ('up','down','') THEN RAISE EXCEPTION 'bad kind'; END IF;
  SELECT msg INTO v_msg FROM xs_board WHERE id = p_id;
  IF v_msg IS NULL THEN RAISE EXCEPTION '留言不存在'; END IF;

  IF p_kind IS NULL OR p_kind = '' THEN
    DELETE FROM xs_board_react_v1 WHERE board_id = p_id AND dev = p_dev;
  ELSE
    INSERT INTO xs_board_react_v1(board_id, dev, kind) VALUES(p_id, p_dev, p_kind)
      ON CONFLICT (board_id, dev) DO UPDATE SET kind = EXCLUDED.kind, ts = now();
  END IF;

  SELECT COALESCE(sum((kind='up')::int),0), COALESCE(sum((kind='down')::int),0)
    INTO v_up, v_down FROM xs_board_react_v1 WHERE board_id = p_id;
  SELECT kind INTO v_mine FROM xs_board_react_v1 WHERE board_id = p_id AND dev = p_dev;

  IF v_down >= v_hide THEN
    UPDATE xs_board SET hidden = true WHERE id = p_id AND hidden = false;
  END IF;

  RETURN jsonb_build_object('ok',true,'up',v_up,'down',v_down,
    'mine',COALESCE(v_mine,''),'hidden',(v_down >= v_hide));
END $fn$;

-- 批量读：列表一次拿全部计数（避免 N+1），p_dev 用来标记「我投过哪个」
CREATE OR REPLACE FUNCTION public.xs_board_votes_v1(p_ids bigint[], p_dev text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE arr jsonb := '[]'::jsonb;
BEGIN
  IF p_ids IS NULL OR array_length(p_ids,1) IS NULL THEN RETURN arr; END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', t.id, 'up', t.up, 'down', t.down, 'mine', COALESCE(t.mine,'')) ORDER BY t.id DESC), '[]'::jsonb)
    INTO arr
    FROM (
      SELECT b.id,
        COALESCE(sum((r.kind='up')::int),0)   AS up,
        COALESCE(sum((r.kind='down')::int),0) AS down,
        max(r.kind) FILTER (WHERE r.dev = p_dev) AS mine
      FROM xs_board b
      LEFT JOIN xs_board_react_v1 r ON r.board_id = b.id
      WHERE b.id = ANY(p_ids)
      GROUP BY b.id
    ) t;
  RETURN arr;
END $fn$;

GRANT EXECUTE ON FUNCTION public.xs_board_vote_v1(bigint,text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xs_board_votes_v1(bigint[],text) TO anon, authenticated;
