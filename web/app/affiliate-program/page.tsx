import Link from 'next/link';
import { MedicalDisclaimer } from '@/components/auth/MedicalDisclaimer';

export default function AffiliateProgramPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white shadow rounded-lg p-8 mb-8">
          <h1 className="text-4xl font-bold mb-6">SmileScore Affiliate Program</h1>
          <p className="text-xl text-gray-600 mb-8">
            Earn recurring commissions by referring others to SmileScore. All active subscribers
            automatically become affiliates!
          </p>

          <MedicalDisclaimer className="mb-8" />

          <h2 className="text-2xl font-semibold mb-4">How It Works</h2>
          <ol className="list-decimal list-inside space-y-3 mb-8 text-gray-700">
            <li>Subscribe to SmileScore (Essential or Pro tier)</li>
            <li>You automatically become an affiliate with a unique referral code</li>
            <li>Share your referral link with friends, family, or on social media</li>
            <li>Earn commissions when someone subscribes using your link</li>
            <li>Commissions are paid on recurring subscription payments</li>
          </ol>

          <h2 className="text-2xl font-semibold mb-4">Commission Tiers</h2>
          <div className="space-y-4 mb-8">
            <div className="border-l-4 border-blue-500 pl-4">
              <h3 className="font-semibold text-lg">Base Tier: 20%</h3>
              <p className="text-gray-600">0-9 active referrals</p>
            </div>
            <div className="border-l-4 border-green-500 pl-4">
              <h3 className="font-semibold text-lg">Tier 1: 25%</h3>
              <p className="text-gray-600">10-49 active referrals</p>
            </div>
            <div className="border-l-4 border-purple-500 pl-4">
              <h3 className="font-semibold text-lg">Tier 2: 30%</h3>
              <p className="text-gray-600">50+ active referrals</p>
            </div>
          </div>

          <h2 className="text-2xl font-semibold mb-4">Example Earnings</h2>
          <div className="bg-gray-50 rounded-lg p-6 mb-8">
            <p className="mb-2">
              If you refer 10 people who subscribe to Essential ($9.99/month) at 20% commission:
            </p>
            <p className="text-2xl font-bold text-green-600">$19.98/month recurring</p>
            <p className="text-sm text-gray-600 mt-2">
              Plus you'll earn more as you reach higher tiers!
            </p>
          </div>

          <h2 className="text-2xl font-semibold mb-4">Payout Schedule</h2>
          <p className="text-gray-700 mb-4">
            Payouts are processed manually by our team. Once you have earned commissions, you can
            request a payout through your affiliate dashboard. Payouts are typically processed
            within 7-14 business days via PayPal, ACH, or other methods.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Requirements</h2>
          <ul className="list-disc list-inside space-y-2 text-gray-700 mb-8">
            <li>Active SmileScore subscription (Essential or Pro)</li>
            <li>Comply with our terms of service</li>
            <li>No fraudulent or spam referrals</li>
            <li>Referrals must be legitimate users</li>
          </ul>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-8">
            <h3 className="font-semibold text-lg mb-2">Ready to Start Earning?</h3>
            <p className="text-gray-700 mb-4">
              Subscribe to SmileScore and you'll automatically get access to your affiliate
              dashboard with your unique referral link and tracking tools.
            </p>
            <Link
              href="/pricing"
              className="inline-block px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Subscribe Now
            </Link>
          </div>

          <h2 className="text-2xl font-semibold mb-4">Questions?</h2>
          <p className="text-gray-700">
            If you have questions about the affiliate program, please contact our support team.
          </p>
        </div>
      </div>
    </div>
  );
}

