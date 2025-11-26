-- Add status and processing_stage fields to analyses table
-- This enables dynamic loading with progress steps during analysis processing

ALTER TABLE public.analyses 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'completed' CHECK (status IN ('pending', 'processing', 'completed', 'failed'));

ALTER TABLE public.analyses 
ADD COLUMN IF NOT EXISTS processing_stage TEXT CHECK (processing_stage IN ('uploading', 'analyzing', 'generating_recommendations', 'completed'));

-- Update existing analyses to have completed status
UPDATE public.analyses 
SET status = 'completed', processing_stage = 'completed' 
WHERE status IS NULL;

-- Add index for faster queries on processing analyses
CREATE INDEX IF NOT EXISTS idx_analyses_status ON public.analyses(status) WHERE status IN ('pending', 'processing');

-- Add comments
COMMENT ON COLUMN public.analyses.status IS 'Analysis processing status: pending, processing, completed, or failed';
COMMENT ON COLUMN public.analyses.processing_stage IS 'Current stage of processing: uploading, analyzing, generating_recommendations, or completed';

