-- 2026-12-07 修复：批量发布把勘误类别 data/rare 误当成 xs_overrides.kind
-- 根因：review.js 的 baseDraft 对勘误生成 kind=data/rare，而 xs_overrides
--       只认 actor/duo/master/spring/history/work/region 等真实卡类型。
-- 修法：发布时按 patch.okey 前缀还原真实卡类型；无法识别则明确报错，不静默写坏。
-- 影响：修复前所有 data/rare 勘误批量发布都会报 bad publish kind，事务全回滚，草稿保留。

CREATE OR REPLACE FUNCTION public.xs_review_publish_v2(p_ids bigint[], p_expected integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  me RECORD;
  dk RECORD;
  fb RECORD;
  v_bid BIGINT;
  v_count INTEGER:=0;
  v_pub INTEGER:=0;
  v_kind TEXT;
  v_okey TEXT;
  v_child TEXT;
  v_rel JSONB;
BEGIN
  SELECT * INTO me FROM public.xs_reviewers_v2 WHERE owner_id=auth.uid()::text AND active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'admin forbidden'; END IF;
  IF p_ids IS NULL OR array_length(p_ids,1) IS NULL OR array_length(p_ids,1)<>p_expected THEN
    RAISE EXCEPTION 'publish list changed';
  END IF;

  SELECT count(*) INTO v_count FROM public.xs_review_drafts_v2 dd
   WHERE dd.fb_id=ANY(p_ids) AND dd.status='draft' AND dd.action IN ('pass','rej');
  IF v_count<>p_expected THEN RAISE EXCEPTION 'some items have no draft'; END IF;

  SELECT count(*) INTO v_count
    FROM public.xs_feedback ff
    JOIN public.xs_review_drafts_v2 d2 ON d2.fb_id=ff.id
   WHERE ff.id=ANY(p_ids) AND d2.base_version=ff.review_version;
  IF v_count<>p_expected THEN RAISE EXCEPTION 'source changed; refresh before publishing'; END IF;

  v_bid := public.xs_backup_create_v2('before_publish');

  FOR dk IN SELECT * FROM public.xs_review_drafts_v2
            WHERE fb_id=ANY(p_ids) AND status='draft' FOR UPDATE LOOP
    SELECT * INTO fb FROM public.xs_feedback WHERE id=dk.fb_id FOR UPDATE;

    IF dk.action='rej' THEN
      UPDATE public.xs_feedback
         SET status='rej',
             payload=payload||jsonb_build_object('rvmsg',COALESCE(dk.patch->>'note','')),
             review_version=review_version+1
       WHERE id=fb.id;
    ELSE
      v_kind := COALESCE(dk.patch->>'kind','data');
      v_okey := COALESCE(dk.patch->>'okey','');

      -- data/rare 是勘误类别，不是覆盖类型；按目标卡 key 还原成真实卡类型。
      IF v_kind IN ('data','rare') THEN
        v_kind := CASE
          WHEN v_okey LIKE 'actor:%'    THEN 'actor'
          WHEN v_okey LIKE 'duo:%'      THEN 'duo'
          WHEN v_okey LIKE 'master:%'   THEN 'master'
          WHEN v_okey LIKE 'spring:%'   THEN 'spring'
          WHEN v_okey LIKE 'history:%'  THEN 'history'
          WHEN v_okey LIKE 'work:%'     THEN 'work'
          WHEN v_okey LIKE 'region:%'   THEN 'region'
          ELSE NULL
        END;
        IF v_kind IS NULL THEN
          RAISE EXCEPTION 'cannot infer card kind from key: %',v_okey;
        END IF;
      END IF;

      IF v_kind='lin' THEN
        v_child := 'actor:'||regexp_replace(COALESCE(fb.payload->>'t',fb.target),'^actor:','');
        FOR v_rel IN SELECT * FROM jsonb_array_elements(COALESCE(dk.patch->'lineage','[]'::jsonb)) LOOP
          INSERT INTO public.xs_lineage(parent_key,child_key,rel,status,owner,yes,no,voters,note)
          VALUES (v_rel->>'parent_key',v_child,COALESCE(v_rel->>'rel','shicheng'),
                  'pending','apply:'||fb.id,0,0,'{}',
                  left(COALESCE(dk.patch->>'note','审查站申请发布'),200));
        END LOOP;
      ELSIF v_kind IN ('add','del','actor','duo','master','spring','history','work','region','photos','cover','imgblack','pack') THEN
        INSERT INTO public.xs_overrides(kind,okey,row,fb_id,note)
        VALUES (v_kind,v_okey,COALESCE(dk.patch->'row','{}'::jsonb),fb.id,
                left(COALESCE(dk.patch->>'note','审查站统一发布'),200));
      ELSE
        RAISE EXCEPTION 'bad publish kind: %',v_kind;
      END IF;

      UPDATE public.xs_feedback SET status='pass', review_version=review_version+1 WHERE id=fb.id;
    END IF;

    UPDATE public.xs_review_drafts_v2 SET status='published',updated_at=now() WHERE id=dk.id;
    INSERT INTO public.xs_audit_v2(actor_id,actor_name,action,entity,entity_id,before_data,after_data)
    VALUES (me.owner_id,me.display_name,'publish','xs_feedback',fb.id::text,to_jsonb(fb),dk.patch);
    v_pub:=v_pub+1;
  END LOOP;

  PERFORM public.xs_backup_create_v2('after_publish');
  RETURN jsonb_build_object('ok',true,'published',v_pub,'backup_before',v_bid);
END $function$;
