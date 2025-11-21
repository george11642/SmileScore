'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface Screenshot {
  id: number;
  title: string;
  description: string;
  image: string; // Placeholder for now, can be replaced with actual images
}

const screenshots: Screenshot[] = [
  {
    id: 1,
    title: "Photo Capture Interface",
    description: "Easy-to-use camera interface with guided framing to help you take the perfect photo of your smile.",
    image: "/screenshots/capture.png"
  },
  {
    id: 2,
    title: "AI Analysis Results",
    description: "Get instant feedback with detailed scores, visual breakdowns, and personalized recommendations.",
    image: "/screenshots/analysis.png"
  },
  {
    id: 3,
    title: "Score Dashboard",
    description: "Track your oral hygiene score over time with beautiful charts and progress indicators.",
    image: "/screenshots/dashboard.png"
  },
  {
    id: 4,
    title: "Habit Tracking",
    description: "Build better oral health habits with daily checklists, streaks, and routine reminders.",
    image: "/screenshots/habits.png"
  },
  {
    id: 5,
    title: "Progress Charts",
    description: "Visualize your improvement with detailed analytics and before/after comparisons.",
    image: "/screenshots/progress.png"
  }
];

export function ScreenshotCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % screenshots.length);
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev - 1 + screenshots.length) % screenshots.length);
  };

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
  };

  const currentScreenshot = screenshots[currentIndex];

  return (
    <section className="py-3 px-3 bg-gradient-to-br from-slate-50 via-white to-teal-50/30 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-lg sm:text-xl font-bold mb-2 text-center text-gray-900 dark:text-gray-100">
          See SmileScore in Action
        </h2>
        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-3 text-center">
          Explore the app interface and see how easy it is to track your oral health
        </p>

        <div className="relative">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-1 items-center">
            {/* Screenshot Display */}
            <motion.div
              key={currentIndex}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.5 }}
              className="relative max-w-[200px] mx-auto lg:max-w-none"
            >
              <div className="relative bg-gradient-to-br from-gray-900 to-black dark:from-gray-800 dark:to-gray-900 rounded-lg p-1.5 shadow-2xl">
                {/* Phone Frame */}
                <div className="bg-gradient-to-br from-slate-900 to-black dark:from-gray-900 dark:to-black rounded-lg overflow-hidden">
                  {/* Phone Header */}
                  <div className="h-3 bg-black dark:bg-gray-950 rounded-t-lg flex items-center justify-center">
                    <div className="w-12 h-0.5 bg-gray-700 dark:bg-gray-600 rounded-full"></div>
                  </div>

                  {/* App Content - Screenshot Image */}
                  <div className="aspect-[9/16] bg-gradient-to-br from-teal-500/10 via-cyan-500/10 to-blue-500/10 relative overflow-hidden">
                    <img
                      src={currentScreenshot.image}
                      alt={currentScreenshot.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        // Fallback to gradient placeholder if image fails to load
                        const target = e.target as HTMLImageElement;
                        target.style.display = 'none';
                        const fallback = target.parentElement?.querySelector('.screenshot-fallback');
                        if (fallback) {
                          (fallback as HTMLElement).style.display = 'flex';
                        }
                      }}
                    />
                    {/* Fallback placeholder (hidden by default, shown on image error) */}
                    <div className="screenshot-fallback absolute inset-0 flex items-center justify-center p-4" style={{ display: 'none' }}>
                      <div className="text-center">
                        <div className="w-16 h-16 bg-gradient-to-br from-teal-500 via-cyan-500 to-blue-500 rounded-xl flex items-center justify-center mx-auto mb-3 shadow-lg">
                          <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <h3 className="text-white text-sm font-display font-bold mb-1">{currentScreenshot.title}</h3>
                        <p className="text-teal-200 text-xs">{currentScreenshot.description}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Navigation Buttons */}
              <button
                onClick={prevSlide}
                className="absolute left-0.5 top-1/2 -translate-y-1/2 p-1 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors z-10"
                aria-label="Previous screenshot"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <button
                onClick={nextSlide}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 p-1 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors z-10"
                aria-label="Next screenshot"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </motion.div>

            {/* Description Panel */}
            <motion.div
              key={`desc-${currentIndex}`}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className="space-y-2"
            >
              <div>
                <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1.5">
                  {currentScreenshot.title}
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                  {currentScreenshot.description} Our Vision AI analyzes every detail while understanding your oral health context to provide personalized insights.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <span className="px-2 py-1 bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 rounded-full text-xs font-medium">
                  AI-Powered
                </span>
                <span className="px-2 py-1 bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 rounded-full text-xs font-medium">
                  Real-time
                </span>
                <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full text-xs font-medium">
                  Privacy-First
                </span>
              </div>
            </motion.div>
          </div>

          {/* Dot Indicators */}
          <div className="flex justify-center gap-1.5 mt-3">
            {screenshots.map((_, index) => (
              <button
                key={index}
                onClick={() => goToSlide(index)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  index === currentIndex
                    ? 'bg-teal-600 dark:bg-teal-500 w-8'
                    : 'bg-gray-300 dark:bg-gray-600 hover:bg-gray-400 dark:hover:bg-gray-500 w-2'
                }`}
                aria-label={`Go to screenshot ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

