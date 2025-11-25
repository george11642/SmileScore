'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Bell, CheckCircle, XCircle } from 'lucide-react';

export default function TestNotificationsPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string>('');
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    if (user) {
      loadPushToken();
    }
  }, [user]);

  const loadPushToken = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('id', user.id)
      .single();

    if (data?.push_token) {
      setPushToken(data.push_token);
      setStatus('Push token registered');
    } else {
      setStatus('No push token found');
    }
  };

  const registerPushToken = async () => {
    if (!user) {
      setStatus('Please log in first');
      return;
    }

    setLoading(true);
    setStatus('Registering push token...');

    try {
      // Check if we're on web
      if (typeof window !== 'undefined') {
        const { registerWebPushNotifications, isWebPushSupported } = await import('@/lib/notifications/webPushToken');
        
        if (!isWebPushSupported()) {
          setStatus('Web push notifications are not supported in this browser');
          setLoading(false);
          return;
        }

        const token = await registerWebPushNotifications();
        
        if (token) {
          // Save token to profile
          const { error } = await supabase
            .from('profiles')
            .update({ push_token: token })
            .eq('id', user.id);

          if (error) {
            setStatus(`Error saving token: ${error.message}`);
          } else {
            setPushToken(token);
            setStatus('Push token registered successfully!');
          }
        } else {
          setStatus('Failed to register push token. Check browser console for details.');
        }
      } else {
        setStatus('This function only works in the browser');
      }
    } catch (error: any) {
      console.error('Error registering push token:', error);
      setStatus(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const sendTestNotification = async () => {
    if (!user || !pushToken) {
      setTestResult({ success: false, message: 'No push token available' });
      return;
    }

    setLoading(true);
    setTestResult(null);

    try {
      const response = await fetch('/api/notifications/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          title: 'Test Notification',
          body: 'This is a test notification from SmileScore! 🎉',
          data: { type: 'test', timestamp: new Date().toISOString() },
        }),
      });

      const result = await response.json();

      if (response.ok) {
        setTestResult({ success: true, message: 'Test notification sent successfully!' });
      } else {
        setTestResult({ success: false, message: result.error || 'Failed to send notification' });
      }
    } catch (error: any) {
      setTestResult({ success: false, message: error.message || 'Error sending notification' });
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card>
          <p className="text-center">Please log in to test notifications</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <Card>
          <div className="mb-6">
            <div className="flex items-center mb-4">
              <Bell className="w-8 h-8 text-blue-600 mr-3" />
              <h1 className="text-3xl font-bold text-gray-900">Test Push Notifications</h1>
            </div>
            <p className="text-gray-600">
              Test push notification registration and sending
            </p>
          </div>

          {/* Status */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <h3 className="font-semibold text-gray-900 mb-2">Status</h3>
            <p className="text-sm text-gray-700">{status || 'Ready'}</p>
            {pushToken && (
              <p className="text-xs text-gray-500 mt-2 break-all">
                Token: {pushToken.substring(0, 50)}...
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="space-y-4">
            <Button
              onClick={registerPushToken}
              disabled={loading || !!pushToken}
              className="w-full"
            >
              {loading ? 'Registering...' : pushToken ? 'Token Registered ✓' : 'Register Push Token'}
            </Button>

            <Button
              onClick={sendTestNotification}
              disabled={loading || !pushToken}
              variant="outline"
              className="w-full"
            >
              {loading ? 'Sending...' : 'Send Test Notification'}
            </Button>

            <Button
              onClick={loadPushToken}
              variant="outline"
              className="w-full"
            >
              Refresh Status
            </Button>
          </div>

          {/* Test Result */}
          {testResult && (
            <div className={`mt-6 p-4 rounded-lg flex items-start ${
              testResult.success 
                ? 'bg-green-50 border border-green-200' 
                : 'bg-red-50 border border-red-200'
            }`}>
              {testResult.success ? (
                <CheckCircle className="w-5 h-5 text-green-600 mr-3 flex-shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-red-600 mr-3 flex-shrink-0 mt-0.5" />
              )}
              <div>
                <p className={`font-semibold ${
                  testResult.success ? 'text-green-900' : 'text-red-900'
                }`}>
                  {testResult.success ? 'Success' : 'Error'}
                </p>
                <p className={`text-sm ${
                  testResult.success ? 'text-green-700' : 'text-red-700'
                }`}>
                  {testResult.message}
                </p>
              </div>
            </div>
          )}

          {/* Instructions */}
          <div className="mt-8 p-4 bg-blue-50 rounded-lg">
            <h3 className="font-semibold text-blue-900 mb-2">Testing Instructions</h3>
            <ol className="text-sm text-blue-800 space-y-2 list-decimal list-inside">
              <li>Click "Register Push Token" to register for push notifications</li>
              <li>Grant notification permissions when prompted by your browser</li>
              <li>Allow service worker registration if prompted</li>
              <li>Once registered, click "Send Test Notification"</li>
              <li>You should receive a notification in your browser</li>
              <li>Check your browser notification settings if notifications don't appear</li>
            </ol>
            <div className="text-xs text-blue-700 mt-4 space-y-2">
              <p>
                <strong>Note:</strong> Web push notifications require HTTPS in production. 
                For local testing, use localhost (which is allowed for service workers).
              </p>
              <p>
                <strong>Browser Support:</strong> Works in Chrome, Edge, Firefox, and Safari (macOS/iOS 16.4+)
              </p>
              <p>
                <strong>Mobile App:</strong> Push notifications also work on iOS and Android through the mobile app.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

