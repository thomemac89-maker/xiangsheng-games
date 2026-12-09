-- v12.23 审查站安全、草稿、审计、备份与师承质疑规则
-- 全部语句均为新增/加固，不修改现有卡、人物或云端业务数据。

CREATE TABLE IF NOT EXISTS public.xs_reviewers_v2 (
  owner_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'reviewer' CHECK (role IN ('owner','reviewer')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.xs_review_requests_v2 (
  owner_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.xs_review_drafts_v2 (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fb_id BIGINT NOT NULL UNIQUE,
  editor_id TEXT NOT NULL,
  editor_name TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL CHECK (action IN ('pass','rej')),
  patch JSONB NOT NULL,
  base_version INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','discarded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.xs_audit_v2 (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id TEXT,
  actor_name TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  before_data JSONB,
  after_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.xs_backups_v2 (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind TEXT NOT NULL,
  actor_id TEXT,
  row_counts JSONB NOT NULL,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.xs_feedback ADD COLUMN IF NOT EXISTS review_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.xs_lineage ADD COLUMN IF NOT EXISTS yes_voters TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.xs_lineage ADD COLUMN IF NOT EXISTS no_voters TEXT[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS xs_review_drafts_status_idx ON public.xs_review_drafts_v2(status);
CREATE INDEX IF NOT EXISTS xs_audit_created_idx ON public.xs_audit_v2(created_at DESC);
CREATE INDEX IF NOT EXISTS xs_backups_created_idx ON public.xs_backups_v2(created_at DESC);

CREATE OR REPLACE FUNCTION public.xs_audit_trigger_v2()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  INSERT INTO public.xs_audit_v2(actor_id,actor_name,action,entity,entity_id,before_data,after_data)
  VALUES (auth.uid()::text, COALESCE(auth.jwt()->>'name',''), TG_OP, TG_TABLE_NAME,
          COALESCE(NEW.id,OLD.id)::text,
          CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) ELSE NULL END,
          CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) ELSE NULL END);
  RETURN COALESCE(NEW,OLD);
END $fn$;

DROP TRIGGER IF EXISTS xs_audit_feedback ON public.xs_feedback;
CREATE TRIGGER xs_audit_feedback AFTER INSERT OR UPDATE OR DELETE ON public.xs_feedback FOR EACH ROW EXECUTE FUNCTION public.xs_audit_trigger_v2();
DROP TRIGGER IF EXISTS xs_audit_overrides ON public.xs_overrides;
CREATE TRIGGER xs_audit_overrides AFTER INSERT OR UPDATE OR DELETE ON public.xs_overrides FOR EACH ROW EXECUTE FUNCTION public.xs_audit_trigger_v2();
DROP TRIGGER IF EXISTS xs_audit_lineage ON public.xs_lineage;
CREATE TRIGGER xs_audit_lineage AFTER INSERT OR UPDATE OR DELETE ON public.xs_lineage FOR EACH ROW EXECUTE FUNCTION public.xs_audit_trigger_v2();

CREATE OR REPLACE FUNCTION public.xs_is_reviewer_v2(p_uid TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT EXISTS(SELECT 1 FROM public.xs_reviewers_v2 WHERE owner_id=p_uid AND active=TRUE)
$fn$;

CREATE OR REPLACE FUNCTION public.xs_review_me_v2()
RETURNS TABLE(owner_id TEXT, display_name TEXT, role TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'review login required'; END IF;
  RETURN QUERY SELECT r.owner_id,r.display_name,r.role FROM public.xs_reviewers_v2 r
    WHERE r.owner_id=auth.uid()::text AND r.active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'reviewer not authorized'; END IF;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_review_request_v2()
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'login required'; END IF;
  INSERT INTO public.xs_review_requests_v2(owner_id,display_name)
  VALUES (auth.uid()::text, COALESCE(auth.jwt()->>'name',''))
  ON CONFLICT(owner_id) DO UPDATE SET display_name=EXCLUDED.display_name,created_at=now();
  RETURN TRUE;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_backup_create_v2(p_kind TEXT DEFAULT 'manual')
RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE bid BIGINT;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  INSERT INTO public.xs_backups_v2(kind,actor_id,row_counts,data)
  VALUES (p_kind,auth.uid()::text,
    jsonb_build_object('feedback',(SELECT count(*) FROM public.xs_feedback),'overrides',(SELECT count(*) FROM public.xs_overrides),'lineage',(SELECT count(*) FROM public.xs_lineage)),
    jsonb_build_object('feedback',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'target',target,'status',status,'payload',payload-'img','review_version',review_version) ORDER BY id),'[]'::jsonb) FROM public.xs_feedback),
                       'overrides',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'okey',okey,'enabled',enabled,'note',note,'row',row-'img'-'album') ORDER BY id),'[]'::jsonb) FROM public.xs_overrides),
                       'lineage',(SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY id),'[]'::jsonb) FROM public.xs_lineage t)))
  RETURNING id INTO bid;
  RETURN bid;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_review_list_v2()
