-- Migration: Create payout_preferences table
-- Created: 2025-12-11

CREATE TABLE IF NOT EXISTS payout_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES affiliates(id) ON DELETE CASCADE,
  payout_method TEXT NOT NULL CHECK (payout_method IN ('paypal', 'ach')),
  paypal_email TEXT,
  bank_name TEXT,
  bank_account_holder_name TEXT,
  bank_account_number TEXT NOT NULL,
  bank_routing_number TEXT NOT NULL,
  bank_account_type TEXT CHECK (bank_account_type IN ('checking', 'savings')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(affiliate_id)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_payout_preferences_affiliate_id ON payout_preferences(affiliate_id);

-- Enable RLS
ALTER TABLE payout_preferences ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Affiliates can read and update their own preferences
CREATE POLICY "Affiliates can view their own payout preferences"
  ON payout_preferences
  FOR SELECT
  USING (
    affiliate_id IN (
      SELECT id FROM affiliates WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Affiliates can update their own payout preferences"
  ON payout_preferences
  FOR UPDATE
  USING (
    affiliate_id IN (
      SELECT id FROM affiliates WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Affiliates can insert their own payout preferences"
  ON payout_preferences
  FOR INSERT
  WITH CHECK (
    affiliate_id IN (
      SELECT id FROM affiliates WHERE user_id = auth.uid()
    )
  );

-- RLS Policy: Admins can read all preferences
CREATE POLICY "Admins can view all payout preferences"
  ON payout_preferences
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_payout_preferences_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_payout_preferences_updated_at
  BEFORE UPDATE ON payout_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_payout_preferences_updated_at();
