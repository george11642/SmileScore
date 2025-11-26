-- Fix infinite recursion in profiles RLS policies (v2)
-- This migration ensures all recursive admin policies are removed and replaced with safe versions

-- First, drop ALL policies on profiles table to start clean
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;

-- Drop the old is_admin function if it exists (we'll recreate it)
DROP FUNCTION IF EXISTS public.is_admin(UUID);

-- Create a SECURITY DEFINER function to check if a user is an admin
-- This function bypasses RLS, so it won't cause recursion
CREATE OR REPLACE FUNCTION public.is_admin(check_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT COALESCE(
        (SELECT is_admin FROM public.profiles WHERE id = check_user_id LIMIT 1),
        FALSE
    );
$$;

-- Recreate user policies (these are safe - no recursion)
CREATE POLICY "Users can view their own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Recreate admin policy using the SECURITY DEFINER function (no recursion)
CREATE POLICY "Admins can view all profiles"
    ON public.profiles FOR SELECT
    USING (public.is_admin(auth.uid()));

-- Also fix other tables that might have recursive admin policies
DROP POLICY IF EXISTS "Admins can view all affiliates" ON public.affiliates;
DROP POLICY IF EXISTS "Admins can view all referrals" ON public.referrals;
DROP POLICY IF EXISTS "Admins can view all commissions" ON public.commissions;
DROP POLICY IF EXISTS "Admins can manage routine templates" ON public.routine_templates;
DROP POLICY IF EXISTS "Admins can manage payouts" ON public.payouts;

-- Recreate admin policies using the safe function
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

