-- v12.28b 分栏修正：tab 分类恢复 v4 语义（photo=ty photo / add / corr），记录不挪窝；
-- up（直传照片）改为叠加视图：p_tab='up' 时按 is_up 过滤并按图片指纹去重，其余分栏行为与 v12.27 完全一致。
-- 所有行仍统一剥离 payload.img（性能修复保留）。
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
  )
  SELECT count(*) INTO v_total FROM allf;
  SELECT COALESCE(jsonb_agg(x.j ORDER BY x.ord),'[]'::jsonb) INTO v_rows FROM (
    SELECT jsonb_build_object('id',id,'kind',kind,'target',target,'status',status,
             'review_version',review_version,'created_at',created_at,'payload',pay,'has_img',has_img) AS j,
           row_number() OVER (ORDER BY created_at DESC, id DESC) AS ord
      FROM allf ORDER BY created_at DESC, id DESC
     OFFSET GREATEST(COALESCE(p_offset,0),0) LIMIT LEAST(GREATEST(COALESCE(p_limit,24),1),300)
  ) x;
  RETURN jsonb_build_object('total',v_total,'rows',v_rows);
END $fn$;
