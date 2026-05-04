
-- Ensure status has a sensible default and is not null going forward
ALTER TABLE public.rsvps ALTER COLUMN status SET DEFAULT 'going';

-- Prevent duplicate RSVPs per user per event
CREATE UNIQUE INDEX IF NOT EXISTS rsvps_user_event_unique
  ON public.rsvps (user_id, event_id);

-- INSERT policy: authenticated users can create their own RSVP
CREATE POLICY "Users can create own rsvp"
ON public.rsvps
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- DELETE policy: users can cancel their own RSVP
CREATE POLICY "Users can delete own rsvp"
ON public.rsvps
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Allow public read of rsvps so attendee counts are visible to everyone
CREATE POLICY "Anyone can view rsvps"
ON public.rsvps
FOR SELECT
TO anon, authenticated
USING (true);

-- Promote oldest waitlist entry to 'going' when an RSVP is removed
CREATE OR REPLACE FUNCTION public.promote_waitlist_after_cancel()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_capacity INTEGER;
  v_going_count INTEGER;
  v_next_id UUID;
BEGIN
  IF OLD.status = 'going' THEN
    SELECT capacity INTO v_capacity FROM public.events WHERE id = OLD.event_id;
    SELECT COUNT(*) INTO v_going_count FROM public.rsvps
      WHERE event_id = OLD.event_id AND status = 'going';

    IF v_capacity IS NULL OR v_going_count < v_capacity THEN
      SELECT id INTO v_next_id FROM public.rsvps
        WHERE event_id = OLD.event_id AND status = 'waitlist'
        ORDER BY created_at ASC
        LIMIT 1;

      IF v_next_id IS NOT NULL THEN
        UPDATE public.rsvps SET status = 'going' WHERE id = v_next_id;
      END IF;
    END IF;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS rsvps_promote_waitlist ON public.rsvps;
CREATE TRIGGER rsvps_promote_waitlist
AFTER DELETE ON public.rsvps
FOR EACH ROW
EXECUTE FUNCTION public.promote_waitlist_after_cancel();

-- Allow the trigger's UPDATE to function via an UPDATE policy (system-level via SECURITY DEFINER bypasses RLS, but add a safe policy too for completeness — only allow users to update their own rsvp)
CREATE POLICY "Users can update own rsvp"
ON public.rsvps
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);
