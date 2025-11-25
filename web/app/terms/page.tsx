import { MedicalDisclaimer } from '@/components/auth/MedicalDisclaimer';
import Link from 'next/link';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 py-6">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">
          Terms of Service
        </h1>

        <div className="space-y-3 text-sm">
          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Acceptance of Terms</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              By accessing and using SmileScore, you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to these Terms of Service, please do not use our service.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Medical Disclaimer</h2>
            <MedicalDisclaimer className="mb-2 text-sm" />
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              SmileScore is not a replacement for professional dental care. The app does not provide medical advice, diagnosis, or treatment. Always consult with a licensed dentist for any concerns about your oral health.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Subscription Service</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              SmileScore is a subscription-based service. By subscribing, you agree to pay the recurring subscription fees as displayed at the time of purchase. Subscriptions automatically renew unless cancelled before the renewal date.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">User Responsibilities</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              You are responsible for maintaining the confidentiality of your account and password. You agree to provide accurate, current, and complete information during registration and to update such information to keep it accurate, current, and complete.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Privacy</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              Your use of SmileScore is also governed by our Privacy Policy. Please review our Privacy Policy to understand our practices.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Limitation of Liability</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              SmileScore shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from your use of or inability to use the service.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Changes to Terms</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              We reserve the right to modify these terms at any time. We will notify users of any material changes via email or through the service.
            </p>
          </section>
        </div>

        <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          <p className="text-gray-600 dark:text-gray-400 text-xs mb-2">
            Last updated: {new Date().toLocaleDateString()}
          </p>
          <Link
            href="/privacy"
            className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm font-medium"
          >
            View Privacy Policy →
          </Link>
        </div>
      </div>
    </div>
  );
}
