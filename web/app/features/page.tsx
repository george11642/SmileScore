'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import {
  Brain,
  BarChart3,
  Heart,
  Lock,
  Award,
  Users,
  ArrowRight,
  Smile
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Navigation } from '@/components/layout/Navigation';

const features = [
  {
    icon: Brain,
    title: "AI-Powered Analysis",
    description: "Advanced computer vision technology analyzes your oral health with precision. Get instant feedback on tooth coloration, plaque, gum health, and overall cleanliness.",
  },
  {
    icon: BarChart3,
    title: "Progress Tracking",
    description: "Visualize your improvement over time with detailed charts and analytics. Compare scores month-over-month and track your oral hygiene journey.",
  },
  {
    icon: Heart,
    title: "Personalized Routines",
    description: "Custom habit plans tailored to your specific oral health goals. Choose from basic hygiene, whitening, anti-sensitivity, or braces-friendly routines.",
  },
  {
    icon: Lock,
    title: "Privacy First",
    description: "Your photos are encrypted and never shared. HIPAA-compliant security ensures your data is protected with end-to-end encryption and secure AI processing.",
  },
  {
    icon: Award,
    title: "Scientifically Backed",
    description: "Developed with dental professionals to ensure accuracy and reliability. Our AI models are trained on dental health patterns to provide meaningful insights.",
  },
  {
    icon: Users,
    title: "Community Driven",
    description: "Join thousands who are improving their oral health together. Share your progress, celebrate milestones, and stay motivated with our supportive community.",
  }
];

export default function FeaturesPage() {
  return (
    <main className="min-h-screen" role="main">
      {/* Navigation Header */}
      <Navigation />
      {/* Spacer for fixed header */}
      <div className="h-16"></div>

      {/* Hero Section */}
      <section className="py-16 px-4 bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="max-w-6xl mx-auto text-center">
          <h1 className="text-4xl sm:text-5xl font-bold mb-5 bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 bg-clip-text text-transparent">
            Features
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Everything you need to improve your oral health with AI-powered guidance
          </p>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-16 px-4 bg-white dark:bg-gray-900">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <div
                key={feature.title}
                className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-xl p-6 shadow-md hover:shadow-xl transition-all duration-300 border border-teal-100 dark:border-gray-700 hover:border-teal-300 dark:hover:border-teal-600 hover:-translate-y-1"
                itemScope
                itemType="https://schema.org/Thing"
              >
                <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-lg flex items-center justify-center mb-4 shadow-lg">
                  <feature.icon className="w-6 h-6 text-white" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-semibold mb-3 text-gray-900 dark:text-gray-100" itemProp="name">
                  {feature.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-400 leading-relaxed" itemProp="description">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 px-4 bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-1/4 w-72 h-72 bg-white rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-cyan-300 rounded-full blur-3xl"></div>
        </div>
        <div className="max-w-4xl mx-auto text-center relative">
          <h2 className="text-3xl sm:text-4xl font-bold mb-3 text-white">
            Ready to Get Started?
          </h2>
          <p className="text-lg mb-8 opacity-95 max-w-2xl mx-auto text-white">
            Choose a plan that fits your needs and start improving your oral health today
          </p>
          <Link href="/pricing">
            <Button className="bg-white text-teal-600 px-8 py-4 rounded-xl hover:bg-gray-100 text-lg font-semibold shadow-xl hover:shadow-2xl transition-all duration-200 transform hover:-translate-y-0.5">
              View Pricing Plans
              <ArrowRight className="w-5 h-5 ml-2" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </section>
    </main>
  );
}

