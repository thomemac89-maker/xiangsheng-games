-- 创建全国排行榜查询函数
CREATE OR REPLACE FUNCTION public.xs_leaderboard_v1(p_limit integer DEFAULT 100)
 RETURNS TABLE(
    code text,
    man integer,
    lv integer,
    exp numeric,
    rank integer
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    SELECT 
        s.code,
        (s.data->>'man')::integer AS man,
        (s.data->>'lv')::integer AS lv,
        (s.data->>'exp')::numeric AS exp,
        ROW_NUMBER() OVER (ORDER BY (s.data->>'exp')::numeric DESC) AS rank
    FROM xs_saves s
    WHERE (s.data->>'exp')::numeric > 0
    ORDER BY (s.data->>'exp')::numeric DESC
    LIMIT COALESCE(p_limit, 100)
$function$;

-- 创建用户排行榜位置查询函数
CREATE OR REPLACE FUNCTION public.xs_user_rank_v1(p_code text)
 RETURNS TABLE(
    code text,
    man integer,
    lv integer,
    exp numeric,
    rank integer,
    total_users integer
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    SELECT 
        s.code,
        (s.data->>'man')::integer AS man,
        (s.data->>'lv')::integer AS lv,
        (s.data->>'exp')::numeric AS exp,
        ROW_NUMBER() OVER (ORDER BY (s.data->>'exp')::numeric DESC) AS rank,
        COUNT(*) OVER() AS total_users
    FROM xs_saves s
    WHERE (s.data->>'exp')::numeric > 0
    ORDER BY (s.data->>'exp')::numeric DESC
    LIMIT 1
    OFFSET (
        SELECT COUNT(*) 
        FROM xs_saves s2 
        WHERE (s2.data->>'exp')::numeric > (
            SELECT (s.data->>'exp')::numeric 
            FROM xs_saves s 
            WHERE s.code = p_code
        )
    )
$function$;