CREATE POLICY "Feedback public after event ends"
ON public.feedback
FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = feedback.event_id
      AND e.end_at IS NOT NULL
      AND e.end_at < now()
  )
);