-- v12.28c 修复 xs_review_page_v5 CTE 作用域 bug：
-- 原版 WITH 挂在第一条 SELECT（count INTO v_total FROM allf）上，
-- 第二条分页 SELECT 又引用 allf，CTE 作用域已结束 → relation "allf" does not exist。
-- 修复：合并为单条语句，total/paged 都作为 CTE，最后用一个顶层 SELECT 一次取出两个变量。
CREATE OR REPLACE FUNCTION public.xs_review_page_v5(
  p_tab text DEFAULT '', p_st text DEFAULT '', p_q text DEFAULT '',
  p_from date DEFAULT NULL, p_to date DEFAULT NULL,
  p_offset integer DEFAULT 0, p_limit integer DEFAULT 24
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_total integer; v_rows jsonb;
BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  WITH base AS (
    SELECT f.id, f.kind, f.target, f.status, f.review_version, f.created_at,
           (f.payload - 'img') AS pay,
           (f.payload->>'img' IS NOT NULL AND f.payload->>'img' <> '') AS has_img,
           CASE WHEN f.payload->>'img' <> '' THEN left(f.payload->>'img',64)||'|'||length(f.payload->>'img')||'|'||right(f.payload->>'img',64) END AS img_sig,
           (COALESCE(f.payload->>'direct','')='true') AS is_up,
           CASE WHEN COALESCE(f.payload->>'ty','')='photo' THEN 'photo'
                WHEN f.kind='add' THEN 'add' ELSE 'corr' END AS tab
      FROM public.xs_feedback f
     WHERE (p_from IS NULL OR f.created_at >= p_from::timestamp)
       AND (p_to IS NULL OR f.created_at < (p_to + 1)::timestamp)
  ), flt AS (
    SELECT b.id, b.kind, b.target, b.status, b.review_version, b.created_at,
           b.pay, b.has_img, b.img_sig, b.is_up
      FROM base b
     WHERE (COALESCE(p_tab,'')='' OR p_tab='all' OR (p_tab='up' AND b.is_up) OR b.tab=p_tab)
       AND (COALESCE(p_st,'')='' OR p_st='all' OR b.status=p_st)
       AND (COALESCE(p_q,'')='' OR COALESCE(b.target,'') ILIKE '%'||p_q||'%'
            OR (b.pay)::text ILIKE '%'||p_q||'%')
  ), up_dedup AS (
    SELECT DISTINCT ON (target, COALESCE(img_sig, id::text))
           id, kind, target, status, review_version, created_at, pay, has_img
      FROM flt
     WHERE is_up AND COALESCE(p_tab,'')='up'
     ORDER BY target, COALESCE(img_sig, id::text), created_at DESC, id DESC
  ), allf AS (
    SELECT id, kind, target, status, review_version, created_at, pay, has_img
      FROM flt WHERE COALESCE(p_tab,'')<>'up'
    UNION ALL
    SELECT id, kind, target, status, review_version, created_at, pay, has_img FROM up_dedup
  ),
  total_c AS (SELECT count(*) AS n FROM allf),
  paged AS (
    SELECT jsonb_build_object('id',id,'kind',kind,'target',target,'status',status,
             'review_version',review_version,'created_at',created_at,'payload',pay,'has_img',has_img) AS j,
           row_number() OVER (ORDER BY created_at DESC, id DESC) AS ord
      FROM allf
     ORDER BY created_at DESC, id DESC
     OFFSET GREATEST(COALESCE(p_offset,0),0) LIMIT LEAST(GREATEST(COALESCE(p_limit,24),1),300)
  )
  SELECT (SELECT n FROM total_c),
         (SELECT COALESCE(jsonb_agg(j ORDER BY ord),'[]'::jsonb) FROM paged)
    INTO v_total, v_rows;
  RETURN jsonb_build_object('total',v_total,'rows',v_rows);
END $fn$;
