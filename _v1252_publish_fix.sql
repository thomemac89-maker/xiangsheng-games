-- v12.52 审查站「已通过未上卡面」根因修复
-- 问题：xs_review_publish_v2 对 fb.status<>'pending' 一律「吞草稿 + skip」，
--       一旦状态被旧通道(xs_review_v2 单条通过)先置成 pass、而 override 没写成，
--       草稿被标记 published，审核员永远补发不了；前端又提示「已发布 1 条」形成假象。
-- 修复：status=pass + 无任何 override 行 + 仍有 draft/pass 草稿 时，允许幂等补发，
--       不吞草稿、跳过 stale 判定（status 变更已使 review_version 递增）。
-- 回滚：本文件末尾的 ROLLBACK_DEFINITION 段落即原函数完整定义。

CREATE OR REPLACE FUNCTION public.xs_review_publish_v2(p_ids bigint[], p_expected integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  me RECORD; dk RECORD; fb RECORD; v_fbid BIGINT; v_bid BIGINT;
  v_pub INTEGER:=0; v_skip INTEGER:=0; v_stale INTEGER:=0;
  v_repub INTEGER:=0;
  v_stale_ids BIGINT[]:='{}';
  v_skip_ids BIGINT[]:='{}';
  v_repub_ids BIGINT[]:='{}';
  v_republish BOOLEAN;
  v_kind TEXT; v_okey TEXT; v_child TEXT; v_rel JSONB;
BEGIN
  SELECT * INTO me FROM public.xs_reviewers_v2 WHERE owner_id=auth.uid()::text AND active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'admin forbidden'; END IF;
  IF p_ids IS NULL OR array_length(p_ids,1) IS NULL OR array_length(p_ids,1)<>p_expected THEN
    RAISE EXCEPTION 'publish list changed';
  END IF;
  v_bid := public.xs_backup_create_v2('before_publish');
  FOREACH v_fbid IN ARRAY p_ids LOOP
    SELECT * INTO fb FROM public.xs_feedback WHERE id=v_fbid FOR UPDATE;
    IF NOT FOUND THEN v_skip:=v_skip+1; v_skip_ids:=array_append(v_skip_ids,v_fbid); CONTINUE; END IF;
    v_republish := FALSE;
    IF fb.status<>'pending' THEN
      IF fb.status='pass'
         AND NOT EXISTS (SELECT 1 FROM public.xs_overrides o WHERE o.fb_id=v_fbid)
         AND EXISTS (SELECT 1 FROM public.xs_review_drafts_v2 d WHERE d.fb_id=v_fbid AND d.status='draft' AND d.action='pass') THEN
        v_republish := TRUE;
      ELSE
        UPDATE public.xs_review_drafts_v2 SET status='published',updated_at=now() WHERE fb_id=v_fbid AND status='draft';
        v_skip:=v_skip+1; v_skip_ids:=array_append(v_skip_ids,v_fbid); CONTINUE;
      END IF;
    END IF;
    SELECT * INTO dk FROM public.xs_review_drafts_v2 WHERE fb_id=v_fbid AND status='draft' FOR UPDATE;
    IF NOT FOUND THEN v_skip:=v_skip+1; v_skip_ids:=array_append(v_skip_ids,v_fbid); CONTINUE; END IF;
    IF NOT v_republish AND dk.base_version<>fb.review_version THEN
      v_stale:=v_stale+1; v_stale_ids:=array_append(v_stale_ids,v_fbid); CONTINUE;
    END IF;
    IF dk.action='rej' THEN
      UPDATE public.xs_feedback SET status='rej', payload=payload||jsonb_build_object('rvmsg',COALESCE(dk.patch->>'note','')), review_version=review_version+1 WHERE id=fb.id;
    ELSE
      v_kind := COALESCE(dk.patch->>'kind','data');
      v_okey := COALESCE(dk.patch->>'okey','');
      IF v_kind IN ('data','rare') THEN
        v_kind := CASE
          WHEN v_okey LIKE 'actor:%' THEN 'actor'
          WHEN v_okey LIKE 'duo:%' THEN 'duo'
          WHEN v_okey LIKE 'master:%' THEN 'master'
          WHEN v_okey LIKE 'spring:%' THEN 'spring'
          WHEN v_okey LIKE 'history:%' THEN 'history'
          WHEN v_okey LIKE 'work:%' THEN 'work'
          WHEN v_okey LIKE 'region:%' THEN 'region'
          ELSE NULL END;
        IF v_kind IS NULL THEN v_stale:=v_stale+1; v_stale_ids:=array_append(v_stale_ids,v_fbid); CONTINUE; END IF;
      END IF;
      IF v_kind='lin' THEN
        v_child := 'actor:'||regexp_replace(COALESCE(fb.payload->>'t',fb.target),'^actor:','');
        FOR v_rel IN SELECT * FROM jsonb_array_elements(COALESCE(dk.patch->'lineage','[]'::jsonb)) LOOP
          INSERT INTO public.xs_lineage(parent_key,child_key,rel,status,owner,yes,no,voters,note)
          VALUES (v_rel->>'parent_key',v_child,COALESCE(v_rel->>'rel','shicheng'),'pending','apply:'||fb.id,0,0,'{}',left(COALESCE(dk.patch->>'note','审查站申请发布'),200));
        END LOOP;
      ELSIF v_kind IN ('add','del','actor','duo','master','spring','history','work','region','photos','cover','imgblack','pack') THEN
        INSERT INTO public.xs_overrides(kind,okey,row,fb_id,note)
        VALUES (v_kind,v_okey,COALESCE(dk.patch->'row','{}'::jsonb),fb.id,left(COALESCE(dk.patch->>'note','审查站统一发布'),200));
      ELSE
        v_stale:=v_stale+1; v_stale_ids:=array_append(v_stale_ids,v_fbid); CONTINUE;
      END IF;
      UPDATE public.xs_feedback SET status='pass',review_version=review_version+1 WHERE id=fb.id;
    END IF;
    UPDATE public.xs_review_drafts_v2 SET status='published',updated_at=now() WHERE id=dk.id;
    INSERT INTO public.xs_audit_v2(actor_id,actor_name,action,entity,entity_id,before_data,after_data)
    VALUES (me.owner_id,me.display_name,'publish','xs_feedback',fb.id::text,to_jsonb(fb),dk.patch);
    v_pub:=v_pub+1;
    IF v_republish THEN v_repub:=v_repub+1; v_repub_ids:=array_append(v_repub_ids,v_fbid); END IF;
  END LOOP;
  PERFORM public.xs_backup_create_v2('after_publish');
  RETURN jsonb_build_object('ok',true,'published',v_pub,'skipped',v_skip,'stale',v_stale,
    'stale_ids',to_jsonb(v_stale_ids),'skipped_ids',to_jsonb(v_skip_ids),
    'republished',v_repub,'repub_ids',to_jsonb(v_repub_ids),'backup_before',v_bid);
END $function$;

-- ============ ROLLBACK_DEFINITION (原函数，用于回滚) ============
-- CREATE OR REPLACE FUNCTION public.xs_review_publish_v2(p_ids bigint[], p_expected integer)
--  RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
-- AS $function$
-- DECLARE
--   me RECORD; dk RECORD; fb RECORD; v_fbid BIGINT; v_bid BIGINT;
--   v_pub INTEGER:=0; v_skip INTEGER:=0; v_stale INTEGER:=0;
--   v_stale_ids BIGINT[]:='{}';
--   v_kind TEXT; v_okey TEXT; v_child TEXT; v_rel JSONB;
-- BEGIN
--   SELECT * INTO me FROM public.xs_reviewers_v2 WHERE owner_id=auth.uid()::text AND active=TRUE;
--   IF NOT FOUND THEN RAISE EXCEPTION 'admin forbidden'; END IF;
--   IF p_ids IS NULL OR array_length(p_ids,1) IS NULL OR array_length(p_ids,1)<>p_expected THEN
--     RAISE EXCEPTION 'publish list changed';
--   END IF;
--   v_bid := public.xs_backup_create_v2('before_publish');
--   FOREACH v_fbid IN ARRAY p_ids LOOP
--     SELECT * INTO fb FROM public.xs_feedback WHERE id=v_fbid FOR UPDATE;
--     IF NOT FOUND THEN v_skip:=v_skip+1; CONTINUE; END IF;
--     IF fb.status<>'pending' THEN
--       UPDATE public.xs_review_drafts_v2 SET status='published',updated_at=now() WHERE fb_id=v_fbid AND status='draft';
--       v_skip:=v_skip+1; CONTINUE;
--     END IF;
--     SELECT * INTO dk FROM public.xs_review_drafts_v2 WHERE fb_id=v_fbid AND status='draft' FOR UPDATE;
--     IF NOT FOUND THEN v_skip:=v_skip+1; CONTINUE; END IF;
--     IF dk.base_version<>fb.review_version THEN
--       v_stale:=v_stale+1; v_stale_ids:=array_append(v_stale_ids,v_fbid); CONTINUE;
--     END IF;
--     IF dk.action='rej' THEN
--       UPDATE public.xs_feedback SET status='rej', payload=payload||jsonb_build_object('rvmsg',COALESCE(dk.patch->>'note','')), review_version=review_version+1 WHERE id=fb.id;
--     ELSE
--       v_kind := COALESCE(dk.patch->>'kind','data');
--       v_okey := COALESCE(dk.patch->>'okey','');
--       IF v_kind IN ('data','rare') THEN
--         v_kind := CASE
--           WHEN v_okey LIKE 'actor:%' THEN 'actor'
--           WHEN v_okey LIKE 'duo:%' THEN 'duo'
--           WHEN v_okey LIKE 'master:%' THEN 'master'
--           WHEN v_okey LIKE 'spring:%' THEN 'spring'
--           WHEN v_okey LIKE 'history:%' THEN 'history'
--           WHEN v_okey LIKE 'work:%' THEN 'work'
--           WHEN v_okey LIKE 'region:%' THEN 'region'
--           ELSE NULL END;
--         IF v_kind IS NULL THEN v_stale:=v_stale+1; v_stale_ids:=array_append(v_stale_ids,v_fbid); CONTINUE; END IF;
--       END IF;
--       IF v_kind='lin' THEN
--         v_child := 'actor:'||regexp_replace(COALESCE(fb.payload->>'t',fb.target),'^actor:','');
--         FOR v_rel IN SELECT * FROM jsonb_array_elements(COALESCE(dk.patch->'lineage','[]'::jsonb)) LOOP
--           INSERT INTO public.xs_lineage(parent_key,child_key,rel,status,owner,yes,no,voters,note)
--           VALUES (v_rel->>'parent_key',v_child,COALESCE(v_rel->>'rel','shicheng'),'pending','apply:'||fb.id,0,0,'{}',left(COALESCE(dk.patch->>'note','审查站申请发布'),200));
--         END LOOP;
--       ELSIF v_kind IN ('add','del','actor','duo','master','spring','history','work','region','photos','cover','imgblack','pack') THEN
--         INSERT INTO public.xs_overrides(kind,okey,row,fb_id,note)
--         VALUES (v_kind,v_okey,COALESCE(dk.patch->'row','{}'::jsonb),fb.id,left(COALESCE(dk.patch->>'note','审查站统一发布'),200));
--       ELSE
--         v_stale:=v_stale+1; v_stale_ids:=array_append(v_stale_ids,v_fbid); CONTINUE;
--       END IF;
--       UPDATE public.xs_feedback SET status='pass',review_version=review_version+1 WHERE id=fb.id;
--     END IF;
--     UPDATE public.xs_review_drafts_v2 SET status='published',updated_at=now() WHERE id=dk.id;
--     INSERT INTO public.xs_audit_v2(actor_id,actor_name,action,entity,entity_id,before_data,after_data)
--     VALUES (me.owner_id,me.display_name,'publish','xs_feedback',fb.id::text,to_jsonb(fb),dk.patch);
--     v_pub:=v_pub+1;
--   END LOOP;
--   PERFORM public.xs_backup_create_v2('after_publish');
--   RETURN jsonb_build_object('ok',true,'published',v_pub,'skipped',v_skip,'stale',v_stale,'stale_ids',to_jsonb(v_stale_ids),'backup_before',v_bid);
-- END $function$;
