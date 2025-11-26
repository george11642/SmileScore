-- Storage RLS Policies for user-photos bucket
-- This ensures the bucket is private and users can only access their own photos
-- Note: RLS is already enabled on storage.objects by default in Supabase

-- Policy: Allow authenticated users to upload to their own folder
-- Users can only upload files to folders matching their user ID
-- storage.foldername returns array where [0] is the first folder (user ID)
CREATE POLICY "Users can upload to their own folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'user-photos' AND
  (storage.foldername(name))[1] = (select auth.uid()::text)
);

-- Policy: Allow users to read/download their own files
-- Users can only access files in folders matching their user ID
CREATE POLICY "Users can read their own files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'user-photos' AND
  (storage.foldername(name))[1] = (select auth.uid()::text)
);

-- Policy: Allow users to update their own files (for upsert operations)
CREATE POLICY "Users can update their own files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'user-photos' AND
  (storage.foldername(name))[1] = (select auth.uid()::text)
)
WITH CHECK (
  bucket_id = 'user-photos' AND
  (storage.foldername(name))[1] = (select auth.uid()::text)
);

-- Policy: Allow users to delete their own files
CREATE POLICY "Users can delete their own files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'user-photos' AND
  (storage.foldername(name))[1] = (select auth.uid()::text)
);

-- Service role can do everything (for admin operations)
CREATE POLICY "Service role can manage all files"
ON storage.objects
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

