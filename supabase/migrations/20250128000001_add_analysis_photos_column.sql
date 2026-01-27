-- Add photos and error_message columns to analyses table
-- These columns support multi-photo analysis and error tracking

-- Add photos column to store array of photo objects
-- Each photo has: url, storage_path, angle fields
ALTER TABLE public.analyses
ADD COLUMN IF NOT EXISTS photos JSONB DEFAULT NULL;

-- Add error_message column to store error details when analysis fails
ALTER TABLE public.analyses
ADD COLUMN IF NOT EXISTS error_message TEXT DEFAULT NULL;

-- Add comments explaining column purposes
COMMENT ON COLUMN public.analyses.photos IS 'Array of photo objects with url, storage_path, angle fields for multi-photo analysis';
COMMENT ON COLUMN public.analyses.error_message IS 'Error details when analysis fails, for diagnostics and user feedback';
