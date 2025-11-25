import Link from 'next/link';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 py-6">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">
          Privacy Policy
        </h1>

        <div className="space-y-3 text-sm">
          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Information We Collect</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              We collect account information (name, email, password), profile data, photos you upload, analysis results, routine tracking data, and payment information (processed securely through Stripe).
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">How We Use Your Information</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              We use your information to provide and improve our services, process AI analysis, track progress, manage subscriptions, send service communications, and prevent fraud.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Data Security</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              Your data is encrypted and stored securely. Photos are stored in secure cloud storage (Supabase) and are only accessible to you and our AI processing systems. We never share your personal photos or data with third parties except as necessary to provide our services.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">AI Processing</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              Photos are processed by OpenAI's vision models. Your photos are sent securely to OpenAI for analysis and are not stored by OpenAI beyond processing. We do not use your photos to train AI models.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Your Rights</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              You can access, correct, delete, or export your data at any time. You can also opt out of marketing communications. To exercise these rights, contact us through our support channels.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Cookies & Tracking</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              We use cookies to maintain your session and improve your experience. We do not use third-party advertising cookies or tracking for marketing purposes.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Children's Privacy</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              SmileScore is not intended for children under 13. We do not knowingly collect personal information from children under 13.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Policy Updates</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              We may update this Privacy Policy from time to time. Material changes will be posted on this page with an updated date.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Contact Us</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              If you have questions about this Privacy Policy, please contact us through our support channels.
            </p>
          </section>
        </div>

        <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          <p className="text-gray-600 dark:text-gray-400 text-xs mb-2">
            Last updated: {new Date().toLocaleDateString()}
          </p>
          <Link
            href="/terms"
            className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm font-medium"
          >
            View Terms of Service →
          </Link>
        </div>
      </div>
    </div>
  );
}
