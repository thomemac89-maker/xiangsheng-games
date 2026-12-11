-- v12.90 审查站「卡下架后恢复不了」修复（服务端部分）
--
-- 背景：实时改动列表走 xs_ov_list_v2()，该函数硬 LIMIT 300（按 id DESC）。
--       线上 xs_overrides 已有 2183 条，超过 300 条之前的下架记录在列表里根本不存在，
--       作者找不回那张卡，自然也无法恢复。
-- 处置：新增全量检索函数，前端搜索框改走它（含已停用记录，不受 300 限制）。

CREATE OR REPLACE FUNCTION public.xs_ov_search_v2(p_q text, p_limit int)
RETURNS SETOF public.xs_overrides
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
    SELECT x.* FROM public.xs_overrides x
    WHERE (coalesce(btrim(p_q),'') = ''
           OR x.okey ILIKE '%'||btrim(p_q)||'%'
           OR x.note ILIKE '%'||btrim(p_q)||'%'
           OR (x.row->>'n') ILIKE '%'||btrim(p_q)||'%')
    ORDER BY x.id DESC
    LIMIT least(greatest(coalesce(p_limit,100),1),500);
END $fn$;

GRANT EXECUTE ON FUNCTION public.xs_ov_search_v2(text,int) TO anon, authenticated;

-- 核验记录（本机已跑过）：
--   1) INSERT 一条 kind='del' 测试行 → xs_ov_toggle('jiachi2026', id, false) → 下一语句查询 enabled=false
--      ⇒ 证明 xs_overrides 只有 SELECT 策略（ov_read）时，SECURITY DEFINER 以表 owner 身份仍可 UPDATE；
--      toggle 本身没坏，坏的是前端：review.js 把 RPC 失败包装成 {data,error} 返回，
--      旧 aOvRender 只 await 不看 error，于是失败也无声。
--   2) 测试行已删除（okey='actor:__TEST1290__'）。
--   3) 检索语句命中「石炎」4 条（含 #2342 下架记录），确认 ILIKE 路径可用。
