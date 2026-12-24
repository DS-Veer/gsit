DROP POLICY "Users can update their own articles" ON public.articles;
CREATE POLICY "Users can update their own recent articles"
  ON public.articles FOR UPDATE TO authenticated
  USING (
    auth.uid() = user_id
    AND created_at >= now() - interval '24 hours'
    AND created_at <= now()
  )
  WITH CHECK (
    auth.uid() = user_id
    AND created_at >= now() - interval '24 hours'
    AND created_at <= now()
  );

DROP POLICY "Users can delete their own articles" ON public.articles;
CREATE POLICY "Users can delete their own recent articles"
  ON public.articles FOR DELETE TO authenticated
  USING (
    auth.uid() = user_id
    AND created_at >= now() - interval '24 hours'
    AND created_at <= now()
  );