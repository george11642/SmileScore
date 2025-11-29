#!/usr/bin/env node

/**
 * Stripe Setup Script
 * 
 * This script creates:
 * 1. A Stripe product named "SmileScore"
 * 2. Monthly price: $11.99/month
 * 3. Yearly price: $119.99/year
 * 4. Webhook endpoint at https://smile-score.com/api/webhooks/stripe
 * 
 * Usage:
 *   STRIPE_SECRET_KEY=sk_test_... node scripts/setup-stripe.js
 * 
 * Or set STRIPE_SECRET_KEY in .env.local and run:
 *   node scripts/setup-stripe.js
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env.local') });
const Stripe = require('stripe');

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const WEBHOOK_URL = 'https://smile-score.com/api/webhooks/stripe';

if (!STRIPE_SECRET_KEY) {
  console.error('❌ Error: STRIPE_SECRET_KEY is not set');
  console.error('   Set it in .env.local or as an environment variable');
  process.exit(1);
}

const stripe = new Stripe(STRIPE_SECRET_KEY, {
  apiVersion: '2025-11-17.clover',
});

async function setupStripe() {
  try {
    console.log('🚀 Starting Stripe setup...\n');

    // 1. Create or get product
    console.log('📦 Creating product...');
    let product;
    
    // Check if product already exists
    const existingProducts = await stripe.products.list({ limit: 100 });
    const existingProduct = existingProducts.data.find(p => p.name === 'SmileScore');
    
    if (existingProduct) {
      console.log(`   ✓ Product already exists: ${existingProduct.id}`);
      product = existingProduct;
    } else {
      product = await stripe.products.create({
        name: 'SmileScore',
        description: 'AI-powered oral hygiene analysis and personalized routine tracking',
      });
      console.log(`   ✓ Created product: ${product.id}`);
    }

    // 2. Create monthly price
    console.log('\n💰 Creating monthly price ($11.99/month)...');
    let monthlyPrice;
    
    const existingMonthlyPrices = await stripe.prices.list({
      product: product.id,
      limit: 100,
    });
    const existingMonthly = existingMonthlyPrices.data.find(
      p => p.unit_amount === 1199 && p.recurring?.interval === 'month'
    );
    
    if (existingMonthly) {
      console.log(`   ✓ Monthly price already exists: ${existingMonthly.id}`);
      monthlyPrice = existingMonthly;
    } else {
      monthlyPrice = await stripe.prices.create({
        product: product.id,
        unit_amount: 1199, // $11.99
        currency: 'usd',
        recurring: {
          interval: 'month',
        },
      });
      console.log(`   ✓ Created monthly price: ${monthlyPrice.id}`);
    }

    // 3. Create yearly price
    console.log('\n💰 Creating yearly price ($119.99/year)...');
    let yearlyPrice;
    
    const existingYearly = existingMonthlyPrices.data.find(
      p => p.unit_amount === 11999 && p.recurring?.interval === 'year'
    );
    
    if (existingYearly) {
      console.log(`   ✓ Yearly price already exists: ${existingYearly.id}`);
      yearlyPrice = existingYearly;
    } else {
      yearlyPrice = await stripe.prices.create({
        product: product.id,
        unit_amount: 11999, // $119.99
        currency: 'usd',
        recurring: {
          interval: 'year',
        },
      });
      console.log(`   ✓ Created yearly price: ${yearlyPrice.id}`);
    }

    // 4. Create or update webhook endpoint
    console.log('\n🔗 Setting up webhook endpoint...');
    let webhookEndpoint;
    
    const existingWebhooks = await stripe.webhookEndpoints.list({ limit: 100 });
    const existingWebhook = existingWebhooks.data.find(
      w => w.url === WEBHOOK_URL
    );
    
    if (existingWebhook) {
      console.log(`   ✓ Webhook already exists: ${existingWebhook.id}`);
      webhookEndpoint = existingWebhook;
    } else {
      webhookEndpoint = await stripe.webhookEndpoints.create({
        url: WEBHOOK_URL,
        enabled_events: [
          'checkout.session.completed',
          'customer.subscription.created',
          'customer.subscription.updated',
          'customer.subscription.deleted',
          'invoice.payment_succeeded',
          'invoice.payment_failed',
        ],
      });
      console.log(`   ✓ Created webhook endpoint: ${webhookEndpoint.id}`);
    }

    // Output results
    console.log('\n✅ Stripe setup complete!\n');
    console.log('📋 Environment Variables to add to Vercel:\n');
    console.log(`STRIPE_SECRET_KEY=${STRIPE_SECRET_KEY}`);
    console.log(`STRIPE_WEBHOOK_SECRET=${webhookEndpoint.secret}`);
    console.log(`NEXT_PUBLIC_PRICE_MONTHLY=${monthlyPrice.id}`);
    console.log(`NEXT_PUBLIC_PRICE_YEARLY=${yearlyPrice.id}`);
    console.log(`NEXT_PUBLIC_APP_URL=https://smile-score.com\n`);
    
    console.log('📝 Summary:');
    console.log(`   Product ID: ${product.id}`);
    console.log(`   Monthly Price ID: ${monthlyPrice.id}`);
    console.log(`   Yearly Price ID: ${yearlyPrice.id}`);
    console.log(`   Webhook ID: ${webhookEndpoint.id}`);
    console.log(`   Webhook Secret: ${webhookEndpoint.secret}\n`);

  } catch (error) {
    console.error('❌ Error setting up Stripe:', error.message);
    if (error.type) {
      console.error(`   Error type: ${error.type}`);
    }
    process.exit(1);
  }
}

setupStripe();

