-- v12.23 发布后收口：先在新版页面让主审核登录，并把 xs_review_requests_v2 中的 owner_id
-- 提升为 owner，再执行以下语句，彻底封死旧明文密钥接口。未发布新版前不要执行。

-- 例（把 <主审核uid> 换成实际 uid）：
-- INSERT INTO public.xs_reviewers_v2(owner_id,display_name,role,active)
-- VALUES ('<主审核uid>','主审核','owner',TRUE)
-- ON CONFLICT(owner_id) DO UPDATE SET role='owner',active=TRUE;

REVOKE ALL ON FUNCTION public.xs_list(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_ov_list(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_ov_set(text,text,text,jsonb,bigint,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_review(bigint,text,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_fb_note(bigint,text,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_ov_toggle(bigint,text,boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_ov_del(bigint,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_lin_set(text,text,text,text,text,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_lin_admin(text,text,bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_lin_vote(bigint,text,boolean) FROM PUBLIC, anon, authenticated;

-- 旧公开插入策略只允许 pending，保留；所有直接写核心表的能力仍由 RLS/函数控制。
