DO $$
DECLARE
  v_event_id uuid := gen_random_uuid();
BEGIN
  INSERT INTO public.events (id, title, description, start_at, end_at, capacity, hidden, status, is_public, location, host_id)
  VALUES (
    v_event_id,
    'Sunset Rooftop Yoga',
    'A relaxing rooftop yoga session at golden hour with city views.',
    now() - interval '3 days' - interval '2 hours',
    now() - interval '3 days',
    30,
    false,
    'published',
    true,
    'Downtown Rooftop',
    '446644fb-2e43-487c-9b1f-9552daf0109c'
  );

  INSERT INTO public.rsvps (event_id, user_id, status) VALUES
    (v_event_id, '7d42fa30-4245-4692-902b-04f1bce9f66f', 'going'),
    (v_event_id, 'ad8d1a39-52e7-424e-a1b2-3fdce6fd2211', 'going'),
    (v_event_id, '560a6d41-a84f-448b-aa96-0c1ee37a61a7', 'going');
END $$;