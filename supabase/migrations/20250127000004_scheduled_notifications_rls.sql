-- Enable Row Level Security on scheduled_notifications table
ALTER TABLE public.scheduled_notifications ENABLE ROW LEVEL SECURITY;

-- Users can view their own scheduled notifications
CREATE POLICY "Users can view their own scheduled notifications"
    ON public.scheduled_notifications FOR SELECT
    USING ((select auth.uid()) = user_id);

-- Users can insert their own scheduled notifications
CREATE POLICY "Users can insert their own scheduled notifications"
    ON public.scheduled_notifications FOR INSERT
    WITH CHECK ((select auth.uid()) = user_id);

-- Users can update their own scheduled notifications
CREATE POLICY "Users can update their own scheduled notifications"
    ON public.scheduled_notifications FOR UPDATE
    USING ((select auth.uid()) = user_id)
    WITH CHECK ((select auth.uid()) = user_id);

-- Users can delete their own scheduled notifications
CREATE POLICY "Users can delete their own scheduled notifications"
    ON public.scheduled_notifications FOR DELETE
    USING ((select auth.uid()) = user_id);

-- Service role can manage all scheduled notifications
-- Needed for notification processing system to send notifications
CREATE POLICY "Service role can manage all scheduled notifications"
    ON public.scheduled_notifications FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');
