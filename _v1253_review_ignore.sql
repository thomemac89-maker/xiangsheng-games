-- v12.53 审查站「清除」= 移出审核列表，不删除记录、不撤销已上线效果。
CREATE OR REPLACE FUNCTION public.xs_review_ignore_v2(p_fb_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE me RECORD; fb RECORD; n INTEGER;
BEGIN
  SELECT * INTO me FROM public.xs_reviewers_v2 WHERE owner_id=auth.uid()::text AND active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT * INTO fb FROM public.xs_feedback WHERE id=p_fb_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'msg','not_found'); END IF;
  UPDATE public.xs_feedback
     SET payload=coalesce(payload,'{}'::jsonb)||jsonb_build_object(
           'review_ignored',true,'review_ignored_at',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"')),
         review_version=review_version+1
   WHERE id=p_fb_id;
  DELETE FROM public.xs_review_drafts_v2 WHERE fb_id=p_fb_id;
  GET DIAGNOSTICS n=ROW_COUNT;
  INSERT INTO public.xs_audit_v2(actor_id,actor_name,action,entity,entity_id,before_data,after_data)
  VALUES (me.owner_id,me.display_name,'review_ignore','xs_feedback',p_fb_id::text,to_jsonb(fb),
          jsonb_build_object('review_ignored',true,'original_status',fb.status,'drafts_cleared',n));
  RETURN jsonb_build_object('ok',true,'id',p_fb_id,'original_status',fb.status,'drafts_cleared',n);
END $function$;

CREATE OR REPLACE FUNCTION public.xs_lin_ignore_v2(p_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE me RECORD; old jsonb; st text;
BEGIN
  SELECT * INTO me FROM public.xs_reviewers_v2 WHERE owner_id=auth.uid()::text AND active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT to_jsonb(l),l.status INTO old,st FROM public.xs_lineage l WHERE l.id=p_id FOR UPDATE;
  IF old IS NULL THEN RETURN jsonb_build_object('ok',false,'msg','not_found'); END IF;
  IF st<>'pending' THEN RAISE EXCEPTION '只有待审师承可以清除'; END IF;
  UPDATE public.xs_lineage SET status='ignored' WHERE id=p_id;
  INSERT INTO public.xs_audit_v2(actor_id,actor_name,action,entity,entity_id,before_data,after_data)
  VALUES (me.owner_id,me.display_name,'lin_ignore','xs_lineage',p_id::text,old,jsonb_build_object('status','ignored'));
  RETURN jsonb_build_object('ok',true,'id',p_id,'status','ignored');
END $function$;

CREATE OR REPLACE FUNCTION public.xs_review_page_v5(p_tab text DEFAULT ''::text, p_st text DEFAULT ''::text, p_q text DEFAULT ''::text, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_offset integer DEFAULT 0, p_limit integer DEFAULT 24)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_total integer; v_rows jsonb;
BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  WITH base AS (
    SELECT f.id, f.kind, f.target, f.status, f.review_version, f.created_at,
           (f.payload - 'img') AS pay,
           (f.payload->>'img' IS NOT NULL AND f.payload->>'img' <> '') AS has_img,
           CASE WHEN COALESCE(f.payload->>'img','') <> '' THEN left(f.payload->>'img',64)||'|'||length(f.payload->>'img')||'|'||right(f.payload->>'img',64) END AS img_sig,
           (COALESCE(f.payload->>'direct','')='true') AS is_up,
           CASE WHEN COALESCE(f.payload->>'ty','')='photo' THEN 'photo'
                WHEN f.kind='add' THEN 'add' ELSE 'corr' END AS tab
      FROM public.xs_feedback f
     WHERE COALESCE(f.payload->>'review_ignored','')<>'true'
       AND (p_from IS NULL OR f.created_at >= p_from::timestamp)
       AND (p_to IS NULL OR f.created_at < (p_to + 1)::timestamp)
       AND (COALESCE(p_tab,'') NOT IN ('add','corr','photo')
            OR (CASE WHEN COALESCE(f.payload->>'ty','')='photo' THEN 'photo'
                     WHEN f.kind='add' THEN 'add' ELSE 'corr' END) = p_tab)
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
END $function$;

GRANT EXECUTE ON FUNCTION public.xs_review_ignore_v2(bigint) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xs_lin_ignore_v2(bigint) TO anon, authenticated;
