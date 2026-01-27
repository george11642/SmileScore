-- RLS Test Helper Functions
-- Provides utilities for creating test users and authenticating as them
-- Based on: https://blair-devmode.medium.com/testing-row-level-security-rls-policies-in-postgresql-with-pgtap-a-supabase-example-b435c1852602

-- Create schema for test utilities
CREATE SCHEMA IF NOT EXISTS tests;

-- Store test user IDs
CREATE TABLE IF NOT EXISTS tests.test_users (
    email TEXT PRIMARY KEY,
    user_id UUID
);

-- Create a test user in auth.users
CREATE OR REPLACE FUNCTION tests.create_supabase_user(
    p_email TEXT,
    p_role TEXT DEFAULT 'authenticated'
)
RETURNS UUID AS $$
DECLARE
    v_user_id UUID;
BEGIN
    -- Generate a UUID for the test user
    v_user_id := gen_random_uuid();

    -- Insert into auth.users (minimal fields needed)
    INSERT INTO auth.users (
        id,
        instance_id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        created_at,
        updated_at,
        raw_app_meta_data,
        raw_user_meta_data,
        is_super_admin
    ) VALUES (
        v_user_id,
        '00000000-0000-0000-0000-000000000000',
        'authenticated',
        p_role,
        p_email,
        crypt('password123', gen_salt('bf')),
        NOW(),
        NOW(),
        NOW(),
        '{"provider": "email", "providers": ["email"]}'::jsonb,
        '{}'::jsonb,
        FALSE
    );

    -- Store reference
    INSERT INTO tests.test_users (email, user_id) VALUES (p_email, v_user_id)
    ON CONFLICT (email) DO UPDATE SET user_id = v_user_id;

    RETURN v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get test user ID by email
CREATE OR REPLACE FUNCTION tests.get_supabase_uid(p_email TEXT)
RETURNS UUID AS $$
    SELECT user_id FROM tests.test_users WHERE email = p_email;
$$ LANGUAGE sql STABLE;

-- Authenticate as a test user (sets auth context)
CREATE OR REPLACE FUNCTION tests.authenticate_as(p_email TEXT)
RETURNS VOID AS $$
DECLARE
    v_user_id UUID;
BEGIN
    SELECT user_id INTO v_user_id FROM tests.test_users WHERE email = p_email;

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Test user % not found', p_email;
    END IF;

    -- Set the JWT claims that Supabase RLS policies check
    PERFORM set_config('request.jwt.claims', json_build_object(
        'sub', v_user_id::text,
        'role', 'authenticated',
        'email', p_email,
        'aud', 'authenticated'
    )::text, TRUE);

    -- Set the auth.uid() function to return this user
    PERFORM set_config('request.jwt.claim.sub', v_user_id::text, TRUE);
END;
$$ LANGUAGE plpgsql;

-- Clear authentication (reset to anonymous)
CREATE OR REPLACE FUNCTION tests.clear_authentication()
RETURNS VOID AS $$
BEGIN
    PERFORM set_config('request.jwt.claims', NULL, TRUE);
    PERFORM set_config('request.jwt.claim.sub', NULL, TRUE);
END;
$$ LANGUAGE plpgsql;

-- Clean up test users
CREATE OR REPLACE FUNCTION tests.cleanup_test_users()
RETURNS VOID AS $$
DECLARE
    v_user_id UUID;
BEGIN
    FOR v_user_id IN SELECT user_id FROM tests.test_users LOOP
        DELETE FROM auth.users WHERE id = v_user_id;
    END LOOP;
    DELETE FROM tests.test_users;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
