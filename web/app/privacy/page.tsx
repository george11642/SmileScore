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
              We collect account information (name, email, password), profile data, photos you upload (including teeth and face-adjacent images captured for analysis), analysis results, routine and habit tracking data, and payment information (processed securely through Stripe).
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Face Photos & Oral Imagery</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              You provide multi-angle photos of your teeth/mouth (front, left, right, and optional top/bottom views). These photos may include parts of your face and are considered sensitive face data. They are used only for your SmileScore analyses and related features you choose (for example, progress views and share cards you generate).
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">How We Use Face Photos</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              We use your uploaded photos to: (1) generate AI-powered oral hygiene assessments and scores, (2) show your results and history, (3) let you compare past analyses, and (4) create optional shareable cards you control. We do not use your photos for advertising or to train AI models.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">AI Processing & Third Parties</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              Your photos are securely sent to OpenAI vision models solely to generate your analysis. OpenAI processes the images transiently and does not retain them for training. Beyond OpenAI as a processor, we do not sell or share your face data with third parties.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Storage & Security</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              Photos are stored in Supabase Storage and linked analysis data is stored in Supabase Postgres. Access is limited to you and the systems needed to provide the service. Data is encrypted in transit and at rest.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Retention & Deletion</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              We retain your photos and analysis data so you can view history and progress. You can delete your account in the app to remove your personal data (including associated photos), or contact support to request deletion. We keep data only as long as needed to provide the service or until you request removal.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Other Uses of Your Information</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              We also use your information to operate and improve the service, manage subscriptions, send service communications, and prevent fraud. We do not use third-party advertising trackers.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">Your Rights</h2>
            <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
              You can access, correct, delete, or export your data at any time. To exercise these rights, use the in-app account deletion option or contact us through support.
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
              If you have questions about this Privacy Policy or want to request data deletion, please contact us through our support channels.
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
