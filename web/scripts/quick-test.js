/**
 * Quick test script for push notifications
 * Run: node scripts/quick-test.js
 */

const CRON_SECRET = process.env.CRON_SECRET || '145babbbe884b68143c5aa92d04403dfd181c95abaf8d54230042599965f234c';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

async function testEndpoint() {
  console.log('🧪 Testing Push Notification Endpoint\n');
  console.log(`URL: ${APP_URL}/api/notifications/process\n`);

  try {
    const response = await fetch(`${APP_URL}/api/notifications/process`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${CRON_SECRET}`,
        'Content-Type': 'application/json',
      },
    });

    const result = await response.json();

    if (response.ok) {
      console.log('✅ SUCCESS! Endpoint is working correctly\n');
      console.log('Results:');
      console.log(`  - Processed: ${result.results?.processed || 0}`);
      console.log(`  - Sent: ${result.results?.sent || 0}`);
      console.log(`  - Failed: ${result.results?.failed || 0}`);
      console.log(`  - Skipped: ${result.results?.skipped || 0}\n`);
      
      if (result.results?.processed === 0) {
        console.log('ℹ️  No pending notifications to process (this is normal if none are scheduled)');
      }
    } else {
      console.log('❌ ERROR:', result.error || 'Unknown error');
      console.log(`Status: ${response.status}\n`);
      
      if (response.status === 401) {
        console.log('💡 Tip: Check that CRON_SECRET matches in your environment');
      }
    }
  } catch (error) {
    console.log('❌ CONNECTION ERROR:', error.message);
    console.log('\n💡 Make sure:');
    console.log('   - The web server is running (npm run dev)');
    console.log('   - The URL is correct');
    console.log('   - You have internet connection\n');
  }
}

testEndpoint();

