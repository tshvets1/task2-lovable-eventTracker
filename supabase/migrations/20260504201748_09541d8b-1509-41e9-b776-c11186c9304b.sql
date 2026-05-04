-- Add hidden flag to gallery and events for moderation
ALTER TABLE public.gallery ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;

-- Reporter user_id on reports
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS reporter_id uuid;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open';

-- Helper: did user attend an event (had a 'going' rsvp)
CREATE OR REPLACE FUNCTION public.user_attended_event(_event_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.rsvps
    WHERE event_id = _event_id AND user_id = _user_id AND status = 'going'
  );
$$;

-- Helper: is user a host of the event (by event_id)
CREATE OR REPLACE FUNCTION public.is_event_host(_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = _event_id AND public.is_host(e.host_id)
  );
$$;

-- ============ FEEDBACK ============
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Attendees submit feedback after event" ON public.feedback;
CREATE POLICY "Attendees submit feedback after event"
ON public.feedback FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND public.user_attended_event(event_id, auth.uid())
  AND EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.end_at IS NOT NULL AND e.end_at < now())
  AND rating BETWEEN 1 AND 5
);

DROP POLICY IF EXISTS "Feedback viewable by event host or self" ON public.feedback;
CREATE POLICY "Feedback viewable by event host or self"
ON public.feedback FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.is_event_host(event_id));

DROP POLICY IF EXISTS "Users delete own feedback" ON public.feedback;
CREATE POLICY "Users delete own feedback"
ON public.feedback FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- ============ GALLERY ============
ALTER TABLE public.gallery ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Attendees upload gallery" ON public.gallery;
CREATE POLICY "Attendees upload gallery"
ON public.gallery FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND public.user_attended_event(event_id, auth.uid())
  AND approved = false
);

DROP POLICY IF EXISTS "Gallery public when approved" ON public.gallery;
CREATE POLICY "Gallery public when approved"
ON public.gallery FOR SELECT
USING ((approved = true AND hidden = false) OR auth.uid() = user_id OR public.is_event_host(event_id));

DROP POLICY IF EXISTS "Hosts moderate gallery" ON public.gallery;
CREATE POLICY "Hosts moderate gallery"
ON public.gallery FOR UPDATE TO authenticated
USING (public.is_event_host(event_id))
WITH CHECK (public.is_event_host(event_id));

DROP POLICY IF EXISTS "Owner or host delete gallery" ON public.gallery;
CREATE POLICY "Owner or host delete gallery"
ON public.gallery FOR DELETE TO authenticated
USING (auth.uid() = user_id OR public.is_event_host(event_id));

-- ============ REPORTS ============
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated create reports" ON public.reports;
CREATE POLICY "Authenticated create reports"
ON public.reports FOR INSERT TO authenticated
WITH CHECK (auth.uid() = reporter_id AND type IN ('event','gallery'));

DROP POLICY IF EXISTS "Reporter or host views reports" ON public.reports;
CREATE POLICY "Reporter or host views reports"
ON public.reports FOR SELECT TO authenticated
USING (
  auth.uid() = reporter_id
  OR (type = 'event' AND public.is_event_host(target_id))
  OR (type = 'gallery' AND EXISTS (
        SELECT 1 FROM public.gallery g WHERE g.id = target_id AND public.is_event_host(g.event_id)
     ))
);

DROP POLICY IF EXISTS "Hosts update report status" ON public.reports;
CREATE POLICY "Hosts update report status"
ON public.reports FOR UPDATE TO authenticated
USING (
  (type = 'event' AND public.is_event_host(target_id))
  OR (type = 'gallery' AND EXISTS (
        SELECT 1 FROM public.gallery g WHERE g.id = target_id AND public.is_event_host(g.event_id)
     ))
);

-- ============ STORAGE bucket for gallery uploads ============
INSERT INTO storage.buckets (id, name, public)
VALUES ('gallery', 'gallery', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Gallery images publicly readable" ON storage.objects;
CREATE POLICY "Gallery images publicly readable"
ON storage.objects FOR SELECT
USING (bucket_id = 'gallery');

DROP POLICY IF EXISTS "Authenticated upload to own folder" ON storage.objects;
CREATE POLICY "Authenticated upload to own folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'gallery' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Owner delete own gallery files" ON storage.objects;
CREATE POLICY "Owner delete own gallery files"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'gallery' AND auth.uid()::text = (storage.foldername(name))[1]);
