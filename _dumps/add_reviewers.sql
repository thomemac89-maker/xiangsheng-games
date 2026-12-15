INSERT INTO public.xs_reviewers_v2(owner_id, display_name, role, active) VALUES
('wb:ez9i3GOXLKaUzBWUiAfmQ5gx8VB-', 'Kiki', 'reviewer', true)
ON CONFLICT (owner_id) DO UPDATE SET display_name = EXCLUDED.display_name, active = true;
