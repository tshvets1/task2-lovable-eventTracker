
DO $$
DECLARE
  v_event_id uuid := 'd94f9d89-7799-4cf8-a28c-6ad303243508';
  r1 uuid; r2 uuid; r3 uuid;
BEGIN
  INSERT INTO public.rsvps (event_id, user_id, status) VALUES (v_event_id, 'df15629a-a88e-4ae8-b717-25048d54f25c', 'going') RETURNING id INTO r1;
  INSERT INTO public.rsvps (event_id, user_id, status) VALUES (v_event_id, '7d42fa30-4245-4692-902b-04f1bce9f66f', 'going') RETURNING id INTO r2;
  INSERT INTO public.rsvps (event_id, user_id, status) VALUES (v_event_id, '84e2aa40-952a-44e1-97a7-45c542afe51f', 'going') RETURNING id INTO r3;

  UPDATE public.tickets SET checked_in = true, checked_in_at = now() - interval '5 days 1 hour' WHERE rsvp_id IN (r1, r2);
END $$;
