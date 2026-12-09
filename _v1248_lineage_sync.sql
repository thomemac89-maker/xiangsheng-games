-- 统一师承编辑：新增/修改均为 upsert；覆盖保存只把移除项改为 rejected，绝不物理删除。
CREATE OR REPLACE FUNCTION public.xs_lin_editor_save_v1(p_child text, p_rels jsonb, p_note text DEFAULT '', p_mode text DEFAULT 'replace')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  me record; r jsonb; v_child text; v_old jsonb; v_ids bigint[] := ARRAY[]::bigint[];
  n integer := 0; rej integer := 0; v_rel text; v_parent text; v_id bigint; v_existing bigint;
BEGIN
  SELECT * INTO me FROM public.xs_reviewers_v2 WHERE owner_id=auth.uid()::text AND active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
  v_child := COALESCE(p_child,'');
  IF v_child='' THEN RAISE EXCEPTION 'child required'; END IF;
  IF v_child NOT LIKE '%:%' THEN v_child := 'actor:'||v_child; END IF;
  SELECT COALESCE(jsonb_agg(to_jsonb(l) ORDER BY l.id),'[]'::jsonb) INTO v_old FROM public.xs_lineage l WHERE l.child_key=v_child;
  FOR r IN SELECT * FROM jsonb_array_elements(COALESCE(p_rels,'[]'::jsonb)) LOOP
    v_rel := COALESCE(NULLIF(r->>'rel',''),'shicheng');
    IF v_rel NOT IN ('shicheng','daila','tiaomen','qingmen','fuzi','haiqing','bukao') THEN CONTINUE; END IF;
    v_parent := CASE WHEN v_rel='haiqing' THEN 'haiqing' WHEN v_rel='bukao' THEN '__bukao__' ELSE COALESCE(NULLIF(r->>'parent_key',''),'') END;
    IF v_rel IN ('shicheng','daila','tiaomen','qingmen','fuzi') AND (v_parent='' OR v_parent=v_child) THEN CONTINUE; END IF;
    v_id := NULLIF(r->>'id','')::bigint;
    IF v_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.xs_lineage WHERE id=v_id AND child_key=v_child) THEN
      SELECT id INTO v_existing FROM public.xs_lineage WHERE parent_key=v_parent AND child_key=v_child AND rel=v_rel AND id<>v_id ORDER BY id LIMIT 1;
      IF FOUND THEN
        UPDATE public.xs_lineage SET status='rejected',no=no+1,no_voters=array_append(no_voters,me.owner_id) WHERE id=v_id;
        v_id := v_existing;
      END IF;
      UPDATE public.xs_lineage SET parent_key=v_parent,rel=v_rel,status='confirmed',owner='admin:'||me.owner_id,
        yes=GREATEST(COALESCE(yes,0),1),no=0,voters=ARRAY[me.owner_id],yes_voters=ARRAY[me.owner_id],no_voters='{}',
        note=left(COALESCE(NULLIF(r->>'note',''),note,left(COALESCE(p_note,''),200)),2000)
        WHERE id=v_id;
    ELSE
      SELECT id INTO v_existing FROM public.xs_lineage WHERE parent_key=v_parent AND child_key=v_child AND rel=v_rel ORDER BY id LIMIT 1;
      IF FOUND THEN
        UPDATE public.xs_lineage SET status='confirmed',owner='admin:'||me.owner_id,
          yes=GREATEST(COALESCE(yes,0),1),no=0,voters=ARRAY[me.owner_id],yes_voters=ARRAY[me.owner_id],no_voters='{}',
          note=left(COALESCE(NULLIF(r->>'note',''),note,left(COALESCE(p_note,''),200)),2000)
          WHERE id=v_existing;
        v_id := v_existing;
      ELSE
        INSERT INTO public.xs_lineage(parent_key,child_key,rel,status,owner,yes,no,voters,yes_voters,no_voters,note)
        VALUES(v_parent,v_child,v_rel,'confirmed','admin:'||me.owner_id,1,0,ARRAY[me.owner_id],ARRAY[me.owner_id],'{}',left(COALESCE(NULLIF(r->>'note',''),left(COALESCE(p_note,''),200)),2000))
        RETURNING id INTO v_id;
      END IF;
    END IF;
    v_ids := array_append(v_ids,v_id); n := n+1;
  END LOOP;
  IF COALESCE(p_mode,'replace')='replace' THEN
    UPDATE public.xs_lineage SET status='rejected',no=no+1,no_voters=array_append(no_voters,me.owner_id)
      WHERE child_key=v_child AND status<>'rejected' AND NOT (id=ANY(v_ids));
    GET DIAGNOSTICS rej = ROW_COUNT;
  END IF;
  INSERT INTO public.xs_audit_v2(actor_id,actor_name,action,entity,entity_id,before_data,after_data)
  VALUES(me.owner_id,me.display_name,'lineage_editor_save','xs_lineage',v_child,v_old,jsonb_build_object('rels',p_rels,'mode',p_mode,'saved',n,'rejected',rej));
  RETURN jsonb_build_object('ok',true,'n',n,'rejected',rej);
END;
$function$;

-- 单条软删除：记录保留在 xs_lineage，status=rejected，审计留痕。
CREATE OR REPLACE FUNCTION public.xs_lin_editor_delete_v1(p_id bigint, p_note text DEFAULT '谱系页删除')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE me record; r public.xs_lineage%ROWTYPE;
BEGIN
  SELECT * INTO me FROM public.xs_reviewers_v2 WHERE owner_id=auth.uid()::text AND active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT * INTO r FROM public.xs_lineage WHERE id=p_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'msg','not_found'); END IF;
  UPDATE public.xs_lineage SET status='rejected',no=no+1,no_voters=array_append(no_voters,me.owner_id) WHERE id=p_id;
  INSERT INTO public.xs_audit_v2(actor_id,actor_name,action,entity,entity_id,before_data,after_data)
  VALUES(me.owner_id,me.display_name,'lineage_editor_delete','xs_lineage',p_id::text,to_jsonb(r),jsonb_build_object('status','rejected','note',p_note));
  RETURN jsonb_build_object('ok',true,'id',p_id);
END;
$function$;

-- 编辑查询不再把已驳回的历史关系当作当前关系返回。
CREATE OR REPLACE FUNCTION public.xs_lin_info_v3(p_key text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v text;
BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  v := COALESCE(p_key,'');
  IF v<>'' AND v NOT LIKE '%:%' THEN v := 'actor:'||v; END IF;
  RETURN jsonb_build_object(
    'key', v,
    'parents', COALESCE((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id) FROM public.xs_lineage l WHERE l.child_key=v AND l.status<>'rejected'),'[]'::jsonb),
    'children', COALESCE((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id) FROM public.xs_lineage l WHERE l.parent_key=v AND l.status<>'rejected'),'[]'::jsonb)
  );
END;
$function$;
