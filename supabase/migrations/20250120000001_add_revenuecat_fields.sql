-- Add RevenueCat fields to subscriptions table
ALTER TABLE public.subscriptions
ADD COLUMN IF NOT EXISTS revenuecat_subscription_id TEXT,
ADD COLUMN IF NOT EXISTS revenuecat_customer_id TEXT,
ADD COLUMN IF NOT EXISTS payment_provider TEXT DEFAULT 'stripe' CHECK (payment_provider IN ('stripe', 'revenuecat'));

-- Add unique constraint for RevenueCat subscription ID
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_revenuecat_subscription_id_unique 
ON public.subscriptions(revenuecat_subscription_id) 
WHERE revenuecat_subscription_id IS NOT NULL;

-- Update existing subscriptions to have payment_provider = 'stripe'
UPDATE public.subscriptions 
SET payment_provider = 'stripe' 
WHERE payment_provider IS NULL;

