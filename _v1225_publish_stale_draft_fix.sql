-- 2026-12-07 根因修复：批量发布反复报 "source changed; refresh before publishing"
-- 根因：
--   1) 已发布/已驳回的 feedback（status=pass/rej, review_version>=1）其草稿被复活成
--      status='draft' 且 base_version 写回旧值 0（前端旧页面 saveDraft 覆盖所致）；
--   2) 前端把这些"早已生效"的申请仍当作未发布勾进发布清单；
--   3) 发布函数对所有 p_ids 做全量 base_version=review_version 校验，一条不符整批回滚。
-- 本次证据：fb 5224/5226/5256/5344 的 override 已于 14:24~15:11 落地，feedback 已 pass，
--           但草稿 status=draft、base_version=0，混入 30 条清单导致整批失败。
-- 修法：
--   A. 清理这批已生效的脏草稿（标记 published，不改任何卡池/override 数据）。
--   B. 发布函数：逐条判断，feedback.status<>'pending' 视为已生效，跳过并收尾草稿，
--      不计入失败；仅对仍 pending 的条目做严格版本校验（保留防篡改）。
--   C. 草稿保存函数：已处理反馈不再接受草稿写入（no-op），防止再次复活。
-- 返回新增 skipped 字段，前端可提示"已跳过 N 条已处理申请"。

-- ============ A. 清理脏草稿（可重复执行） ============
UPDATE public.xs_review_drafts_v2 d
   SET status='published', updated_at=now()
  FROM public.xs_feedback f
 WHERE d.fb_id=f.id AND d.status='draft' AND f.status IN ('pass','rej');

-- ============ C. 草稿保存：已处理反馈不复活草稿 ============
CREATE OR REPLACE FUNCTION public.xs_review_draft_save_v2(p_fb_id BIGINT,p_action TEXT,p_patch JSONB,p_base_version INTEGER)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE me RECORD; did BIGINT; v_stat TEXT;
BEGIN
  SELECT * INTO me FROM public.xs_reviewers_v2 WHERE owner_id=auth.uid()::text AND active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_action NOT IN ('pass','rej') THEN RAISE EXCEPTION 'bad action'; END IF;
  IF octet_length(p_patch::text)>3000000 THEN RAISE EXCEPTION 'draft too large'; END IF;
  SELECT status INTO v_stat FROM public.xs_feedback WHERE id=p_fb_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'feedback not found'; END IF;
  IF v_stat<>'pending' THEN
    RETURN jsonb_build_object('ok',true,'skipped',true,'reason','already processed');
  END IF;
  INSERT INTO public.xs_review_drafts_v2(fb_id,editor_id,editor_name,action,patch,base_version,status,updated_at)
  VALUES (p_fb_id,me.owner_id,me.display_name,p_action,p_patch,p_base_version,'draft',now())
  ON CONFLICT(fb_id) DO UPDATE SET editor_id=EXCLUDED.editor_id,editor_name=EXCLUDED.editor_name,
    action=EXCLUDED.action,patch=EXCLUDED.patch,base_version=EXCLUDED.base_version,
    status='draft',updated_at=now() RETURNING id INTO did;
  RETURN jsonb_build_object('ok',true,'id',did,'patch',p_patch);
END $fn$;

-- ============ B. 发布函数：跳过已生效项，仅 pending 严格校验 ============
CREATE OR REPLACE FUNCTION public.xs_review_publish_v2(p_ids bigint[], p_expected integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  me RECORD;
  dk RECORD;
  fb RECORD;
  v_fbid BIGINT;
  v_bid BIGINT;
  v_count INTEGER:=0;
  v_pub INTEGER:=0;
  v_skip INTEGER:=0;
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

  v_bid := public.xs_backup_create_v2('before_publish');

  /* 按 p_ids 逐条处理：已生效项跳过，避免前端旧勾选把整批拖垮 */
  FOREACH v_fbid IN ARRAY p_ids LOOP
    SELECT * INTO fb FROM public.xs_feedback WHERE id=v_fbid FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'feedback not found: %',v_fbid; END IF;

    IF fb.status<>'pending' THEN
      -- 已生效/已驳回：跳过并给残留草稿收尾
      UPDATE public.xs_review_drafts_v2 SET status='published',updated_at=now()
       WHERE fb_id=v_fbid AND status='draft';
      v_skip:=v_skip+1;
      CONTINUE;
    END IF;

    SELECT * INTO dk FROM public.xs_review_drafts_v2
     WHERE fb_id=v_fbid AND status='draft' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'some items have no draft: %',v_fbid; END IF;

    -- 仅待审项做严格版本校验（防篡改/防过期）
    IF dk.base_version<>fb.review_version THEN
      RAISE EXCEPTION 'source changed; refresh before publishing';
    END IF;

    IF dk.action='rej' THEN
      UPDATE public.xs_feedback
         SET status='rej',
             payload=payload||jsonb_build_object('rvmsg',COALESCE(dk.patch->>'note','')),
             review_version=review_version+1
       WHERE id=fb.id;
    ELSE
      v_kind := COALESCE(dk.patch->>'kind','data');
      v_okey := COALESCE(dk.patch->>'okey','');

      -- data/rare 是勘误类别，按目标卡 key 还原真实卡类型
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
  RETURN jsonb_build_object('ok',true,'published',v_pub,'skipped',v_skip,'backup_before',v_bid);
END $function$;

-- 函数权限（SECURITY DEFINER 由 owner 调用，authenticated 需 EXECUTE）
GRANT EXECUTE ON FUNCTION public.xs_review_publish_v2(bigint[],integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.xs_review_draft_save_v2(bigint,text,jsonb,integer) TO authenticated;
