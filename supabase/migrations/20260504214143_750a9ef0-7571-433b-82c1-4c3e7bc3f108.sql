DO $$
DECLARE
  v_tatsiana uuid := '560a6d41-a84f-448b-aa96-0c1ee37a61a7';
  v_host_id uuid := gen_random_uuid();
BEGIN
  -- Host organization
  INSERT INTO public.hosts (id, name, contact_email)
  VALUES (v_host_id, 'Tatsiana Events', 'tatsiana.pasiuk@ventionteams.com');

  INSERT INTO public.host_members (host_id, user_id, role)
  VALUES (v_host_id, v_tatsiana, 'host');

  -- Profiles: tatsiana = host (using existing app_role enum), others = attendee
  INSERT INTO public.profiles (user_id, role)
  SELECT id,
    CASE WHEN id = v_tatsiana THEN 'host'::app_role ELSE 'attendee'::app_role END
  FROM auth.users
  ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;

  -- Past event, 5 seats
  INSERT INTO public.events (title, description, start_at, end_at, capacity, status, is_public, location, host_id)
  VALUES (
    'Spring Wine Tasting',
    'A cozy past evening of wine tasting and conversation.',
    now() - interval '5 days' - interval '2 hours',
    now() - interval '5 days',
    5, 'published', true, 'Old Town Cellar', v_host_id
  );

  -- Future event, 2 seats
  INSERT INTO public.events (title, description, start_at, end_at, capacity, status, is_public, location, host_id)
  VALUES (
    'Summer Garden Brunch',
    'An exclusive upcoming brunch — only 2 seats available.',
    now() + interval '7 days',
    now() + interval '7 days' + interval '3 hours',
    2, 'published', true, 'Riverside Garden', v_host_id
  );
END $$;