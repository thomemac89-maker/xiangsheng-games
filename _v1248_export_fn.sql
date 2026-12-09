CREATE OR REPLACE FUNCTION public.xs_export_page_v1(p_table text, p_after bigint, p_limit integer DEFAULT 100)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_sql text;
  v_rows jsonb;
  v_max bigint;
BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF p_table NOT IN (
    'xs_admin_codes_v1','xs_admin_redeem_log_v1','xs_audit_v2',
    'xs_backup_rows_v2','xs_backups_v2','xs_battle','xs_battle_dispute',
    'xs_feedback','xs_lineage','xs_overrides','xs_review_drafts_v2',
    'xs_review_requests_v2','xs_reviewers_v2','xs_saves','xs_visits'
  ) THEN
    RAISE EXCEPTION 'bad table';
  END IF;
  p_limit := GREATEST(1, LEAST(COALESCE(p_limit,100), 200));
  v_sql := format(
    'SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.id), ''[]''::jsonb), COALESCE(max(t.id),0) FROM (SELECT * FROM public.%I WHERE id > $1 ORDER BY id LIMIT $2) t',
    p_table
  );
  EXECUTE v_sql INTO v_rows, v_max USING COALESCE(p_after,0), p_limit;
  RETURN jsonb_build_object('rows', v_rows, 'max_id', v_max);
END;
$function$;
