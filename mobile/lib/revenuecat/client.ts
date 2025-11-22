import Purchases, { CustomerInfo, PurchasesOffering, PurchasesPackage } from 'react-native-purchases';
import { Platform } from 'react-native';

// Initialize RevenueCat SDK
export const initializeRevenueCat = async (userId?: string): Promise<void> => {
  try {
    const apiKey = Platform.OS === 'ios' 
      ? process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_IOS
      : process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID;

    if (!apiKey) {
      throw new Error(`RevenueCat API key not found for ${Platform.OS}`);
    }

    await Purchases.configure({ apiKey });
    
    if (userId) {
      await Purchases.logIn(userId);
    }
  } catch (error) {
    console.error('Error initializing RevenueCat:', error);
    throw error;
  }
};

// Get current offerings
export const getOfferings = async (): Promise<PurchasesOffering | null> => {
  try {
    const offerings = await Purchases.getOfferings();
    return offerings.current;
  } catch (error) {
    console.error('Error fetching offerings:', error);
    return null;
  }
};

// Get customer info
export const getCustomerInfo = async (): Promise<CustomerInfo | null> => {
  try {
    return await Purchases.getCustomerInfo();
  } catch (error) {
    console.error('Error fetching customer info:', error);
    return null;
  }
};

// Purchase a package
export const purchasePackage = async (
  packageToPurchase: PurchasesPackage,
  referralCode?: string
): Promise<CustomerInfo> => {
  try {
    // Set referral code as subscriber attribute before purchase (if provided)
    if (referralCode) {
      try {
        await Purchases.setAttributes({
          '$referralCode': referralCode,
        });
      } catch (attrError) {
        console.error('Error setting referral code attribute:', attrError);
        // Continue with purchase even if attribute setting fails
      }
    }

    const { customerInfo } = await Purchases.purchasePackage(packageToPurchase);
    
    // Also send to backend for immediate attribution (webhook will handle it too)
    if (referralCode && customerInfo.originalAppUserId) {
      try {
        const apiUrl = process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:3000';
        await fetch(`${apiUrl}/api/revenuecat/attribution`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            userId: customerInfo.originalAppUserId,
            referralCode,
          }),
        });
      } catch (attributionError) {
        console.error('Error sending referral attribution:', attributionError);
        // Don't throw - purchase succeeded, attribution is secondary
      }
    }
    
    return customerInfo;
  } catch (error: any) {
    if (error.userCancelled) {
      throw new Error('Purchase was cancelled');
    }
    throw error;
  }
};

// Restore purchases
export const restorePurchases = async (): Promise<CustomerInfo> => {
  try {
    return await Purchases.restorePurchases();
  } catch (error) {
    console.error('Error restoring purchases:', error);
    throw error;
  }
};

// Check if user has active subscription
export const hasActiveSubscription = (customerInfo: CustomerInfo | null): boolean => {
  if (!customerInfo) return false;
  
  const activeEntitlements = customerInfo.entitlements.active;
  return Object.keys(activeEntitlements).length > 0;
};

// Get subscription tier from entitlements
export const getSubscriptionTier = (customerInfo: CustomerInfo | null): 'essential' | 'pro' | null => {
  if (!customerInfo) return null;
  
  const activeEntitlements = customerInfo.entitlements.active;
  
  // Check for pro entitlement first
  if (activeEntitlements['pro']) {
    return 'pro';
  }
  
  // Check for essential entitlement
  if (activeEntitlements['essential']) {
    return 'essential';
  }
  
  return null;
};

// Get package by identifier (for pricing screen)
export const getPackageByIdentifier = async (
  identifier: string
): Promise<PurchasesPackage | null> => {
  try {
    const offering = await getOfferings();
    if (!offering) return null;
    
    return offering.availablePackages.find(pkg => pkg.identifier === identifier) || null;
  } catch (error) {
    console.error('Error getting package by identifier:', error);
    return null;
  }
};

// Sync subscription to backend
export const syncSubscriptionToBackend = async (customerInfo: CustomerInfo): Promise<void> => {
  try {
    const apiUrl = process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:3000';
    const response = await fetch(`${apiUrl}/api/revenuecat/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        customerInfo: {
          originalAppUserId: customerInfo.originalAppUserId,
          entitlements: customerInfo.entitlements,
          activeSubscriptions: customerInfo.activeSubscriptions,
          allPurchasedProductIdentifiers: customerInfo.allPurchasedProductIdentifiers,
        },
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to sync subscription to backend');
    }
  } catch (error) {
    console.error('Error syncing subscription to backend:', error);
    throw error;
  }
};

