-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable Row Level Security
ALTER DATABASE postgres SET row_security = on;

-- Profiles table (extends auth.users)
CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    email TEXT,
    name TEXT,
    age_range TEXT CHECK (age_range IN ('under_18', '18_24', '25_34', '35_44', '45_54', '55_64', '65_plus')),
    sensitivity_concerns TEXT[], -- Array of concerns like 'sensitive_teeth', 'gum_bleeding', 'whitening_sensitivity'
    goals TEXT[], -- Array of goals like 'whiter_teeth', 'less_bleeding', 'fresher_breath', 'better_brushing', 'braces_friendly'
    onboarding_completed BOOLEAN DEFAULT FALSE,
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Subscriptions table
CREATE TABLE public.subscriptions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    tier TEXT NOT NULL CHECK (tier IN ('essential', 'pro')),
    status TEXT NOT NULL CHECK (status IN ('active', 'canceled', 'past_due', 'trialing', 'incomplete')),
    stripe_subscription_id TEXT UNIQUE,
    stripe_customer_id TEXT,
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, status) WHERE status = 'active'
);

-- Analyses table
CREATE TABLE public.analyses (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    photo_url TEXT NOT NULL,
    photo_storage_path TEXT NOT NULL,
    score INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
    summary JSONB NOT NULL, -- Structured JSON with what_looks_good, needs_attention, concerns, recommendations
    recommendations JSONB, -- Daily and weekly routine recommendations
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Routine templates (seed data)
CREATE TABLE public.routine_templates (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK (type IN ('basic_hygiene', 'whitening_focused', 'anti_sensitivity', 'braces_friendly')),
    description TEXT,
    tasks JSONB NOT NULL, -- Array of task objects with name, frequency, optional flag
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- User routines (user selections)
CREATE TABLE public.user_routines (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    routine_template_id UUID REFERENCES public.routine_templates(id) ON DELETE CASCADE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, routine_template_id)
);

-- Habit logs (daily completions)
CREATE TABLE public.habit_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    routine_template_id UUID REFERENCES public.routine_templates(id) ON DELETE CASCADE NOT NULL,
    task_name TEXT NOT NULL,
    completed_at TIMESTAMPTZ DEFAULT NOW(),
    date DATE NOT NULL, -- Date without time for grouping
    UNIQUE(user_id, routine_template_id, task_name, date)
);

