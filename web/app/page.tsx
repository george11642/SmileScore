'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MedicalDisclaimer } from '@/components/auth/MedicalDisclaimer';
import { motion } from 'framer-motion';
import {
  Camera,
  Sparkles,
  TrendingUp,
  Shield,
  CheckCircle,
  Star,
  ArrowRight,
  Brain,
  Users,
  Award,
  Heart,
  Smile,
  Zap,
  BarChart3,
  Lock,
  Sparkle
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FAQ } from '@/components/homepage/FAQ';
import { ScreenshotCarousel } from '@/components/homepage/ScreenshotCarousel';
import { AffiliateProgramSection } from '@/components/homepage/AffiliateProgramSection';
import { Navigation } from '@/components/layout/Navigation';

const testimonials = [
  {
    name: "Sarah Johnson",
    role: "Dental Hygienist",
    content: "SmileScore has transformed how my patients track their oral health. The AI insights are incredibly accurate.",
    avatar: "SJ",
    rating: 5,
    image: "👩‍⚕️"
  },
  {
    name: "Mike Chen",
    role: "Tech Professional",
    content: "Finally, a dental app that actually helps! My score improved from 72 to 89 in just 3 months.",
    avatar: "MC",
    rating: 5,
    image: "👨‍💻"
  },
  {
    name: "Dr. Emily Rodriguez",
    role: "Family Dentist",
    content: "I recommend SmileScore to all my patients. It's a great complement to professional dental care.",
    avatar: "ER",
    rating: 5,
    image: "👩‍⚕️"
  }
];

const stats = [
  { label: "Happy Users", value: "50K+", icon: Users, color: "from-emerald-400 to-teal-500" },
  { label: "Smiles Analyzed", value: "250K+", icon: Camera, color: "from-cyan-400 to-blue-500" },
  { label: "Average Score Improvement", value: "23%", icon: TrendingUp, color: "from-purple-400 to-pink-500" },
  { label: "5-Star Reviews", value: "4.9/5", icon: Star, color: "from-amber-400 to-orange-500" }
];

