-- 高晓攀一支师承更正（待主审核确认后执行；当前不执行，不影响线上）
-- 正确链条：卢德俊 → 赵霭如 → 张喜林 → 冯春岭 → 高晓攀
-- 1. 删除错误关系：沈春和 → 冯春岭（云端 id=1456）
DELETE FROM public.xs_lineage WHERE id=1456 AND parent_key='actor:沈春和' AND child_key='actor:冯春岭';

-- 2. 补张喜林 → 冯春岭
INSERT INTO public.xs_lineage(parent_key,child_key,rel,status,owner,yes,no,voters,note)
SELECT 'actor:张喜林','actor:冯春岭','shicheng','confirmed','author',3,0,'{}','作者更正 · 冯春岭师承张喜林'
WHERE NOT EXISTS(SELECT 1 FROM public.xs_lineage WHERE parent_key='actor:张喜林' AND child_key='actor:冯春岭' AND rel='shicheng');

-- 3. 补赵霭如 → 张喜林
INSERT INTO public.xs_lineage(parent_key,child_key,rel,status,owner,yes,no,voters,note)
SELECT 'actor:赵霭如','actor:张喜林','shicheng','confirmed','author',3,0,'{}','作者更正 · 张喜林师承赵霭如'
WHERE NOT EXISTS(SELECT 1 FROM public.xs_lineage WHERE parent_key='actor:赵霭如' AND child_key='actor:张喜林' AND rel='shicheng');

-- 4. 保留既有：赵霭如 → 卢德俊（id=951）、冯春岭 → 高晓攀（id=989）
