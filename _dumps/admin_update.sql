INSERT INTO public.xs_reviewers_v2(owner_id, display_name, role, active) VALUES
('wb:bE_IkMlDM8Pm5QBuJ16jO0IMfGPY', '主审核', 'owner', true),
('wb:poFwO01ZzE5btNmqFBYrKFzWa8Ik', '轻云方出岫', 'reviewer', true),
('wb:1WVY4DV54ylwwHcmurLhhm12__Lx', '石头.聪', 'reviewer', true),
('wb:bQrbx4c0Tmc2zydJ4azxQq2-LnHC', '请关爱自闭儿童', 'reviewer', true),
('wb:RQE_HVaqCZHbTAwDd-vXOkuQQceh', '18522279866', 'reviewer', true),
('wb:83NTPqXjF0KNmEFFBETvS7NPxFJD', '身骑白马', 'reviewer', true),
('wb:io-3MuBdVQbXqRCVyXfMtJ_IzIzB', '审核员', 'reviewer', true)
ON CONFLICT (owner_id) DO UPDATE SET display_name = EXCLUDED.display_name, role = EXCLUDED.role, active = true;
DELETE FROM public.xs_review_requests_v2;
CREATE OR REPLACE FUNCTION public.xs_pair_board_v1()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT COALESCE(jsonb_agg(x ORDER BY (x->>'id')::bigint DESC), '[]'::jsonb) FROM (
    SELECT jsonb_build_object('id', id, 'dp', dp_id, 'half', offer_half,
             'nick', coalesce(offer_nick, ''), 'tok', tok, 'at', created_at) AS x
      FROM public.xs_pairs_v1
     WHERE status = 'open' AND created_at > now() - interval '7 days'
     ORDER BY id DESC LIMIT 200
  ) t
$function$;
