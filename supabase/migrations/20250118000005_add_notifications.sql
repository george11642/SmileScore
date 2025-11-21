-- Create scheduled_notifications table
CREATE TABLE IF NOT EXISTS public.scheduled_notifications (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    notification_type TEXT NOT NULL CHECK (notification_type IN ('task_reminder', 'streak_reminder', 'analysis_reminder', 'motivational', 'milestone')),
    scheduled_time TIMESTAMPTZ NOT NULL,
    task_name TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'cancelled', 'failed')),
    sent_at TIMESTAMPTZ,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add notification preference columns to profiles if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'notification_preferences') THEN
        ALTER TABLE public.profiles ADD COLUMN notification_preferences JSONB DEFAULT '{}'::jsonb;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'quiet_hours_start') THEN
        ALTER TABLE public.profiles ADD COLUMN quiet_hours_start TIME;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'quiet_hours_end') THEN
        ALTER TABLE public.profiles ADD COLUMN quiet_hours_end TIME;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'adaptive_timing_enabled') THEN
        ALTER TABLE public.profiles ADD COLUMN adaptive_timing_enabled BOOLEAN DEFAULT TRUE;
    END IF;
END $$;

-- Create indexes for scheduled_notifications
CREATE INDEX idx_scheduled_notifications_user_id ON public.scheduled_notifications(user_id);
CREATE INDEX idx_scheduled_notifications_status ON public.scheduled_notifications(status);
CREATE INDEX idx_scheduled_notifications_scheduled_time ON public.scheduled_notifications(scheduled_time);

-- Add trigger for updated_at
CREATE TRIGGER update_scheduled_notifications_updated_at BEFORE UPDATE ON public.scheduled_notifications
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

