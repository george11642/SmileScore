-- Custom routines table for Pro tier users
-- Allows users to create custom routine sets with specific day scheduling
CREATE TABLE public.custom_routines (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    routine_set_type TEXT NOT NULL CHECK (routine_set_type IN ('daily', 'weekly', 'custom')),
    tasks JSONB NOT NULL DEFAULT '[]'::jsonb, -- Array of task objects with name, frequency, optional flag, scheduled_time, is_custom
    days_of_week INTEGER[], -- Array of day numbers (0=Sunday, 1=Monday, ..., 6=Saturday) for custom schedules
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_custom_routines_user_id ON public.custom_routines(user_id);
CREATE INDEX idx_custom_routines_user_id_active ON public.custom_routines(user_id, is_active) WHERE is_active = TRUE;
CREATE INDEX idx_custom_routines_routine_set_type ON public.custom_routines(routine_set_type);

-- Unique constraint: Only one daily and one weekly routine per user
CREATE UNIQUE INDEX idx_custom_routines_user_daily_unique 
    ON public.custom_routines(user_id, routine_set_type) 
    WHERE routine_set_type IN ('daily', 'weekly');

-- Trigger for updated_at
CREATE TRIGGER update_custom_routines_updated_at BEFORE UPDATE ON public.custom_routines
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Enable RLS
ALTER TABLE public.custom_routines ENABLE ROW LEVEL SECURITY;

-- RLS Policies for custom_routines
-- Users can only see and modify their own routines
CREATE POLICY "Users can view their own custom routines"
    ON public.custom_routines
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own custom routines"
    ON public.custom_routines
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own custom routines"
    ON public.custom_routines
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own custom routines"
    ON public.custom_routines
    FOR DELETE
    USING (auth.uid() = user_id);