RETURNS SETOF public.xs_feedback LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY SELECT * FROM public.xs_feedback ORDER BY created_at DESC LIMIT 500;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_review_draft_list_v2()
RETURNS TABLE(fb_id BIGINT, action TEXT, patch JSONB, base_version INTEGER, editor_id TEXT, editor_name TEXT, updated_at TIMESTAMPTZ)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY SELECT d.fb_id,d.action,d.patch,d.base_version,d.editor_id,d.editor_name,d.updated_at
    FROM public.xs_review_drafts_v2 d WHERE d.status='draft' ORDER BY d.updated_at DESC;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_review_draft_save_v2(p_fb_id BIGINT,p_action TEXT,p_patch JSONB,p_base_version INTEGER)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE me RECORD; did BIGINT;
BEGIN
  SELECT * INTO me FROM public.xs_reviewers_v2 WHERE owner_id=auth.uid()::text AND active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_action NOT IN ('pass','rej') THEN RAISE EXCEPTION 'bad action'; END IF;
  IF octet_length(p_patch::text)>3000000 THEN RAISE EXCEPTION 'draft too large'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.xs_feedback WHERE id=p_fb_id) THEN RAISE EXCEPTION 'feedback not found'; END IF;
  INSERT INTO public.xs_review_drafts_v2(fb_id,editor_id,editor_name,action,patch,base_version,status,updated_at)
  VALUES (p_fb_id,me.owner_id,me.display_name,p_action,p_patch,p_base_version,'draft',now())
  ON CONFLICT(fb_id) DO UPDATE SET editor_id=EXCLUDED.editor_id,editor_name=EXCLUDED.editor_name,
    action=EXCLUDED.action,patch=EXCLUDED.patch,base_version=EXCLUDED.base_version,
    status='draft',updated_at=now() RETURNING id INTO did;
  RETURN jsonb_build_object('ok',true,'id',did,'patch',p_patch);
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_review_publish_v2(p_ids BIGINT[],p_expected INTEGER)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE me RECORD; d RECORD; f RECORD; v_bid BIGINT; v_count INTEGER:=0; v_kind TEXT; v_okey TEXT; v_child TEXT; v_rel JSONB;
BEGIN
  SELECT * INTO me FROM public.xs_reviewers_v2 WHERE owner_id=auth.uid()::text AND active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_ids IS NULL OR array_length(p_ids,1) IS NULL OR array_length(p_ids,1)<>p_expected THEN RAISE EXCEPTION 'publish list changed'; END IF;
  SELECT count(*) INTO v_count FROM public.xs_review_drafts_v2
    WHERE fb_id=ANY(p_ids) AND status='draft' AND action IN ('pass','rej');
  IF v_count<>p_expected THEN RAISE EXCEPTION 'some items have no draft'; END IF;
  SELECT count(*) INTO v_count FROM public.xs_feedback f JOIN public.xs_review_drafts_v2 d ON d.fb_id=f.id
    WHERE f.id=ANY(p_ids) AND d.base_version=f.review_version;
  IF v_count<>p_expected THEN RAISE EXCEPTION 'source changed; refresh before publishing'; END IF;
  v_bid := public.xs_backup_create_v2('before_publish');
  FOR d IN SELECT * FROM public.xs_review_drafts_v2 WHERE fb_id=ANY(p_ids) AND status='draft' FOR UPDATE LOOP
    SELECT * INTO f FROM public.xs_feedback WHERE id=d.fb_id FOR UPDATE;
    IF d.action='rej' THEN
      UPDATE public.xs_feedback SET status='rej',
        payload=payload||jsonb_build_object('rvmsg',COALESCE(d.patch->>'note','')),
        review_version=review_version+1 WHERE id=f.id;
    ELSE
      v_kind := COALESCE(d.patch->>'kind','data');
      IF v_kind='lin' THEN
        v_child := 'actor:'||regexp_replace(COALESCE(f.payload->>'t',f.target),'^actor:','');
        FOR v_rel IN SELECT * FROM jsonb_array_elements(COALESCE(d.patch->'lineage','[]'::jsonb)) LOOP
          INSERT INTO public.xs_lineage(parent_key,child_key,rel,status,owner,yes,no,voters,note)
          VALUES (v_rel->>'parent_key',v_child,COALESCE(v_rel->>'rel','shicheng'),'pending','apply:'||f.id,0,0,'{}',left(COALESCE(d.patch->>'note','审查站申请发布'),200));
        END LOOP;
      ELSIF v_kind IN ('add','del','actor','duo','master','spring','history','work','region','photos','cover','imgblack','pack') THEN
        v_okey := COALESCE(d.patch->>'okey','');
        INSERT INTO public.xs_overrides(kind,okey,row,fb_id,note)
        VALUES (v_kind,v_okey,COALESCE(d.patch->'row','{}'::jsonb),f.id,left(COALESCE(d.patch->>'note','审查站统一发布'),200));
      ELSE
        RAISE EXCEPTION 'bad publish kind: %',v_kind;
      END IF;
      UPDATE public.xs_feedback SET status='pass',review_version=review_version+1 WHERE id=f.id;
    END IF;
    UPDATE public.xs_review_drafts_v2 SET status='published',updated_at=now() WHERE id=d.id;
    INSERT INTO public.xs_audit_v2(actor_id,actor_name,action,entity,entity_id,before_data,after_data)
    VALUES (me.owner_id,me.display_name,'publish','xs_feedback',f.id::text,to_jsonb(f),d.patch);
    v_count:=v_count+1;
  END LOOP;
  PERFORM public.xs_backup_create_v2('after_publish');
  RETURN jsonb_build_object('ok',true,'published',v_count,'backup_before',v_bid);
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_lin_vote_v2(p_id BIGINT,p_device TEXT,p_agree BOOLEAN)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE r public.xs_lineage%ROWTYPE; v_key TEXT; vy TEXT[]; vn TEXT[]; vyc INT; vnc INT; vst TEXT;
BEGIN
  IF p_device IS NULL OR p_device !~ '^[A-Za-z0-9_-]{6,80}$' THEN RAISE EXCEPTION 'bad voter'; END IF;
  v_key := COALESCE(NULLIF(auth.uid()::text,''),p_device);
  SELECT * INTO r FROM public.xs_lineage WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'msg','not found'); END IF;
  IF r.status='rejected' THEN RETURN jsonb_build_object('ok',false,'msg','rejected','status','rejected'); END IF;
  vy := CASE WHEN cardinality(r.yes_voters)=0 AND r.yes>0 AND cardinality(r.voters)>0 THEN r.voters ELSE r.yes_voters END;
  vn := r.no_voters;
  vy := array_remove(vy,v_key);vn := array_remove(vn,v_key);
  IF p_agree THEN vy:=array_append(vy,v_key);ELSE vn:=array_append(vn,v_key);END IF;
  vyc:=cardinality(vy);vnc:=cardinality(vn);vst:=r.status;
  IF vst='pending' AND vyc>=3 THEN vst:='confirmed';END IF;
  IF vnc>=6 AND (vyc+vnc)>=10 THEN vst:='rejected';END IF;
  UPDATE public.xs_lineage SET yes=vyc,no=vnc,voters=vy||vn,yes_voters=vy,no_voters=vn,status=vst WHERE id=p_id;
  RETURN jsonb_build_object('ok',true,'yes',vyc,'no',vnc,'participants',vyc+vnc,'status',vst);
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_list_v2()
RETURNS SETOF public.xs_feedback LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY SELECT * FROM public.xs_feedback ORDER BY created_at DESC LIMIT 500;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_ov_list_v2()
RETURNS SETOF public.xs_overrides LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY SELECT * FROM public.xs_overrides ORDER BY id DESC LIMIT 300;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_ov_set_v2(p_kind TEXT,p_okey TEXT,p_row JSONB,p_fb_id BIGINT DEFAULT NULL,p_note TEXT DEFAULT NULL)
RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE nid BIGINT; BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_kind NOT IN ('add','del','actor','duo','master','spring','history','work','region','photos','cover','imgblack','pack') THEN RAISE EXCEPTION 'bad kind'; END IF;
  INSERT INTO public.xs_overrides(kind,okey,row,fb_id,note) VALUES(p_kind,p_okey,p_row,p_fb_id,p_note) RETURNING id INTO nid;
  IF p_fb_id IS NOT NULL THEN UPDATE public.xs_feedback SET status='pass',review_version=review_version+1 WHERE id=p_fb_id AND status='pending'; END IF;
  RETURN nid;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_review_v2(p_id BIGINT,p_status TEXT)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE n INTEGER; BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_status NOT IN ('pass','rej','pending') THEN RAISE EXCEPTION 'bad status'; END IF;
  UPDATE public.xs_feedback SET status=p_status,review_version=review_version+1 WHERE id=p_id;GET DIAGNOSTICS n=ROW_COUNT;RETURN n;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_fb_note_v2(p_id BIGINT,p_note TEXT)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE n INTEGER; BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.xs_feedback SET payload=payload||jsonb_build_object('rvmsg',left(p_note,200)) WHERE id=p_id;GET DIAGNOSTICS n=ROW_COUNT;RETURN n;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_ov_toggle_v2(p_id BIGINT,p_on BOOLEAN)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE n INTEGER; BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.xs_overrides SET enabled=p_on WHERE id=p_id;GET DIAGNOSTICS n=ROW_COUNT;RETURN n;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_ov_del_v2(p_id BIGINT)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE n INTEGER; BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  DELETE FROM public.xs_overrides WHERE id=p_id;GET DIAGNOSTICS n=ROW_COUNT;RETURN n;
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_lin_set_v2(p_parent TEXT,p_child TEXT,p_rel TEXT,p_note TEXT DEFAULT '作者定谱',p_addmode TEXT DEFAULT 'primary')
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE gid BIGINT; vrel TEXT; vpar TEXT; BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  vrel := CASE WHEN p_rel IN ('shicheng','daila','tiaomen','qingmen','fuzi','haiqing','bukao') THEN p_rel ELSE 'shicheng' END;
  vpar := CASE WHEN vrel='haiqing' THEN 'haiqing' WHEN vrel='bukao' THEN '__bukao__' ELSE COALESCE(p_parent,'') END;
  IF p_child IS NULL OR p_child='' OR (vrel IN ('shicheng','daila','tiaomen','qingmen','fuzi') AND vpar='') OR vpar=p_child THEN RETURN jsonb_build_object('ok',false,'msg','bad relation'); END IF;
  IF p_addmode='delone' THEN DELETE FROM public.xs_lineage WHERE child_key=p_child AND parent_key=vpar AND rel=vrel AND owner='author'; RETURN jsonb_build_object('ok',true,'deleted',true); END IF;
  IF COALESCE(p_addmode,'primary')='primary' THEN
    UPDATE public.xs_lineage SET status='pending',yes=0,no=0,voters='{}',yes_voters='{}',no_voters='{}'
      WHERE child_key=p_child AND status='confirmed' AND (rel IN ('shicheng','tiaomen','qingmen','haiqing','bukao') OR parent_key='haiqing');
  END IF;
  UPDATE public.xs_lineage SET status='confirmed',yes=3,no=0,voters='{}',yes_voters='{}',no_voters='{}',note=left(COALESCE(p_note,note),200)
    WHERE parent_key=vpar AND child_key=p_child AND rel=vrel RETURNING id INTO gid;
  IF gid IS NULL THEN INSERT INTO public.xs_lineage(parent_key,child_key,rel,status,owner,yes,no,voters,note)
    VALUES(vpar,p_child,vrel,'confirmed','author',3,0,'{}',left(COALESCE(p_note,''),200)) RETURNING id INTO gid; END IF;
  RETURN jsonb_build_object('ok',true,'id',gid);
END $fn$;

CREATE OR REPLACE FUNCTION public.xs_lin_admin_v2(p_action TEXT,p_id BIGINT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE n INTEGER; BEGIN
  IF NOT public.xs_is_reviewer_v2(auth.uid()::text) THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_action='confirm' THEN UPDATE public.xs_lineage SET status='confirmed',yes=GREATEST(yes,3),no=0,voters='{}',yes_voters='{}',no_voters='{}' WHERE id=p_id;
  ELSIF p_action='unconfirm' THEN UPDATE public.xs_lineage SET status='pending',yes=0,no=0,voters='{}',yes_voters='{}',no_voters='{}' WHERE id=p_id;
  ELSIF p_action='del' THEN DELETE FROM public.xs_lineage WHERE id=p_id; ELSE RAISE EXCEPTION 'bad action'; END IF;
  GET DIAGNOSTICS n=ROW_COUNT;RETURN jsonb_build_object('ok',n>0);
END $fn$;

SELECT public.xs_backup_create_v2('v1223_initial');
