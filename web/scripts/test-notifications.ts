/**
 * Test script for push notifications
 * Run with: npx tsx scripts/test-notifications.ts
 * 
 * This script tests:
 * 1. Creating a scheduled notification
 * 2. Processing pending notifications
 * 3. Verifying the cron endpoint works
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const cronSecret = process.env.CRON_SECRET!;
const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function testNotifications() {
  console.log('🧪 Testing Push Notification System\n');

  // 1. Check for users with push tokens
  console.log('1. Checking for users with push tokens...');
  const { data: usersWithTokens, error: usersError } = await supabase
    .from('profiles')
    .select('id, email, push_token')
    .not('push_token', 'is', null)
    .limit(5);

  if (usersError) {
    console.error('❌ Error fetching users:', usersError);
    return;
  }

  if (!usersWithTokens || usersWithTokens.length === 0) {
    console.log('⚠️  No users with push tokens found.');
    console.log('   To test notifications:');
    console.log('   - Open the mobile app and log in');
    console.log('   - The app will automatically register a push token\n');
  } else {
    console.log(`✅ Found ${usersWithTokens.length} user(s) with push tokens\n`);
  }

  // 2. Create a test scheduled notification
  if (usersWithTokens && usersWithTokens.length > 0) {
    const testUser = usersWithTokens[0];
    console.log(`2. Creating test notification for user: ${testUser.email}...`);
    
    const scheduledTime = new Date();
    scheduledTime.setMinutes(scheduledTime.getMinutes() + 1); // 1 minute from now

    const { data: notification, error: notifError } = await supabase
      .from('scheduled_notifications')
      .insert({
        user_id: testUser.id,
        notification_type: 'task_reminder',
        scheduled_time: scheduledTime.toISOString(),
        task_name: 'Test Notification',
        status: 'pending',
      })
      .select()
      .single();

    if (notifError) {
      console.error('❌ Error creating notification:', notifError);
      return;
    }

    console.log(`✅ Created test notification (ID: ${notification.id})`);
    console.log(`   Scheduled for: ${scheduledTime.toLocaleString()}\n`);

    // 3. Test the process endpoint
    console.log('3. Testing notification processing endpoint...');
    console.log(`   Calling: ${appUrl}/api/notifications/process\n`);

    try {
      const response = await fetch(`${appUrl}/api/notifications/process`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${cronSecret}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      if (response.ok) {
        console.log('✅ Process endpoint responded successfully:');
        console.log(`   Processed: ${result.results?.processed || 0}`);
        console.log(`   Sent: ${result.results?.sent || 0}`);
        console.log(`   Failed: ${result.results?.failed || 0}`);
        console.log(`   Skipped: ${result.results?.skipped || 0}\n`);
      } else {
        console.error('❌ Process endpoint error:', result);
      }
    } catch (error: any) {
      console.error('❌ Error calling process endpoint:', error.message);
      console.log('\n   Make sure:');
      console.log('   - The web server is running');
      console.log('   - CRON_SECRET is set correctly');
      console.log('   - The endpoint is accessible\n');
    }

    // 4. Check notification status
    console.log('4. Checking notification status...');
    const { data: updatedNotification } = await supabase
      .from('scheduled_notifications')
      .select('status, sent_at, error_message')
      .eq('id', notification.id)
      .single();

    if (updatedNotification) {
      console.log(`   Status: ${updatedNotification.status}`);
      if (updatedNotification.sent_at) {
        console.log(`   Sent at: ${new Date(updatedNotification.sent_at).toLocaleString()}`);
      }
      if (updatedNotification.error_message) {
        console.log(`   Error: ${updatedNotification.error_message}`);
      }
    }
  }

  // 5. Test cron job configuration
  console.log('\n5. Verifying cron job configuration...');
  try {
    const vercelJson = require('../vercel.json');
    if (vercelJson.crons && vercelJson.crons.length > 0) {
      console.log('✅ vercel.json found with cron configuration:');
      vercelJson.crons.forEach((cron: any, index: number) => {
        console.log(`   Cron ${index + 1}: ${cron.path} (${cron.schedule})`);
      });
    } else {
      console.log('⚠️  No cron jobs configured in vercel.json');
    }
  } catch (error) {
    console.log('⚠️  Could not read vercel.json');
  }

  console.log('\n✨ Test complete!');
  console.log('\nNext steps:');
  console.log('1. Ensure CRON_SECRET is set in Vercel environment variables');
  console.log('2. Deploy to Vercel to activate the cron job');
  console.log('3. The cron job will run every 5 minutes automatically');
  console.log('4. Check Vercel logs to see cron job execution');
}

// Run the test
testNotifications().catch(console.error);

