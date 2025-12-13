export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          name: string | null;
          age_range: 'under_18' | '18_24' | '25_34' | '35_44' | '45_54' | '55_64' | '65_plus' | null;
          sensitivity_concerns: string[] | null;
          goals: string[] | null;
          onboarding_completed: boolean;
          is_admin: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          name?: string | null;
          age_range?: 'under_18' | '18_24' | '25_34' | '35_44' | '45_54' | '55_64' | '65_plus' | null;
          sensitivity_concerns?: string[] | null;
          goals?: string[] | null;
          onboarding_completed?: boolean;
          is_admin?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          name?: string | null;
          age_range?: 'under_18' | '18_24' | '25_34' | '35_44' | '45_54' | '55_64' | '65_plus' | null;
          sensitivity_concerns?: string[] | null;
          goals?: string[] | null;
          onboarding_completed?: boolean;
          is_admin?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          tier: 'essential' | 'pro';
          status: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete';
          stripe_subscription_id: string | null;
          stripe_customer_id: string | null;
          current_period_start: string | null;
          current_period_end: string | null;
          cancel_at_period_end: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          tier: 'essential' | 'pro';
          status: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete';
          stripe_subscription_id?: string | null;
          stripe_customer_id?: string | null;
          current_period_start?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          tier?: 'essential' | 'pro';
          status?: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete';
          stripe_subscription_id?: string | null;
          stripe_customer_id?: string | null;
          current_period_start?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      analyses: {
        Row: {
          id: string;
          user_id: string;
          photo_url: string;
          photo_storage_path: string;
          score: number;
          summary: Json;
          recommendations: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          photo_url: string;
          photo_storage_path: string;
          score: number;
          summary: Json;
          recommendations?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          photo_url?: string;
          photo_storage_path?: string;
          score?: number;
          summary?: Json;
          recommendations?: Json | null;
          created_at?: string;
        };
      };
      routine_templates: {
        Row: {
          id: string;
          name: string;
          type: 'basic_hygiene' | 'whitening_focused' | 'anti_sensitivity' | 'braces_friendly';
          description: string | null;
          tasks: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          type: 'basic_hygiene' | 'whitening_focused' | 'anti_sensitivity' | 'braces_friendly';
          description?: string | null;
          tasks: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          type?: 'basic_hygiene' | 'whitening_focused' | 'anti_sensitivity' | 'braces_friendly';
          description?: string | null;
          tasks?: Json;
          created_at?: string;
        };
      };
      user_routines: {
        Row: {
          id: string;
          user_id: string;
          routine_template_id: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          routine_template_id: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          routine_template_id?: string;
          is_active?: boolean;
          created_at?: string;
        };
      };
      habit_logs: {
        Row: {
          id: string;
          user_id: string;
          routine_template_id: string;
          task_name: string;
          completed_at: string;
          date: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          routine_template_id: string;
          task_name: string;
          completed_at?: string;
          date: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          routine_template_id?: string;
          task_name?: string;
          completed_at?: string;
          date?: string;
        };
      };
      affiliates: {
        Row: {
          id: string;
          user_id: string;
          referral_code: string;
          tier: 'base' | 'tier_1' | 'tier_2';
          commission_rate: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          referral_code: string;
          tier?: 'base' | 'tier_1' | 'tier_2';
          commission_rate?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          referral_code?: string;
          tier?: 'base' | 'tier_1' | 'tier_2';
          commission_rate?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      referrals: {
        Row: {
          id: string;
          affiliate_id: string;
          referred_user_id: string | null;
          click_timestamp: string;
          conversion_timestamp: string | null;
          attribution_window_days: number;
          is_converted: boolean;
          is_fraudulent: boolean;
          notes: string | null;
        };
        Insert: {
          id?: string;
          affiliate_id: string;
          referred_user_id?: string | null;
          click_timestamp?: string;
          conversion_timestamp?: string | null;
          attribution_window_days?: number;
          is_converted?: boolean;
          is_fraudulent?: boolean;
          notes?: string | null;
        };
        Update: {
          id?: string;
          affiliate_id?: string;
          referred_user_id?: string | null;
          click_timestamp?: string;
          conversion_timestamp?: string | null;
          attribution_window_days?: number;
          is_converted?: boolean;
          is_fraudulent?: boolean;
          notes?: string | null;
        };
      };
      commissions: {
        Row: {
          id: string;
          affiliate_id: string;
          referral_id: string | null;
          amount: number;
          commission_rate: number;
          subscription_revenue: number;
          status: 'pending' | 'paid' | 'cancelled';
          payout_id: string | null;
          period_start: string;
          period_end: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          affiliate_id: string;
          referral_id?: string | null;
          amount: number;
          commission_rate: number;
          subscription_revenue: number;
          status?: 'pending' | 'paid' | 'cancelled';
          payout_id?: string | null;
          period_start: string;
          period_end: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          affiliate_id?: string;
          referral_id?: string | null;
          amount?: number;
          commission_rate?: number;
          subscription_revenue?: number;
          status?: 'pending' | 'paid' | 'cancelled';
          payout_id?: string | null;
          period_start?: string;
          period_end?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      payouts: {
        Row: {
          id: string;
          affiliate_id: string;
          amount: number;
          method: string;
          status: 'pending' | 'completed' | 'failed';
          notes: string | null;
          processed_by: string | null;
          processed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          affiliate_id: string;
          amount: number;
          method: string;
          status?: 'pending' | 'completed' | 'failed';
          notes?: string | null;
          processed_by?: string | null;
          processed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          affiliate_id?: string;
          amount?: number;
          method?: string;
          status?: 'pending' | 'completed' | 'failed';
          notes?: string | null;
          processed_by?: string | null;
          processed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      payout_preferences: {
        Row: {
          id: string;
          affiliate_id: string;
          payout_method: 'paypal' | 'ach';
          paypal_email: string | null;
          bank_name: string | null;
          bank_account_holder_name: string | null;
          bank_account_number: string;
          bank_routing_number: string;
          bank_account_type: 'checking' | 'savings' | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          affiliate_id: string;
          payout_method: 'paypal' | 'ach';
          paypal_email?: string | null;
          bank_name?: string | null;
          bank_account_holder_name?: string | null;
          bank_account_number: string;
          bank_routing_number: string;
          bank_account_type?: 'checking' | 'savings' | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          affiliate_id?: string;
          payout_method?: 'paypal' | 'ach';
          paypal_email?: string | null;
          bank_name?: string | null;
          bank_account_holder_name?: string | null;
          bank_account_number?: string;
          bank_routing_number?: string;
          bank_account_type?: 'checking' | 'savings' | null;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
  };
}

