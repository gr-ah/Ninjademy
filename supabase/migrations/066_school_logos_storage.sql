-- School logo uploads. No Storage bucket exists anywhere in this project
-- yet — this is the first one. Public read (a logo needs to render in the
-- dashboard header without a signed URL, same risk profile as a public
-- avatar); writes restricted to that school's owner staff, path-scoped as
-- {school_id}/{filename} via storage.foldername(name).
INSERT INTO storage.buckets (id, name, public)
VALUES ('school-logos', 'school-logos', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "school-logos: owners can upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'school-logos'
    AND EXISTS (
      SELECT 1 FROM public.school_staff ss
      WHERE ss.user_id = auth.uid()
        AND ss.staff_role = 'owner'
        AND ss.school_id::text = (storage.foldername(name))[1]
    )
  );

CREATE POLICY "school-logos: owners can replace" ON storage.objects
  FOR UPDATE TO authenticated USING (
    bucket_id = 'school-logos'
    AND EXISTS (
      SELECT 1 FROM public.school_staff ss
      WHERE ss.user_id = auth.uid()
        AND ss.staff_role = 'owner'
        AND ss.school_id::text = (storage.foldername(name))[1]
    )
  );

CREATE POLICY "school-logos: public read" ON storage.objects
  FOR SELECT USING (bucket_id = 'school-logos');
