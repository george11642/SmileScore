-- Optimize RLS policies by wrapping auth.uid() in SELECT
-- This enables PostgreSQL query planner to cache the result per statement
-- instead of calling auth.uid() for every row evaluation
-- Reference: https://supabase.com/docs/guides/auth/row-level-security

-- ============================================================================
-- PROFILES TABLE
-- ============================================================================
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
    ON public.profiles FOR SELECT
    USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
    ON public.profiles FOR UPDATE
    USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
    ON public.profiles FOR INSERT
    WITH CHECK ((select auth.uid()) = id);

-- ============================================================================
-- SUBSCRIPTIONS TABLE
-- ============================================================================
DROP POLICY IF EXISTS "Users can view their own subscriptions" ON public.subscriptions;
CREATE POLICY "Users can view their own subscriptions"
    ON public.subscriptions FOR SELECT
    USING ((select auth.uid()) = user_id);

-- ============================================================================
-- ANALYSES TABLE
-- ============================================================================
DROP POLICY IF EXISTS "Users can view their own analyses" ON public.analyses;
CREATE POLICY "Users can view their own analyses"
    ON public.analyses FOR SELECT
    USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert their own analyses" ON public.analyses;
CREATE POLICY "Users can insert their own analyses"
    ON public.analyses FOR INSERT
    WITH CHECK ((select auth.uid()) = user_id);

-- ============================================================================
-- USER_ROUTINES TABLE
-- ============================================================================
DROP POLICY IF EXISTS "Users can manage their own routines" ON public.user_routines;
CREATE POLICY "Users can manage their own routines"
    ON public.user_routines FOR ALL
    USING ((select auth.uid()) = user_id)
    WITH CHECK ((select auth.uid()) = user_id);

-- ============================================================================
-- HABIT_LOGS TABLE
-- ============================================================================
DROP POLICY IF EXISTS "Users can manage their own habit logs" ON public.habit_logs;
CREATE POLICY "Users can manage their own habit logs"
    ON public.habit_logs FOR ALL
    USING ((select auth.uid()) = user_id)
    WITH CHECK ((select auth.uid()) = user_id);

-- ============================================================================
-- AFFILIATES TABLE
-- ============================================================================
DROP POLICY IF EXISTS "Users can view their own affiliate record" ON public.affiliates;
CREATE POLICY "Users can view their own affiliate record"
    ON public.affiliates FOR SELECT
    USING ((select auth.uid()) = user_id);

-- ============================================================================
-- CUSTOM_ROUTINES TABLE
-- ============================================================================
DROP POLICY IF EXISTS "Users can view their own custom routines" ON public.custom_routines;
CREATE POLICY "Users can view their own custom routines"
    ON public.custom_routines FOR SELECT
    USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert their own custom routines" ON public.custom_routines;
CREATE POLICY "Users can insert their own custom routines"
    ON public.custom_routines FOR INSERT
    WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update their own custom routines" ON public.custom_routines;
CREATE POLICY "Users can update their own custom routines"
    ON public.custom_routines FOR UPDATE
    USING ((select auth.uid()) = user_id)
    WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete their own custom routines" ON public.custom_routines;
CREATE POLICY "Users can delete their own custom routines"
    ON public.custom_routines FOR DELETE
    USING ((select auth.uid()) = user_id);
