-- Add first_analysis_completed field to profiles table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS first_analysis_completed BOOLEAN DEFAULT FALSE;

-- Add comment
COMMENT ON COLUMN public.profiles.first_analysis_completed IS 'Tracks whether user has completed their first photo analysis after onboarding';

