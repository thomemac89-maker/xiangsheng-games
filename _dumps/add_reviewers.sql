INSERT INTO public.xs_reviewers_v2(owner_id, display_name, role, active) VALUES
('wb:R8bw4ZIszMOXDw5jk9H7WBeX4iwg', '审核员', 'reviewer', true),
('wb:fFZFsvL0LDsF7l14R7bvLzm0LQs4', '审核员', 'reviewer', true)
ON CONFLICT (owner_id) DO UPDATE SET active = true;
