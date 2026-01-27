-- Add RLS policies to distinguish anonymous from permanent users
-- Reference: https://supabase.com/docs/guides/auth/auth-anonymous
-- Phase 5 Plan 01: Anonymous Authentication Foundation

-- ============================================================================
-- ANONYMOUS USER RESTRICTIONS
-- ============================================================================
-- These RESTRICTIVE policies ensure that anonymous users cannot perform
-- sensitive operations, even when combined with other permissive policies.
-- Use IS NOT TRUE pattern to allow both false and NULL (permanent users may
-- not have the is_anonymous claim at all).

-- Prevent anonymous users from updating their profile
-- Anonymous users can view their profile but shouldn't be able to update it
-- until they convert to a permanent user
CREATE POLICY "Anonymous users cannot update profiles"
    ON public.profiles
    AS RESTRICTIVE FOR UPDATE
    TO authenticated
    USING (
        (select (auth.jwt()->>'is_anonymous')::boolean) IS NOT TRUE
        OR (select auth.uid()) != id
    );

-- Prevent anonymous users from creating affiliate records
-- Only permanent users should be able to join the affiliate program
CREATE POLICY "Only permanent users can become affiliates"
    ON public.affiliates
    AS RESTRICTIVE FOR INSERT
    TO authenticated
    WITH CHECK (
        (select (auth.jwt()->>'is_anonymous')::boolean) IS NOT TRUE
    );

-- ============================================================================
-- ANALYSES TABLE - ANONYMOUS USERS ALLOWED
-- ============================================================================
-- Existing policies on analyses table already use (select auth.uid()) = user_id
-- pattern which works for both anonymous and permanent users.
-- No changes needed - anonymous users can:
--   - INSERT their own analyses (via "Users can insert their own analyses")
--   - SELECT their own analyses (via "Users can view their own analyses")
--
-- When sharing features are added later, add RESTRICTIVE UPDATE policy:
-- CREATE POLICY "Only permanent users can share analyses"
--     ON public.analyses
--     AS RESTRICTIVE FOR UPDATE
--     TO authenticated
--     USING (
--         (select auth.uid()) = user_id
--         AND (select (auth.jwt()->>'is_anonymous')::boolean) IS NOT TRUE
--     )
--     WITH CHECK (
--         (select auth.uid()) = user_id
--         AND (select (auth.jwt()->>'is_anonymous')::boolean) IS NOT TRUE
--     );

-- ============================================================================
-- FUTURE SHARING TABLE
-- ============================================================================
-- When scan_shares or similar table is added, prevent anonymous users from
-- creating public shares:
--
-- CREATE POLICY "Only permanent users can create shares"
--     ON public.scan_shares
--     AS RESTRICTIVE FOR INSERT
--     TO authenticated
--     WITH CHECK (
--         (select (auth.jwt()->>'is_anonymous')::boolean) IS NOT TRUE
--     );

-- ============================================================================
-- NOTES
-- ============================================================================
-- 1. Use (select auth.uid()) wrapper for performance (query planner caches result)
-- 2. Use AS RESTRICTIVE to ensure checks are enforced with other policies
-- 3. Use IS NOT TRUE to handle both false and NULL (permanent users)
-- 4. Anonymous users can still use core features (create/view scans)
-- 5. Sensitive operations (profiles, affiliates, sharing) require permanent account
