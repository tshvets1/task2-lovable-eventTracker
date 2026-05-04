
-- Seed: 2 past events with attendees, tickets, and feedback
DO $$
DECLARE
  v_host uuid := '446644fb-2e43-487c-9b1f-9552daf0109c';
  v_u1 uuid := '7d42fa30-4245-4692-902b-04f1bce9f66f';
  v_u2 uuid := 'ad8d1a39-52e7-424e-a1b2-3fdce6fd2211';
  v_u3 uuid := '560a6d41-a84f-448b-aa96-0c1ee37a61a7';
  v_e1 uuid;
  v_e2 uuid;
  v_r uuid;
BEGIN
  INSERT INTO events (title, description, start_at, end_at, location, capacity, is_public, hidden, status, host_id)
  VALUES ('Spring Coffee Tasting', 'A cozy morning exploring single-origin beans from around the world.',
          now() - interval '14 days', now() - interval '14 days' + interval '2 hours',
          'Bean & Brew Café, Brooklyn', 30, true, false, 'published', v_host)
  RETURNING id INTO v_e1;

  INSERT INTO events (title, description, start_at, end_at, location, capacity, is_public, hidden, status, host_id)
  VALUES ('Indie Film Night: Shorts Showcase', 'Five award-winning shorts followed by a Q&A with directors.',
          now() - interval '7 days', now() - interval '7 days' + interval '3 hours',
          'The Lantern Theater', 80, true, false, 'published', v_host)
  RETURNING id INTO v_e2;

  -- Event 1 RSVPs (triggers create tickets)
  FOR v_r IN
    SELECT unnest(ARRAY[v_u1, v_u2, v_u3])
  LOOP
    INSERT INTO rsvps (event_id, user_id, status) VALUES (v_e1, v_r, 'going');
  END LOOP;

  -- Event 2 RSVPs
  INSERT INTO rsvps (event_id, user_id, status) VALUES (v_e2, v_u1, 'going');
  INSERT INTO rsvps (event_id, user_id, status) VALUES (v_e2, v_u2, 'going');

  -- Feedback for event 1
  INSERT INTO feedback (event_id, user_id, rating, comment) VALUES
    (v_e1, v_u1, 5, 'Loved the Ethiopian pour-over — best coffee I''ve had all month!'),
    (v_e1, v_u2, 4, 'Great vibes and friendly crowd. Would have liked a bit more seating.'),
    (v_e1, v_u3, 5, 'Perfectly organized. The host clearly knows their beans.');

  -- Feedback for event 2
  INSERT INTO feedback (event_id, user_id, rating, comment) VALUES
    (v_e2, v_u1, 4, 'Strong lineup of shorts. The Q&A was the highlight.'),
    (v_e2, v_u2, 5, 'Felt like a real festival night. Bring more popcorn next time!');
END $$;
