
-- Ensure unique ticket codes
CREATE UNIQUE INDEX IF NOT EXISTS tickets_code_unique ON public.tickets(code);
CREATE UNIQUE INDEX IF NOT EXISTS tickets_rsvp_unique ON public.tickets(rsvp_id);

-- Function to create a ticket when an rsvp is going
CREATE OR REPLACE FUNCTION public.create_ticket_for_going_rsvp()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT;
BEGIN
  IF NEW.status = 'going' THEN
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    INSERT INTO public.tickets (rsvp_id, code, checked_in)
    VALUES (NEW.id, v_code, false)
    ON CONFLICT (rsvp_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS rsvps_create_ticket_insert ON public.rsvps;
CREATE TRIGGER rsvps_create_ticket_insert
AFTER INSERT ON public.rsvps
FOR EACH ROW EXECUTE FUNCTION public.create_ticket_for_going_rsvp();

-- When an rsvp is updated from waitlist -> going (e.g. promotion), create the ticket
CREATE OR REPLACE FUNCTION public.create_ticket_on_promotion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT;
BEGIN
  IF NEW.status = 'going' AND (OLD.status IS DISTINCT FROM 'going') THEN
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    INSERT INTO public.tickets (rsvp_id, code, checked_in)
    VALUES (NEW.id, v_code, false)
    ON CONFLICT (rsvp_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS rsvps_create_ticket_update ON public.rsvps;
CREATE TRIGGER rsvps_create_ticket_update
AFTER UPDATE ON public.rsvps
FOR EACH ROW EXECUTE FUNCTION public.create_ticket_on_promotion();

-- Enable RLS on tickets
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

-- Helper to check if current user owns the rsvp behind a ticket
CREATE OR REPLACE FUNCTION public.owns_ticket(_rsvp_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.rsvps r
    WHERE r.id = _rsvp_id AND r.user_id = auth.uid()
  );
$$;

-- Helper: is current user a host of the event tied to this ticket
CREATE OR REPLACE FUNCTION public.is_event_host_for_ticket(_rsvp_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.rsvps r
    JOIN public.events e ON e.id = r.event_id
    WHERE r.id = _rsvp_id
      AND public.is_checker(e.host_id)
  );
$$;

DROP POLICY IF EXISTS "Owners view their tickets" ON public.tickets;
CREATE POLICY "Owners view their tickets"
ON public.tickets FOR SELECT
TO authenticated
USING (public.owns_ticket(rsvp_id) OR public.is_event_host_for_ticket(rsvp_id));

DROP POLICY IF EXISTS "Hosts can check in tickets" ON public.tickets;
CREATE POLICY "Hosts can check in tickets"
ON public.tickets FOR UPDATE
TO authenticated
USING (public.is_event_host_for_ticket(rsvp_id))
WITH CHECK (public.is_event_host_for_ticket(rsvp_id));
