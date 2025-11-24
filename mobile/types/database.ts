// Shared database types for mobile app
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Profile = {
  id: string;
  email: string | null;
  name: string | null;
  age_range: 'under_18' | '18_24' | '25_34' | '35_44' | '45_54' | '55_64' | '65_plus' | null;
  sensitivity_concerns: string[] | null;
  goals: string[] | null;
  onboarding_completed: boolean;
  first_analysis_completed: boolean;
  is_admin: boolean;
  created_at: string;
  updated_at: string;
};

export type Subscription = {
  id: string;
  user_id: string;
  tier: 'essential' | 'pro';
  status: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete';
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  revenuecat_subscription_id: string | null;
  revenuecat_customer_id: string | null;
  payment_provider: 'stripe' | 'revenuecat';
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
  updated_at: string;
};

export type Analysis = {
  id: string;
  user_id: string;
  photo_url: string;
  photo_storage_path: string;
  score: number;
  summary: Json;
  recommendations: Json | null;
  created_at: string;
};

