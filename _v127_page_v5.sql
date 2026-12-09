-- v12.28 审查站分页函数升级：xs_review_page_v4 -> v5
-- 1) 所有行统一剥离 payload.img（v4 对 ty=photo 保留完整 base64，照片分栏一次拉几 MB）
-- 2) 新增 tab='up'：直传照片（payload.direct=true）单独分组，供"用户上传"板块轻量分页
-- 3) up 类按图片指纹（target+img签名）去重，只留最新一条，防止同图刷屏
-- 4) up 行返回 img_sig，前端可按需加载原图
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
           CASE WHEN COALESCE(f.payload->>'direct','')='true' THEN 'up'
                WHEN COALESCE(f.payload->>'ty','')='photo' THEN 'photo'
                WHEN f.kind='add' THEN 'add' ELSE 'corr' END AS tab
      FROM public.xs_feedback f
     WHERE (p_from IS NULL OR f.created_at >= p_from::timestamp)
       AND (p_to IS NULL OR f.created_at < (p_to + 1)::timestamp)
  ), flt AS (
    SELECT b.id, b.kind, b.target, b.status, b.review_version, b.created_at,
           b.pay, b.has_img, b.tab, b.img_sig
      FROM base b
     WHERE (COALESCE(p_tab,'')='' OR p_tab='all' OR b.tab=p_tab)
       AND (COALESCE(p_st,'')='' OR p_st='all' OR b.status=p_st)
       AND (COALESCE(p_q,'')='' OR COALESCE(b.target,'') ILIKE '%'||p_q||'%'
            OR (b.pay)::text ILIKE '%'||p_q||'%')
  ), up_dedup AS (
    SELECT DISTINCT ON (target, img_sig)
           id, kind, target, status, review_version, created_at, pay, has_img
      FROM flt WHERE tab='up'
     ORDER BY target, img_sig, created_at DESC, id DESC
  ), allf AS (
    SELECT id, kind, target, status, review_version, created_at, pay, has_img FROM flt WHERE tab<>'up'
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
