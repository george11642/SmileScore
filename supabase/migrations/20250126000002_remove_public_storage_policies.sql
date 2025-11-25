-- Remove old conflicting public upload policies
-- These were allowing public (unauthenticated) uploads which conflicts with our security model

DROP POLICY IF EXISTS "Allow public uploads to user-photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow users to view their own photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow users to delete their own photos" ON storage.objects;

