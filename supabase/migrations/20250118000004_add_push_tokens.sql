-- Add push_token to profiles
ALTER TABLE public.profiles ADD COLUMN push_token TEXT;

-- Create index on push_token
CREATE INDEX idx_profiles_push_token ON public.profiles(push_token);

