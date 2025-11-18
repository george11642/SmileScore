import Link from 'next/link';
import { MedicalDisclaimer } from '@/components/auth/MedicalDisclaimer';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <div className="text-center">
            <h1 className="text-5xl font-bold mb-6">
              Improve Your Oral Hygiene with AI-Powered Guidance
            </h1>
            <p className="text-xl mb-8 max-w-2xl mx-auto">
              Take a photo, get your score, and follow personalized routines to achieve a
              healthier smile.
            </p>
            <div className="flex gap-4 justify-center">
              <Link
                href="/pricing"
                className="px-8 py-3 bg-white text-blue-600 rounded-md font-semibold hover:bg-gray-100 transition"
              >
                Get Started
              </Link>
              <Link
                href="/login"
                className="px-8 py-3 bg-transparent border-2 border-white text-white rounded-md font-semibold hover:bg-white/10 transition"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* How It Works */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-3xl font-bold text-center mb-12">How It Works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="bg-blue-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-bold text-blue-600">1</span>
            </div>
            <h3 className="text-xl font-semibold mb-2">Take a Photo</h3>
            <p className="text-gray-600">
              Use your phone's camera to take a clear photo of your teeth or smile
            </p>
          </div>
          <div className="text-center">
            <div className="bg-blue-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-bold text-blue-600">2</span>
            </div>
            <h3 className="text-xl font-semibold mb-2">Get AI Analysis</h3>
            <p className="text-gray-600">
              Receive an instant oral hygiene score and personalized recommendations
            </p>
          </div>
          <div className="text-center">
            <div className="bg-blue-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-bold text-blue-600">3</span>
            </div>
            <h3 className="text-xl font-semibold mb-2">Follow Routines</h3>
            <p className="text-gray-600">
              Track daily habits and see your progress improve over time
            </p>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="bg-gray-50 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center mb-12">Features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-xl font-semibold mb-2">AI-Powered Analysis</h3>
              <p className="text-gray-600">
                Get instant feedback on your oral hygiene with advanced AI vision technology
              </p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-xl font-semibold mb-2">Habit Tracking</h3>
              <p className="text-gray-600">
                Build better oral hygiene habits with daily checklists and streak tracking
              </p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-xl font-semibold mb-2">Progress Charts</h3>
              <p className="text-gray-600">
                Visualize your improvement over time with detailed analytics
              </p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-xl font-semibold mb-2">Personalized Routines</h3>
              <p className="text-gray-600">
                Choose from routines tailored to your goals and needs
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Privacy & Data */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-3xl font-bold text-center mb-8">Privacy & Data Security</h2>
        <div className="max-w-3xl mx-auto text-center text-gray-600">
          <p className="mb-4">
            Your photos and data are stored securely and encrypted. We never share your personal
            information with third parties.
          </p>
          <p>
            All images are processed securely and stored in compliance with industry-standard
            security practices.
          </p>
        </div>
      </div>

      {/* Medical Disclaimer */}
      <div className="bg-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <MedicalDisclaimer />
        </div>
      </div>

      {/* CTA */}
      <div className="bg-blue-600 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Improve Your Smile?</h2>
          <p className="text-xl mb-8">Start your journey to better oral hygiene today.</p>
          <Link
            href="/pricing"
            className="inline-block px-8 py-3 bg-white text-blue-600 rounded-md font-semibold hover:bg-gray-100 transition"
          >
            Get Started
          </Link>
        </div>
      </div>
    </div>
  );
}