-- Affiliates table
CREATE TABLE public.affiliates (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL UNIQUE,
    referral_code TEXT NOT NULL UNIQUE,
    tier TEXT NOT NULL DEFAULT 'base' CHECK (tier IN ('base', 'tier_1', 'tier_2')),
    commission_rate DECIMAL(5,2) NOT NULL DEFAULT 20.00 CHECK (commission_rate >= 0 AND commission_rate <= 100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Referrals table (click tracking and conversions)
CREATE TABLE public.referrals (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    affiliate_id UUID REFERENCES public.affiliates(id) ON DELETE CASCADE NOT NULL,
    referred_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    click_timestamp TIMESTAMPTZ DEFAULT NOW(),
    conversion_timestamp TIMESTAMPTZ, -- When referred user subscribed
    attribution_window_days INTEGER DEFAULT 30,
    is_converted BOOLEAN DEFAULT FALSE,
    is_fraudulent BOOLEAN DEFAULT FALSE,
    notes TEXT
);

-- Commissions table
CREATE TABLE public.commissions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    affiliate_id UUID REFERENCES public.affiliates(id) ON DELETE CASCADE NOT NULL,
    referral_id UUID REFERENCES public.referrals(id) ON DELETE SET NULL,
    amount DECIMAL(10,2) NOT NULL CHECK (amount >= 0),
    commission_rate DECIMAL(5,2) NOT NULL,
    subscription_revenue DECIMAL(10,2) NOT NULL, -- Net revenue that commission is based on
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cancelled')),
    payout_id UUID, -- Will reference payouts table
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Payouts table
CREATE TABLE public.payouts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    affiliate_id UUID REFERENCES public.affiliates(id) ON DELETE CASCADE NOT NULL,
    amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
    method TEXT NOT NULL, -- 'paypal', 'ach', 'manual', etc.
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
    notes TEXT,
    processed_by UUID REFERENCES public.profiles(id), -- Admin who processed it
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add foreign key from commissions to payouts
ALTER TABLE public.commissions ADD CONSTRAINT commissions_payout_id_fkey 
    FOREIGN KEY (payout_id) REFERENCES public.payouts(id) ON DELETE SET NULL;

-- Indexes for performance
CREATE INDEX idx_subscriptions_user_id ON public.subscriptions(user_id);
CREATE INDEX idx_subscriptions_stripe_subscription_id ON public.subscriptions(stripe_subscription_id);
CREATE INDEX idx_analyses_user_id ON public.analyses(user_id);
CREATE INDEX idx_analyses_created_at ON public.analyses(created_at DESC);
CREATE INDEX idx_user_routines_user_id ON public.user_routines(user_id);
CREATE INDEX idx_habit_logs_user_id_date ON public.habit_logs(user_id, date DESC);
CREATE INDEX idx_affiliates_user_id ON public.affiliates(user_id);
CREATE INDEX idx_affiliates_referral_code ON public.affiliates(referral_code);
CREATE INDEX idx_referrals_affiliate_id ON public.referrals(affiliate_id);
CREATE INDEX idx_referrals_referred_user_id ON public.referrals(referred_user_id);
CREATE INDEX idx_commissions_affiliate_id ON public.commissions(affiliate_id);
CREATE INDEX idx_commissions_status ON public.commissions(status);
CREATE INDEX idx_payouts_affiliate_id ON public.payouts(affiliate_id);
CREATE INDEX idx_payouts_status ON public.payouts(status);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_affiliates_updated_at BEFORE UPDATE ON public.affiliates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_commissions_updated_at BEFORE UPDATE ON public.commissions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payouts_updated_at BEFORE UPDATE ON public.payouts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to generate unique referral code
CREATE OR REPLACE FUNCTION generate_referral_code()
RETURNS TEXT AS $$
DECLARE
    code TEXT;
    exists_check BOOLEAN;
BEGIN
    LOOP
        -- Generate 8 character alphanumeric code
        code := UPPER(SUBSTRING(MD5(RANDOM()::TEXT || NOW()::TEXT) FROM 1 FOR 8));
        SELECT EXISTS(SELECT 1 FROM public.affiliates WHERE referral_code = code) INTO exists_check;
        EXIT WHEN NOT exists_check;
    END LOOP;
    RETURN code;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate commission rate based on active referrals
CREATE OR REPLACE FUNCTION calculate_commission_rate(affiliate_uuid UUID)
RETURNS DECIMAL(5,2) AS $$
DECLARE
    active_referrals_count INTEGER;
    rate DECIMAL(5,2);
BEGIN
    -- Count active referrals (converted and not fraudulent)
    SELECT COUNT(*) INTO active_referrals_count
    FROM public.referrals r
    JOIN public.subscriptions s ON s.user_id = r.referred_user_id
    WHERE r.affiliate_id = affiliate_uuid
      AND r.is_converted = TRUE
      AND r.is_fraudulent = FALSE
      AND s.status = 'active';
    
    -- Determine commission rate based on active referrals
    IF active_referrals_count >= 50 THEN
        rate := 30.00;
    ELSIF active_referrals_count >= 10 THEN
        rate := 25.00;
    ELSE
        rate := 20.00;
    END IF;
    
    RETURN rate;
END;
$$ LANGUAGE plpgsql;

-- Function to get unpaid commission balance for an affiliate
CREATE OR REPLACE FUNCTION get_unpaid_commission_balance(affiliate_uuid UUID)
RETURNS DECIMAL(10,2) AS $$
DECLARE
    balance DECIMAL(10,2);
BEGIN
    SELECT COALESCE(SUM(amount), 0) INTO balance
    FROM public.commissions
    WHERE affiliate_id = affiliate_uuid
      AND status = 'pending';
    
    RETURN balance;
END;
$$ LANGUAGE plpgsql;

