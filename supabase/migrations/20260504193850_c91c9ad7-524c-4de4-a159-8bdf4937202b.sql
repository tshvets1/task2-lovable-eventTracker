-- Attach waitlist auto-promotion trigger and relax events SELECT for direct-link access
DROP TRIGGER IF EXISTS rsvps_promote_waitlist ON public.rsvps;
CREATE TRIGGER rsvps_promote_waitlist
AFTER DELETE OR UPDATE ON public.rsvps
FOR EACH ROW
EXECUTE FUNCTION public.promote_waitlist_after_cancel();

-- Allow viewing any event by direct link (unlisted = filtered client-side from lists)
DROP POLICY IF EXISTS "public events visible" ON public.events;
CREATE POLICY "events viewable by anyone"
ON public.events
FOR SELECT
USING (true);
