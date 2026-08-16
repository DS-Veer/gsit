CREATE TABLE public.newspapers (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  date date NOT NULL,
  file_path text NOT NULL,
  thumbnail_path text,
  file_size bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, date)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.newspapers TO authenticated;
GRANT ALL ON public.newspapers TO service_role;

ALTER TABLE public.newspapers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own newspapers" ON public.newspapers FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own newspapers" ON public.newspapers FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own newspapers" ON public.newspapers FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own newspapers" ON public.newspapers FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_newspapers_updated_at BEFORE UPDATE ON public.newspapers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_newspapers_user_date ON public.newspapers (user_id, date DESC);

CREATE POLICY "Users can read own newspaper files" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'newspapers' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can upload own newspaper files" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'newspapers' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can update own newspaper files" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'newspapers' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete own newspaper files" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'newspapers' AND auth.uid()::text = (storage.foldername(name))[1]);