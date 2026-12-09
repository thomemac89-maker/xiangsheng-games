CREATE OR REPLACE FUNCTION public.xs_lin_set(p_secret text, p_parent text, p_child text, p_rel text, p_note text DEFAULT '作者定谱'::text, p_addmode text DEFAULT 'primary'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE gid bigint; vrel text; vpar text; BEGIN
 IF p_secret IS DISTINCT FROM 'jiachi2026' THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF p_rel='__del__' THEN DELETE FROM xs_lineage WHERE child_key=p_child AND owner='author'; RETURN jsonb_build_object('ok',true,'deleted',true); END IF;
 vrel := CASE WHEN p_rel IN ('shicheng','daila','tiaomen','qingmen','fuzi','haiqing','bukao') THEN p_rel ELSE 'shicheng' END;
 vpar := CASE WHEN vrel='haiqing' THEN 'haiqing' WHEN vrel='bukao' THEN '__bukao__' ELSE COALESCE(p_parent,'') END;
 IF vrel IN ('shicheng','daila','tiaomen','qingmen','fuzi') AND vpar='' THEN RETURN jsonb_build_object('ok',false,'msg','no_parent'); END IF;
 IF vrel IN ('shicheng','daila','tiaomen','qingmen','fuzi') AND vpar=p_child THEN RETURN jsonb_build_object('ok',false,'msg','self'); END IF;
 IF p_child IS NULL OR p_child='' THEN RETURN jsonb_build_object('ok',false,'msg','no_child'); END IF;
 IF p_addmode='delone' THEN DELETE FROM xs_lineage WHERE child_key=p_child AND parent_key=vpar AND rel=vrel AND owner='author'; RETURN jsonb_build_object('ok',true,'deleted',true); END IF;
 DELETE FROM xs_lineage WHERE child_key=p_child AND owner IS DISTINCT FROM 'author';
 IF COALESCE(p_addmode,'primary')='primary' THEN
   IF vrel IN ('shicheng','tiaomen','qingmen','haiqing','bukao') THEN
     UPDATE xs_lineage SET status='pending' WHERE child_key=p_child AND status='confirmed' AND (rel IN ('shicheng','tiaomen','qingmen') OR parent_key='haiqing' OR rel='bukao');
   ELSIF vrel='fuzi' THEN
     UPDATE xs_lineage SET status='pending' WHERE child_key=p_child AND status='confirmed' AND rel='fuzi';
   ELSIF vrel='daila' THEN
     UPDATE xs_lineage SET status='pending' WHERE child_key=p_child AND status='confirmed' AND rel='daila';
   END IF;
 END IF;
 UPDATE xs_lineage SET status='confirmed', yes=3, note=left(COALESCE(p_note,note),200), voters='{}' WHERE parent_key=vpar AND child_key=p_child AND rel=vrel RETURNING id INTO gid;
 IF gid IS NULL THEN INSERT INTO xs_lineage(parent_key,child_key,rel,status,owner,yes,no,voters,note) VALUES(vpar,p_child,vrel,'confirmed','author',3,0,'{}',left(COALESCE(p_note,''),200)) RETURNING id INTO gid; END IF;
 RETURN jsonb_build_object('ok',true,'id',gid);
END; $function$