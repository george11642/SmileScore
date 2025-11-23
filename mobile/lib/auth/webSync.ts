import { supabase } from '../supabase/client';
import * as Linking from 'expo-linking';

/**
 * Generate a URL to open the web app with the current session synced
 * 
 * This allows mobile app users to seamlessly access the web app
 * while maintaining their authentication session.
 * 
 * @param redirectPath - Optional path to redirect to after syncing (default: '/dashboard')
 * @returns URL string with session tokens as query parameters
 */
export async function generateWebAppUrl(redirectPath: string = '/dashboard'): Promise<string> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      throw new Error('No active session found. Please log in first.');
    }

    const webAppUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://www.smile-score.com';
    
    // Create URL with session tokens
    const url = new URL(webAppUrl);
    url.searchParams.set('access_token', session.access_token);
    url.searchParams.set('refresh_token', session.refresh_token);
    url.searchParams.set('redirect', redirectPath);
    
    return url.toString();
  } catch (error) {
    console.error('Error generating web app URL:', error);
    throw error;
  }
}

/**
 * Open the web app in the browser with the current session synced
 * 
 * @param redirectPath - Optional path to redirect to after syncing (default: '/dashboard')
 */
export async function openWebApp(redirectPath: string = '/dashboard'): Promise<void> {
  try {
    const url = await generateWebAppUrl(redirectPath);
    
    // Use Expo Linking to open the URL in the default browser
    const canOpen = await Linking.canOpenURL(url);
    
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      throw new Error('Cannot open URL');
    }
  } catch (error) {
    console.error('Error opening web app:', error);
    throw error;
  }
}

