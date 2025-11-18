-- Enable Row Level Security on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routine_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view their own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Admins can view all profiles
CREATE POLICY "Admins can view all profiles"
    ON public.profiles FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND is_admin = TRUE
        )
    );

-- Subscriptions policies
CREATE POLICY "Users can view their own subscriptions"
    ON public.subscriptions FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage subscriptions"
    ON public.subscriptions FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- Analyses policies
CREATE POLICY "Users can view their own analyses"
    ON public.analyses FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own analyses"
    ON public.analyses FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role can manage analyses"
    ON public.analyses FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- Routine templates policies (public read, admin write)
CREATE POLICY "Anyone can view routine templates"
    ON public.routine_templates FOR SELECT
    USING (TRUE);

CREATE POLICY "Admins can manage routine templates"
    ON public.routine_templates FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND is_admin = TRUE
        )
    );

-- User routines policies
CREATE POLICY "Users can manage their own routines"
    ON public.user_routines FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Habit logs policies
CREATE POLICY "Users can manage their own habit logs"
    ON public.habit_logs FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Affiliates policies
CREATE POLICY "Users can view their own affiliate record"
    ON public.affiliates FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage affiliates"
    ON public.affiliates FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Admins can view all affiliates"
    ON public.affiliates FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND is_admin = TRUE
        )
    );

-- Referrals policies
CREATE POLICY "Affiliates can view their own referrals"
    ON public.referrals FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.affiliates
            WHERE id = referrals.affiliate_id AND user_id = auth.uid()
        )
    );

CREATE POLICY "Service role can manage referrals"
    ON public.referrals FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Admins can view all referrals"
    ON public.referrals FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND is_admin = TRUE
        )
    );

-- Commissions policies
CREATE POLICY "Affiliates can view their own commissions"
    ON public.commissions FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.affiliates
            WHERE id = commissions.affiliate_id AND user_id = auth.uid()
        )
    );

CREATE POLICY "Service role can manage commissions"
    ON public.commissions FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Admins can view all commissions"
    ON public.commissions FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND is_admin = TRUE
        )
    );

-- Payouts policies
CREATE POLICY "Affiliates can view their own payouts"
    ON public.payouts FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.affiliates
            WHERE id = payouts.affiliate_id AND user_id = auth.uid()
        )
    );

CREATE POLICY "Admins can manage payouts"
    ON public.payouts FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND is_admin = TRUE
        )
    );

-- Function to automatically create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email)
    VALUES (NEW.id, NEW.email);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile when user signs up
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

