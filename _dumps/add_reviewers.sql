INSERT INTO public.xs_reviewers_v2(owner_id, display_name, role, active) VALUES
('wb:g62kD3NrVANBWVNgWONLJVOdScTI', '审核员', 'reviewer', true)
ON CONFLICT (owner_id) DO UPDATE SET active = true;
