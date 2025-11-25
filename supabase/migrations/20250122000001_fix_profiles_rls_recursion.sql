-- Fix infinite recursion in profiles RLS policies
-- The issue: Admin policies query the profiles table to check admin status,
-- which triggers the same policies again, creating infinite recursion.

-- Solution: Create a SECURITY DEFINER function that bypasses RLS to check admin status

-- Drop existing admin policies that cause recursion
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all affiliates" ON public.affiliates;
DROP POLICY IF EXISTS "Admins can view all referrals" ON public.referrals;
DROP POLICY IF EXISTS "Admins can view all commissions" ON public.commissions;
DROP POLICY IF EXISTS "Admins can manage routine templates" ON public.routine_templates;
DROP POLICY IF EXISTS "Admins can manage payouts" ON public.payouts;

-- Create a SECURITY DEFINER function to check if a user is an admin
-- This function bypasses RLS, so it won't cause recursion
CREATE OR REPLACE FUNCTION public.is_admin(user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = user_id AND is_admin = TRUE
    );
END;
$$;

-- Recreate admin policies using the function
CREATE POLICY "Admins can view all profiles"
    ON public.profiles FOR SELECT
    USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can view all affiliates"
    ON public.affiliates FOR SELECT
    USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can view all referrals"
    ON public.referrals FOR SELECT
    USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can view all commissions"
    ON public.commissions FOR SELECT
    USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can manage routine templates"
    ON public.routine_templates FOR ALL
    USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can manage payouts"
    ON public.payouts FOR ALL
    USING (public.is_admin(auth.uid()));