export default function HomePage() {
  // Track if we're in development mode (only set after hydration to avoid mismatch)
  const [isDevelopment, setIsDevelopment] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  // Track referral clicks (once per visitor) - client-side only
  useEffect(() => {
    // Guard for SSR - only run on client
    if (typeof window === 'undefined') return;
    
    // Mark as mounted and determine development mode after hydration
    setIsMounted(true);
    const isDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    setIsDevelopment(isDev);
    
    // Ensure router is initialized before any navigation actions
    // This prevents "Router action dispatched before initialization" error
    const initRouter = async () => {
      try {
        // Wait for Next.js router to be ready
        await new Promise(resolve => {
          if (document.readyState === 'complete') {
            resolve(undefined);
          } else {
            window.addEventListener('load', () => resolve(undefined));
          }
        });
        
      const urlParams = new URLSearchParams(window.location.search);
      const referralCode = urlParams.get('ref');
      
      if (referralCode) {
        Promise.all([
          import('@/lib/utils/referral-tracking'),
          import('@/lib/utils/affiliate-redirect')
        ]).then(([{ trackReferralClick }, { redirectAfterAffiliateClick }]) => {
          trackReferralClick(referralCode, () => {
            // Redirect after successful tracking
            redirectAfterAffiliateClick(referralCode);
          }).catch((error) => {
            // Silently fail - don't show errors to users
            console.debug('Referral tracking failed:', error);
          });
        }).catch((error) => {
          // Silently fail if module import fails
          console.debug('Referral tracking module load failed:', error);
        });
      }
    } catch (error) {
      // Silently fail on any errors
      console.debug('Referral tracking error:', error);
    }
    };
    
    initRouter();
  }, []);

  return (
    <main className="min-h-screen" role="main">
      {/* Navigation Header */}
      <Navigation />

      {/* Hero Section - Matching Cringecheck structure */}
      <section className="bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 pt-8 pb-4 px-3 sm:pt-10 sm:pb-6">
        <div className="max-w-6xl mx-auto text-center">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 bg-clip-text text-transparent">
            Your Smile, Scientifically Analyzed
          </h1>
          <p className="text-sm sm:text-base mb-1.5 text-gray-700 dark:text-gray-300 max-w-3xl mx-auto">
            Get personalized oral hygiene insights with AI-powered smile analysis. Track your progress, follow custom routines, and achieve your best smile yet.
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-2 max-w-2xl mx-auto">
            HIPAA-compliant · AI-powered analysis · Not medical advice
          </p>
          
          <div className="flex flex-col sm:flex-row gap-2 justify-center items-center mb-3">
            <Link
              href="/pricing"
              className="bg-gradient-to-r from-teal-600 to-cyan-600 text-white px-4 py-2 rounded-xl hover:from-teal-700 hover:to-cyan-700 text-sm font-semibold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:-translate-y-0.5 w-full sm:w-auto"
            >
              View Pricing
            </Link>
            <Link
              href="/login"
              className="border-2 border-teal-300 dark:border-teal-600 text-teal-700 dark:text-teal-400 px-4 py-2 rounded-xl hover:bg-teal-50 dark:hover:bg-teal-900/30 text-sm font-semibold transition-all duration-200 w-full sm:w-auto"
            >
              Sign In
            </Link>
            {(() => {
              // Determine web app URL based on environment
              // In development: use Expo dev server (localhost:8081)
              // In production: use /app route (same domain)
              // Use state to avoid hydration mismatch - always render production version initially
              const expoDevUrl = process.env.NEXT_PUBLIC_EXPO_WEB_URL || 'http://localhost:8081';
              const webAppUrl = isDevelopment && isMounted ? expoDevUrl : '/app';
              
              return (
                <a
                  href={webAppUrl}
                  {...(isDevelopment && isMounted ? { target: '_blank', rel: 'opener noreferrer' } : {})}
                  className="border-2 border-cyan-300 dark:border-cyan-600 text-cyan-700 dark:text-cyan-400 px-4 py-2 rounded-xl hover:bg-cyan-50 dark:hover:bg-cyan-900/30 text-sm font-semibold transition-all duration-200 w-full sm:w-auto"
                >
                  Try Web App
                </a>
              );
            })()}
          </div>

          {/* App Store Buttons */}
          <div className="flex flex-col sm:flex-row gap-1.5 justify-center items-center mb-2">
            <a
              href="https://apps.apple.com/app/smilescore"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900/85 border border-gray-200 dark:border-slate-800 px-2.5 py-1 rounded-lg hover:opacity-90 transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
              aria-label="Download on the App Store"
            >
              <svg className="w-4 h-4 text-black dark:text-white flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
              </svg>
              <div className="flex flex-col items-start">
                <span className="text-[9px] leading-none text-gray-600 dark:text-gray-300">Download on the</span>
                <span className="text-[10px] font-semibold leading-tight text-black dark:text-white">App Store</span>
              </div>
            </a>
            <a
              href="https://play.google.com/store/apps/details?id=com.smilescore.smilescore"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900/85 border border-gray-200 dark:border-slate-800 px-2.5 py-1 rounded-lg hover:opacity-90 transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
              aria-label="Get it on Google Play"
            >
              <svg className="w-4 h-4 text-black dark:text-white flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
              </svg>
              <div className="flex flex-col items-start">
                <span className="text-[9px] leading-none text-gray-600 dark:text-gray-300">Get it on</span>
                <span className="text-[10px] font-semibold leading-tight text-black dark:text-white">Google Play</span>
              </div>
            </a>
          </div>

          {/* Social Proof Stats - Matching Cringecheck */}
          <div className="grid grid-cols-3 gap-2 max-w-3xl mx-auto mt-3 mb-2">
            <div className="text-center p-2 rounded-xl bg-white/90 dark:bg-slate-900/75 backdrop-blur-sm border-2 border-teal-200 dark:border-slate-800 shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1">
              <div className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-teal-600 to-cyan-600 dark:from-teal-400 dark:to-cyan-400 bg-clip-text text-transparent mb-1.5">50K+</div>
              <div className="text-sm font-semibold text-gray-700 dark:text-gray-300">Happy Users</div>
            </div>
            <div className="text-center p-2 rounded-xl bg-white/90 dark:bg-slate-900/75 backdrop-blur-sm border-2 border-teal-200 dark:border-slate-800 shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1">
              <div className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-teal-600 to-cyan-600 dark:from-teal-400 dark:to-cyan-400 bg-clip-text text-transparent mb-1.5">250K+</div>
              <div className="text-sm font-semibold text-gray-700 dark:text-gray-300">Smiles Analyzed</div>
            </div>
            <div className="text-center p-2 rounded-xl bg-white/90 dark:bg-slate-900/75 backdrop-blur-sm border-2 border-teal-200 dark:border-slate-800 shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1">
              <div className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-teal-600 to-cyan-600 dark:from-teal-400 dark:to-cyan-400 bg-clip-text text-transparent mb-1.5">4.9/5</div>
              <div className="text-sm font-semibold text-gray-700 dark:text-gray-300">⭐ Average Rating</div>
            </div>
          </div>
        </div>
      </section>


      {/* How It Works - Matching Cringecheck structure */}
      <section id="about" className="py-2 px-3 bg-white dark:bg-gray-900" itemScope itemType="https://schema.org/HowTo">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold mb-2 text-center text-gray-900 dark:text-gray-100" itemProp="name">
            How SmileScore Works
          </h2>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mb-3 text-center max-w-2xl mx-auto">
            Get instant feedback on your oral health in three simple steps
          </p>
          
          <div className="grid md:grid-cols-3 gap-2 lg:gap-3">
            {[
              {
                number: '1',
                icon: '📸',
                title: 'Take a Photo',
                description: 'Use your phone\'s camera to capture a clear photo of your teeth or smile. Works with any modern smartphone.',
              },
              {
                number: '2',
                icon: '🤖',
                title: 'AI Analysis',
                description: 'Our AI analyzes your smile across multiple dimensions: tooth coloration, plaque, gum health, surface staining, and overall cleanliness.',
              },
              {
                number: '3',
                icon: '✨',
                title: 'Get Insights & Improve',
                description: 'Receive detailed scores, explanations, and personalized routine recommendations to improve your oral health over time.',
              },
            ].map((step, index) => (
              <div
                key={index}
                className="text-center relative"
                itemScope
                itemType="https://schema.org/HowToStep"
              >
                <meta itemProp="position" content={step.number} />
                <div className="mb-3 relative">
                  <div className="w-12 h-12 mx-auto bg-gradient-to-br from-teal-500 to-cyan-600 rounded-full flex items-center justify-center text-xl shadow-lg">
                    {step.icon}
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 bg-teal-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                    {step.number}
                  </div>
                </div>
                <h3 className="text-lg font-semibold mb-2 text-gray-900 dark:text-gray-100" itemProp="name">
                  {step.title}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed" itemProp="description">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid - Matching Cringecheck structure */}
      <section id="features" className="py-2 px-3 bg-gradient-to-br from-gray-50 via-teal-50 to-cyan-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold mb-2 text-center bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 bg-clip-text text-transparent">
            Why Choose SmileScore?
          </h2>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mb-3 text-center max-w-2xl mx-auto">
            Everything you need to improve your oral health with confidence
          </p>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-2 mb-3">
            {[
              {
                icon: '🧠',
                title: 'AI-Powered Analysis',
                description: 'Advanced computer vision technology analyzes your oral health with precision and provides detailed insights.',
              },
              {
                icon: '📊',
                title: 'Progress Tracking',
                description: 'Visualize your improvement over time with detailed charts and analytics showing your oral health journey.',
              },
              {
                icon: '❤️',
                title: 'Personalized Routines',
                description: 'Custom habit plans tailored to your specific oral health goals and lifestyle preferences.',
              },
              {
                icon: '🔒',
                title: 'Privacy First',
                description: 'Your photos are encrypted and never shared. HIPAA-compliant security practices protect your data.',
              },
              {
                icon: '🏆',
                title: 'Scientifically Backed',
                description: 'Developed with dental professionals to ensure accuracy and reliability in every analysis.',
              },
              {
                icon: '👥',
                title: 'Community Driven',
                description: 'Join thousands who are improving their oral health together and sharing their success stories.',
              },
            ].map((feature, index) => (
              <div
                key={index}
                className="bg-white/90 dark:bg-slate-900/75 backdrop-blur-sm rounded-xl p-3 shadow-md hover:shadow-xl transition-all duration-300 border border-teal-100 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-600 hover:-translate-y-1"
                itemScope
                itemType="https://schema.org/Thing"
              >
                <div className="text-2xl mb-3" aria-hidden="true">
                  {feature.icon}
                </div>
                <h3 className="text-lg font-semibold mb-2 text-gray-900 dark:text-gray-100" itemProp="name">
                  {feature.title}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed" itemProp="description">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>

          <div className="text-center">
            <Link
              href="/features"
              className="inline-flex items-center gap-2 text-teal-600 dark:text-teal-400 hover:text-cyan-600 dark:hover:text-cyan-400 font-semibold text-sm transition-colors group"
            >
              View All Features
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Screenshot Carousel */}
      <ScreenshotCarousel />

      {/* Testimonials - Matching Cringecheck structure */}
      <section className="py-2 px-3 bg-gradient-to-br from-slate-50 via-gray-50 to-teal-50/30 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-lg sm:text-xl font-bold mb-1.5 text-center text-gray-900 dark:text-gray-100">
            Loved by Professionals & Users
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-2 text-center">See what people are saying about SmileScore</p>

          <div className="grid md:grid-cols-3 gap-1.5">
            {testimonials.map((testimonial, index) => (
              <div
                key={testimonial.name}
                className="bg-white/90 dark:bg-slate-900/75 backdrop-blur-sm rounded-lg p-2 shadow-md hover:shadow-xl transition-all duration-300 border border-teal-100 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-600 hover:-translate-y-1"
              >
                <div className="flex items-center gap-0.5 mb-2">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} className="w-3 h-3 text-amber-400 fill-amber-400" aria-hidden="true" />
                  ))}
                </div>
                <p className="text-xs text-gray-700 dark:text-gray-300 mb-2 italic leading-relaxed">
                  &ldquo;{testimonial.content}&rdquo;
                </p>
                <div className="flex items-center gap-1.5 pt-2 border-t border-gray-200 dark:border-gray-700">
                  <div className="w-6 h-6 bg-gradient-to-br from-teal-500 via-cyan-500 to-blue-500 rounded-full flex items-center justify-center text-[10px] font-display font-bold text-white shadow-sm flex-shrink-0">
                    {testimonial.avatar}
                  </div>
                  <div>
                    <div className="font-display font-bold text-xs text-gray-900 dark:text-gray-100">{testimonial.name}</div>
                    <div className="text-[10px] text-gray-600 dark:text-gray-400">{testimonial.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Affiliate Program Section */}
      <AffiliateProgramSection />

      {/* Privacy & Security - Matching Cringecheck structure */}
      <section className="py-2 px-3 bg-white dark:bg-gray-900">
        <div className="max-w-4xl mx-auto text-center">
          <div className="w-8 h-8 mx-auto bg-gradient-to-br from-teal-500 to-cyan-600 rounded-full flex items-center justify-center mb-2 shadow-lg">
            <Shield className="w-4 h-4 text-white" aria-hidden="true" />
          </div>
          <h2 className="text-lg sm:text-xl font-bold mb-2 text-gray-900 dark:text-gray-100">
            Your Privacy & Security Matter
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-left">
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <div className="w-8 h-8 bg-teal-100 dark:bg-teal-900/30 rounded-lg flex items-center justify-center flex-shrink-0">
                  <CheckCircle className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-gray-900 dark:text-gray-100 mb-0.5 text-sm">End-to-End Encryption</h3>
                  <p className="text-xs text-gray-600 dark:text-gray-400">All photos and data are encrypted before transmission and storage</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-8 h-8 bg-teal-100 dark:bg-teal-900/30 rounded-lg flex items-center justify-center flex-shrink-0">
                  <CheckCircle className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-gray-900 dark:text-gray-100 mb-0.5 text-sm">No Third-Party Sharing</h3>
                  <p className="text-xs text-gray-600 dark:text-gray-400">Your personal information and photos are never sold or shared</p>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <div className="w-8 h-8 bg-teal-100 dark:bg-teal-900/30 rounded-lg flex items-center justify-center flex-shrink-0">
                  <CheckCircle className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-gray-900 dark:text-gray-100 mb-0.5 text-sm">HIPAA Compliant</h3>
                  <p className="text-xs text-gray-600 dark:text-gray-400">Built with healthcare privacy standards and best practices</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <div className="w-8 h-8 bg-teal-100 dark:bg-teal-900/30 rounded-lg flex items-center justify-center flex-shrink-0">
                  <CheckCircle className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-gray-900 dark:text-gray-100 mb-0.5 text-sm">Secure AI Processing</h3>
                  <p className="text-xs text-gray-600 dark:text-gray-400">Images are processed securely and deleted after analysis</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <FAQ
        items={[
          {
            question: "How does SmileScore analyze my photos?",
            answer: "SmileScore uses advanced AI vision models from OpenAI to analyze your teeth and smile photos. The AI assesses visible tooth coloration, potential plaque, gum redness, surface staining, visible alignment issues, and overall cleanliness level. It then generates a friendly, non-medical summary with an oral hygiene score from 0 to 100, along with personalized recommendations."
          },
          {
            question: "What AI models does SmileScore use?",
            answer: "SmileScore uses OpenAI's vision models to analyze your photos. These advanced AI systems are trained to recognize patterns and provide insights about oral hygiene, similar to how a dental professional might visually assess your teeth. The analysis is instant and provides detailed feedback to help you improve your oral health routine."
          },
          {
            question: "Is my data private and secure?",
            answer: "Yes, absolutely. Your photos are encrypted before transmission and storage using end-to-end encryption. We use HIPAA-compliant security practices, and your personal information and photos are never sold or shared with third parties. Images are processed securely and can be deleted after analysis if you choose."
          },
          {
            question: "Does SmileScore support mobile and web?",
            answer: "Yes! SmileScore is available on both mobile (iOS and Android) and web. You can take photos using your phone's camera in the mobile app, or upload photos through the web interface. Your data syncs across all platforms, so you can access your scores, routines, and progress from any device."
          },
          {
            question: "What platforms does SmileScore support?",
            answer: "SmileScore is available as a native mobile app for iOS and Android, and as a web application that works in any modern browser. The mobile app provides the best experience for taking photos, while the web app is perfect for viewing your progress, managing routines, and accessing your affiliate dashboard."
          },
          {
            question: "Are business or team accounts available?",
            answer: "Currently, SmileScore focuses on individual subscriptions. However, we're always exploring new features. If you're interested in business or team accounts, please contact our support team to discuss your needs."
          },
          {
            question: "Can I cancel my subscription anytime?",
            answer: "Yes, you can cancel your subscription at any time with no penalties. Your subscription will remain active until the end of your current billing period, and you'll continue to have access to all features until then. After cancellation, you can resubscribe at any time."
          },
          {
            question: "How does SmileScore protect my privacy?",
            answer: "We use multiple layers of privacy protection: end-to-end encryption for all photos and data, SHA-256 hashing for privacy protection and deduplication, HIPAA-compliant security practices, and a strict no third-party sharing policy. Your raw images are processed securely and can be deleted after analysis. We never sell or share your personal information."
          },
          {
            question: "Is this medical advice?",
            answer: "No, SmileScore is not a replacement for professional dental care and does not provide medical advice. Our AI analysis is for guidance and educational purposes only. We provide friendly, non-medical summaries to help you track your oral hygiene habits. Always consult with a licensed dentist for diagnosis, treatment, or any concerns about your oral health."
          },
          {
            question: "What if I need more analyses than my plan allows?",
            answer: "All subscribers get unlimited analyses within fair use limits. If you need more analyses, please contact support to discuss your usage needs."
          }
        ]}
      />

    </main>
  );
}
