-- RLS Policy Tests
-- Validates that users cannot access other users' data
-- Run with: supabase db test

-- Load test helpers first (run rls_test_helpers.sql before this)

BEGIN;

-- Enable pgTAP
SELECT plan(12);

-- =====================================================
-- SETUP: Create test users
-- =====================================================

SELECT tests.create_supabase_user('user_a@test.com');
SELECT tests.create_supabase_user('user_b@test.com');

-- Create profile for user_a (trigger should create automatically, but ensure it exists)
INSERT INTO public.profiles (id, email, name)
SELECT tests.get_supabase_uid('user_a@test.com'), 'user_a@test.com', 'User A'
ON CONFLICT (id) DO UPDATE SET name = 'User A';

-- Create profile for user_b
INSERT INTO public.profiles (id, email, name)
SELECT tests.get_supabase_uid('user_b@test.com'), 'user_b@test.com', 'User B'
ON CONFLICT (id) DO UPDATE SET name = 'User B';

-- =====================================================
-- TEST: profiles table RLS
-- =====================================================

-- Authenticate as user_a
SELECT tests.authenticate_as('user_a@test.com');

-- Test 1: User A can see their own profile
SELECT ok(
    (SELECT count(*) FROM public.profiles WHERE id = tests.get_supabase_uid('user_a@test.com')) = 1,
    'User A can see their own profile'
);

-- Test 2: User A cannot see User B's profile (should be filtered out)
SELECT ok(
    (SELECT count(*) FROM public.profiles WHERE id = tests.get_supabase_uid('user_b@test.com')) = 0,
    'User A cannot see User B profile'
);

-- =====================================================
-- TEST: analyses table RLS
-- =====================================================

-- Insert test analysis for user_a
INSERT INTO public.analyses (user_id, photo_url, photo_storage_path, score, summary)
VALUES (
    tests.get_supabase_uid('user_a@test.com'),
    'https://example.com/photo_a.jpg',
    'user_a/photo_a.jpg',
    85,
    '{"test": true}'::jsonb
);

-- Switch to user_b
SELECT tests.authenticate_as('user_b@test.com');

-- Test 3: User B cannot see User A's analyses
SELECT ok(
    (SELECT count(*) FROM public.analyses WHERE user_id = tests.get_supabase_uid('user_a@test.com')) = 0,
    'User B cannot see User A analyses'
);

-- Test 4: User B can insert their own analysis
SELECT lives_ok(
    $$ INSERT INTO public.analyses (user_id, photo_url, photo_storage_path, score, summary)
       VALUES (tests.get_supabase_uid('user_b@test.com'), 'https://example.com/photo_b.jpg', 'user_b/photo_b.jpg', 90, '{"test": true}'::jsonb) $$,
    'User B can insert their own analysis'
);

-- Test 5: User B cannot insert with User A's ID (RLS blocks this)
SELECT throws_ok(
    $$ INSERT INTO public.analyses (user_id, photo_url, photo_storage_path, score, summary)
       VALUES (tests.get_supabase_uid('user_a@test.com'), 'https://example.com/hack.jpg', 'hack/photo.jpg', 99, '{"hack": true}'::jsonb) $$,
    NULL, -- any error code
    NULL, -- any error message
    'User B cannot insert analysis with User A ID'
);

-- =====================================================
-- TEST: scheduled_notifications table RLS
-- =====================================================

-- Switch back to user_a
SELECT tests.authenticate_as('user_a@test.com');

-- Insert notification for user_a
INSERT INTO public.scheduled_notifications (user_id, notification_type, scheduled_time, status)
VALUES (
    tests.get_supabase_uid('user_a@test.com'),
    'task_reminder',
    NOW() + INTERVAL '1 hour',
    'pending'
);

-- Test 6: User A can see their own notification
SELECT ok(
    (SELECT count(*) FROM public.scheduled_notifications WHERE user_id = tests.get_supabase_uid('user_a@test.com')) = 1,
    'User A can see their own notifications'
);

-- Switch to user_b
SELECT tests.authenticate_as('user_b@test.com');

-- Test 7: User B cannot see User A's notifications
SELECT ok(
    (SELECT count(*) FROM public.scheduled_notifications WHERE user_id = tests.get_supabase_uid('user_a@test.com')) = 0,
    'User B cannot see User A notifications'
);

-- Test 8: User B cannot insert notification with User A's ID
SELECT throws_ok(
    $$ INSERT INTO public.scheduled_notifications (user_id, notification_type, scheduled_time, status)
       VALUES (tests.get_supabase_uid('user_a@test.com'), 'task_reminder', NOW(), 'pending') $$,
    NULL,
    NULL,
    'User B cannot insert notification with User A ID'
);

-- =====================================================
-- TEST: habit_logs table RLS
-- =====================================================

-- Get a routine template ID for testing
SELECT tests.authenticate_as('user_a@test.com');

-- Insert habit log for user_a
INSERT INTO public.habit_logs (user_id, routine_template_id, task_name, date)
SELECT
    tests.get_supabase_uid('user_a@test.com'),
    (SELECT id FROM public.routine_templates LIMIT 1),
    'brush_teeth',
    CURRENT_DATE;

-- Test 9: User A can see their own habit logs
SELECT ok(
    (SELECT count(*) FROM public.habit_logs WHERE user_id = tests.get_supabase_uid('user_a@test.com')) >= 1,
    'User A can see their own habit logs'
);

-- Switch to user_b
SELECT tests.authenticate_as('user_b@test.com');

-- Test 10: User B cannot see User A's habit logs
SELECT ok(
    (SELECT count(*) FROM public.habit_logs WHERE user_id = tests.get_supabase_uid('user_a@test.com')) = 0,
    'User B cannot see User A habit logs'
);

-- =====================================================
-- TEST: custom_routines table RLS
-- =====================================================

-- Switch to user_a
SELECT tests.authenticate_as('user_a@test.com');

-- Insert custom routine for user_a
INSERT INTO public.custom_routines (user_id, name, routine_set_type, tasks)
VALUES (
    tests.get_supabase_uid('user_a@test.com'),
    'My Custom Routine',
    'custom',
    '[{"name": "test_task", "frequency": "daily"}]'::jsonb
);

-- Test 11: User A can see their own custom routines
SELECT ok(
    (SELECT count(*) FROM public.custom_routines WHERE user_id = tests.get_supabase_uid('user_a@test.com')) = 1,
    'User A can see their own custom routines'
);

-- Switch to user_b
SELECT tests.authenticate_as('user_b@test.com');

-- Test 12: User B cannot see User A's custom routines
SELECT ok(
    (SELECT count(*) FROM public.custom_routines WHERE user_id = tests.get_supabase_uid('user_a@test.com')) = 0,
    'User B cannot see User A custom routines'
);

-- =====================================================
-- CLEANUP
-- =====================================================

SELECT tests.clear_authentication();
SELECT * FROM finish();

ROLLBACK;
