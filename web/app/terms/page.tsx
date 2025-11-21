import { MedicalDisclaimer } from '@/components/auth/MedicalDisclaimer';
import Link from 'next/link';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8 md:p-12">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent mb-8">
            Terms of Service
          </h1>

          <div className="prose prose-lg max-w-none space-y-6">
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">1. Acceptance of Terms</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                By accessing and using SmileScore, you accept and agree to be bound by the terms and
                provision of this agreement. If you do not agree to these Terms of Service, please do
                not use our service.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">2. Medical Disclaimer</h2>
              <MedicalDisclaimer className="mb-4" />
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                SmileScore is not a replacement for professional dental care. The app does not provide
                medical advice, diagnosis, or treatment. Always consult with a licensed dentist for any
                concerns about your oral health.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">3. Subscription Service</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                SmileScore is a subscription-based service. By subscribing, you agree to pay the
                recurring subscription fees as displayed at the time of purchase. Subscriptions
                automatically renew unless cancelled before the renewal date.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">4. User Responsibilities</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                You are responsible for maintaining the confidentiality of your account and password.
                You agree to provide accurate, current, and complete information during registration
                and to update such information to keep it accurate, current, and complete.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">5. Privacy</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                Your use of SmileScore is also governed by our Privacy Policy. Please review our
                Privacy Policy to understand our practices.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">6. Limitation of Liability</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                SmileScore shall not be liable for any indirect, incidental, special, consequential,
                or punitive damages resulting from your use of or inability to use the service.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">7. Changes to Terms</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                We reserve the right to modify these terms at any time. We will notify users of any
                material changes via email or through the service.
              </p>
            </section>
          </div>

          <div className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
            <p className="text-gray-600 dark:text-gray-400 text-sm">
              Last updated: {new Date().toLocaleDateString()}
            </p>
            <div className="mt-4">
              <Link
                href="/privacy"
                className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium"
              >
                View Privacy Policy →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

