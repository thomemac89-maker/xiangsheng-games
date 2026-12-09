-- v12.52 审查站「已通过未上卡面」根因修复 · 最终版
--
-- ===== 云端实测结论（不要推翻，除非重新验证）=====
-- 1. xs_review_publish_v2 原函数本身正确：只有 INSERT xs_overrides 成功后才把 status 推成 pass，
--    skip/stale 都 CONTINUE。它不是孤儿记录的来源。
-- 2. 真凶是两条「只改 status、不写 override」的旧通道：
--      * xs_review_v2(p_id,p_status)  —— 照片/师承单条翻转（前端 review.js:332 仍在用）
--      * xs_review(p_id,p_status,p_secret) —— 明文密钥 jiachi2026 的历史后门，前端已无调用者
--    早期审核/数据迁移用它们把申卡直接置 pass，留下 review_version=0、
--    审计表无任何 publish 痕迹的孤儿（本次确认 8 条干净申卡：96/116/164/510/570/4585/4588/5121）。
-- 3. 前端三处逻辑让问题长期隐身：mergeDraft 对非 pending 清 action；:324 拦截已通过项；
--    publishSelected 只收 pending；单条发布还把 published=0 用 `||1` 伪装成「已发布 1 条」。
--
-- ===== 被推翻的方案（记录在案，避免重复踩）=====
-- 第一版给 xs_review_publish_v2 加 v_republish「自动补发」：已撤销。原因：
--   * 它原本依赖 status='draft' AND action='pass' 的草稿，而这批孤儿 has_draft=false，是死代码；
--   * 改成从 payload 直接构造后，按条件筛出的 13 条候选没有一条该补 ——
--     孙薪蕊/高鸿铭/姜柏充/金紫勋/关英/刘超凡/崔琦等 8 个名字已烘焙进基础卡池，
--     华轩宇是改名、我是家长是作品名、张伯鑫&张子佳已拆分、刘跃是作者主动下架、其余是垃圾反馈；
--   * 云端不存在基础卡池表（data.js 是本地内置的），无法可靠区分「真漏卡」与「已烘焙老申卡」，
--     一键补发必然造重复卡。补发只能运维逐条确认后手工 SQL（本次 8 条即如此）。
--
-- ===== 最终修复 =====
--   A. xs_review_v2：加守卫，申卡/勘误不得单条直接置 pass；photo/lin 仍走独立通道。
--   B. xs_review：旧明文密钥接口整体废弃（前端无调用者，且会剥图、造孤儿）。
--   C. xs_review_publish_v2：恢复安全逻辑（无自动补发），仅新增 skipped_ids 便于诊断。
--   D. review.js：单条发布 published=0 不再假报成功（此前已改，见 shots/review.js:344-355）。
--   E. 存量 8 条已由手工 SQL 补发并线上验证 8/8（override id 1888-1895，审计 6163-6170）。

CREATE OR REPLACE FUNCTION public.xs_review_publish_v2(p_ids bigint[], p_expected integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  me RECORD; dk RECORD; fb RECORD; v_fbid BIGINT; v_bid BIGINT;
  v_pub INTEGER:=0; v_skip INTEGER:=0; v_stale INTEGER:=0;
  v_stale_ids BIGINT[]:='{}';
  v_skip_ids BIGINT[]:='{}';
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
    IF fb.status<>'pending' THEN
      UPDATE public.xs_review_drafts_v2 SET status='published',updated_at=now() WHERE fb_id=v_fbid AND status='draft';
      v_skip:=v_skip+1; v_skip_ids:=array_append(v_skip_ids,v_fbid); CONTINUE;
    END IF;
    SELECT * INTO dk FROM public.xs_review_drafts_v2 WHERE fb_id=v_fbid AND status='draft' FOR UPDATE;
    IF NOT FOUND THEN v_skip:=v_skip+1; v_skip_ids:=array_append(v_skip_ids,v_fbid); CONTINUE; END IF;
    IF dk.base_version<>fb.review_version THEN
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
  END LOOP;
  PERFORM public.xs_backup_create_v2('after_publish');
  RETURN jsonb_build_object('ok',true,'published',v_pub,'skipped',v_skip,'stale',v_stale,
    'stale_ids',to_jsonb(v_stale_ids),'skipped_ids',to_jsonb(v_skip_ids),'backup_before',v_bid);
END $function$;


-- xs_review_v2 守卫：申卡/勘误不得单条直接置 pass（photo/lin 为合法独立通道）
CREATE OR REPLACE FUNCTION public.xs_review_v2(p_id bigint, p_status text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE n INTEGER; v_ty TEXT;
BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_status NOT IN ('pass','rej','pending') THEN RAISE EXCEPTION 'bad status'; END IF;
  SELECT payload->>'ty' INTO v_ty FROM public.xs_feedback WHERE id=p_id;
  IF p_status='pass' AND coalesce(v_ty,'') NOT IN ('photo','lin') THEN
    RAISE EXCEPTION '申卡/勘误必须走统一发布，不能单条直接通过';
  END IF;
  UPDATE public.xs_feedback SET status=p_status,review_version=review_version+1 WHERE id=p_id;
  GET DIAGNOSTICS n=ROW_COUNT; RETURN n;
END $function$;


-- 旧明文密钥接口整体废弃：无前端调用者，会剥图、会直接置 pass 造孤儿
-- 注意真实签名顺序是 (p_id, p_secret, p_status)，写错会新建重载、旧后门仍在
CREATE OR REPLACE FUNCTION public.xs_review(p_id bigint, p_secret text, p_status text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RAISE EXCEPTION 'xs_review 已废弃，请使用 xs_review_v2 或 xs_review_publish_v2';
END $function$;

-- ===== 回滚定义（原 xs_review，仅在确认需要旧通道时恢复）=====
-- CREATE OR REPLACE FUNCTION public.xs_review(p_id bigint, p_secret text, p_status text)
--  RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
-- AS $function$
-- DECLARE n INTEGER; BEGIN IF p_secret IS DISTINCT FROM 'jiachi2026' THEN RAISE EXCEPTION 'forbidden'; END IF;
-- IF p_status NOT IN ('pass','rej','pending') THEN RAISE EXCEPTION 'bad status'; END IF;
-- UPDATE xs_feedback SET status = p_status WHERE id = p_id; GET DIAGNOSTICS n = ROW_COUNT;
-- IF n > 0 THEN UPDATE xs_feedback SET payload = payload - 'img' WHERE id = p_id
--   AND (payload->>'direct') IS DISTINCT FROM 'true' AND (payload->>'img') IS NOT NULL; END IF;
-- RETURN n; END $function$;
