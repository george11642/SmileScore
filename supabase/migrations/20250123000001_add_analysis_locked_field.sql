-- Add is_locked field to analyses table
-- This field marks analyses that were created when the user's analysis limit was reached
-- Locked analyses will show blurred content with a paywall to encourage upgrades

ALTER TABLE public.analyses 
ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT FALSE;

-- Add index for faster queries on locked analyses
CREATE INDEX IF NOT EXISTS idx_analyses_is_locked ON public.analyses(is_locked) WHERE is_locked = TRUE;

-- Add comment
COMMENT ON COLUMN public.analyses.is_locked IS 'Marks analyses created when user exceeded their monthly limit. These analyses are visible but blurred with a paywall.';

