'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { MedicalDisclaimer } from '@/components/auth/MedicalDisclaimer';
import { useAuth } from '@/lib/auth/context';

const AGE_RANGES = [
  { value: 'under_18', label: 'Under 18' },
  { value: '18_24', label: '18-24' },
  { value: '25_34', label: '25-34' },
  { value: '35_44', label: '35-44' },
  { value: '45_54', label: '45-54' },
  { value: '55_64', label: '55-64' },
  { value: '65_plus', label: '65+' },
] as const;

const SENSITIVITY_CONCERNS = [
  { value: 'sensitive_teeth', label: 'Sensitive Teeth' },
  { value: 'gum_bleeding', label: 'Gum Bleeding' },
  { value: 'whitening_sensitivity', label: 'Whitening Sensitivity' },
] as const;

const GOALS = [
  { value: 'whiter_teeth', label: 'Whiter Teeth' },
  { value: 'less_bleeding', label: 'Less Bleeding' },
  { value: 'fresher_breath', label: 'Fresher Breath' },
  { value: 'better_brushing', label: 'Better Brushing Habits' },
  { value: 'braces_friendly', label: 'Braces/Aligners Friendly Care' },
] as const;

const BRUSHING_FREQUENCY = [
  { value: '1x_per_day', label: '1x per day' },
  { value: '2x_per_day', label: '2x per day' },
  { value: '3plus_per_day', label: '3+ times per day' },
] as const;

const FLOSSING_FREQUENCY = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'rarely', label: 'Rarely' },
  { value: 'never', label: 'Never' },
] as const;

const BRUSHING_TIMING = [
  { value: 'morning', label: 'Morning' },
  { value: 'night', label: 'Night' },
  { value: 'after_meals', label: 'After meals' },
  { value: 'multiple', label: 'Multiple times' },
] as const;

const TOOTHBRUSH_TYPE = [
  { value: 'manual', label: 'Manual' },
  { value: 'electric', label: 'Electric' },
  { value: 'both', label: 'Both' },
] as const;

const TOOTHPASTE_PREFERENCES = [
  { value: 'whitening', label: 'Whitening' },
  { value: 'sensitivity', label: 'Sensitivity' },
  { value: 'fluoride', label: 'Fluoride' },
  { value: 'natural', label: 'Natural' },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const supabase = createClient();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [ageRange, setAgeRange] = useState<string>('');
  const [sensitivityConcerns, setSensitivityConcerns] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  // Habit questionnaire state
  const [brushingFrequency, setBrushingFrequency] = useState<string>('');
  const [flossingFrequency, setFlossingFrequency] = useState<string>('');
  const [mouthwashUsage, setMouthwashUsage] = useState(false);
  const [mouthwashFrequency, setMouthwashFrequency] = useState<string>('');
  const [tongueCleaning, setTongueCleaning] = useState(false);
  const [brushingTiming, setBrushingTiming] = useState<string[]>([]);
  const [toothbrushType, setToothbrushType] = useState<string>('');
  const [toothpastePreferences, setToothpastePreferences] = useState<string[]>([]);
  const [coffeeTeaFrequency, setCoffeeTeaFrequency] = useState<string>('');
  const [smokingVapingStatus, setSmokingVapingStatus] = useState<string>('');
  const [snackingHabits, setSnackingHabits] = useState<string>('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleSelection = (array: string[], setArray: (arr: string[]) => void, value: string) => {
    if (array.includes(value)) {
      setArray(array.filter((item) => item !== value));
    } else {
      setArray([...array, value]);
    }
  };

  const handleNext = () => {
    if (step === 0 && !name.trim()) {
      setError('Please enter your name');
      return;
    }
    if (step === 1 && !ageRange) {
      setError('Please select your age range');
      return;
    }
    if (step === 4) {
      if (!brushingFrequency) {
        setError('Please select your brushing frequency');
        return;
      }
      if (!flossingFrequency) {
        setError('Please select your flossing frequency');
        return;
      }
    }
    if (step === 5 && !toothbrushType) {
      setError('Please select your toothbrush type');
      return;
    }
    if (step === 7 && (!termsAccepted || !privacyAccepted)) {
      setError('Please accept both Terms of Service and Privacy Policy');
      return;
    }
    setError(null);
    setStep(step + 1);
  };

  const handleSubmit = async () => {
    if (!user) {
      router.push('/login');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          name,
          age_range: ageRange,
          sensitivity_concerns: sensitivityConcerns,
          goals,
          brushing_frequency: brushingFrequency,
          flossing_frequency: flossingFrequency,
          mouthwash_usage: mouthwashUsage,
          mouthwash_frequency: mouthwashUsage ? mouthwashFrequency : null,
          tongue_cleaning: tongueCleaning,
          brushing_timing: brushingTiming,
          toothbrush_type: toothbrushType,
          toothpaste_preferences: toothpastePreferences,
          coffee_tea_frequency: coffeeTeaFrequency,
          smoking_vaping_status: smokingVapingStatus,
          snacking_habits: snackingHabits,
          onboarding_completed: true,
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      // Redirect to /app (Expo web app on same domain)
      router.push('/app');
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">What's your name?</h3>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        );
      case 1:
        return (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">What's your age range?</h3>
            <div className="space-y-2">
              {AGE_RANGES.map((range) => (
                <label
                  key={range.value}
                  className="flex items-center p-3 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
                >
                  <input
                    type="radio"
                    name="ageRange"
                    value={range.value}
                    checked={ageRange === range.value}
                    onChange={(e) => setAgeRange(e.target.value)}
                    className="mr-3"
                  />
                  <span>{range.label}</span>
                </label>
              ))}
            </div>
          </div>
        );
      case 2:
        return (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">Do you have any sensitivity concerns?</h3>
            <p className="text-sm text-gray-600">Select all that apply</p>
            <div className="space-y-2">
              {SENSITIVITY_CONCERNS.map((concern) => (
                <label
                  key={concern.value}
                  className="flex items-center p-3 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={sensitivityConcerns.includes(concern.value)}
                    onChange={() =>
                      toggleSelection(sensitivityConcerns, setSensitivityConcerns, concern.value)
                    }
                    className="mr-3"
                  />
                  <span>{concern.label}</span>
                </label>
              ))}
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">What are your goals?</h3>
            <p className="text-sm text-gray-600">Select all that apply</p>
            <div className="space-y-2">
              {GOALS.map((goal) => (
                <label
                  key={goal.value}
                  className="flex items-center p-3 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={goals.includes(goal.value)}
                    onChange={() => toggleSelection(goals, setGoals, goal.value)}
                    className="mr-3"
                  />
                  <span>{goal.label}</span>
                </label>
              ))}
            </div>
          </div>
        );
      case 4:
        return (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">Current Habits</h3>
            <p className="text-sm text-gray-600">Tell us about your current oral hygiene habits</p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  How often do you brush?
                </label>
                <div className="space-y-2">
                  {BRUSHING_FREQUENCY.map((freq) => (
                    <label
                      key={freq.value}
                      className="flex items-center p-3 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
                    >
                      <input
                        type="radio"
                        name="brushingFrequency"
                        value={freq.value}
                        checked={brushingFrequency === freq.value}
                        onChange={(e) => setBrushingFrequency(e.target.value)}
                        className="mr-3"
                      />
                      <span>{freq.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Do you floss?
                </label>
                <div className="space-y-2">
                  {FLOSSING_FREQUENCY.map((freq) => (
                    <label
                      key={freq.value}
                      className="flex items-center p-3 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
                    >
                      <input
                        type="radio"
                        name="flossingFrequency"
                        value={freq.value}
                        checked={flossingFrequency === freq.value}
                        onChange={(e) => setFlossingFrequency(e.target.value)}
                        className="mr-3"
                      />
                      <span>{freq.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="flex items-center p-3 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50">
                  <input
                    type="checkbox"
                    checked={mouthwashUsage}
                    onChange={(e) => setMouthwashUsage(e.target.checked)}
                    className="mr-3"
                  />
                  <span>Do you use mouthwash?</span>
                </label>
                {mouthwashUsage && (
                  <input
                    type="text"
                    value={mouthwashFrequency}
                    onChange={(e) => setMouthwashFrequency(e.target.value)}
                    placeholder="How often? (e.g., daily, weekly)"
                    className="mt-2 w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  />
                )}
              </div>

              <div>
                <label className="flex items-center p-3 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50">
                  <input
                    type="checkbox"
                    checked={tongueCleaning}
                    onChange={(e) => setTongueCleaning(e.target.checked)}
                    className="mr-3"
                  />
                  <span>Do you clean your tongue?</span>
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  When do you typically brush?
                </label>
                <p className="text-xs text-gray-500 mb-2">Select all that apply</p>
                <div className="space-y-2">
                  {BRUSHING_TIMING.map((timing) => (
                    <label
                      key={timing.value}
                      className="flex items-center p-3 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
                    >
                      <input
                        type="checkbox"
                        checked={brushingTiming.includes(timing.value)}
                        onChange={() =>
                          toggleSelection(brushingTiming, setBrushingTiming, timing.value)
                        }
                        className="mr-3"
                      />
                      <span>{timing.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      case 5:
        return (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">Equipment Preferences</h3>
            <p className="text-sm text-gray-600">Tell us about your oral care equipment</p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Toothbrush type
                </label>
                <div className="space-y-2">
                  {TOOTHBRUSH_TYPE.map((type) => (
                    <label
                      key={type.value}
                      className="flex items-center p-3 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
                    >
                      <input
                        type="radio"
                        name="toothbrushType"
                        value={type.value}
                        checked={toothbrushType === type.value}
                        onChange={(e) => setToothbrushType(e.target.value)}
                        className="mr-3"
                      />
                      <span>{type.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Toothpaste preferences
                </label>
                <p className="text-xs text-gray-500 mb-2">Select all that apply</p>
                <div className="space-y-2">
                  {TOOTHPASTE_PREFERENCES.map((pref) => (
                    <label
                      key={pref.value}
                      className="flex items-center p-3 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
                    >
                      <input
                        type="checkbox"
                        checked={toothpastePreferences.includes(pref.value)}
                        onChange={() =>
                          toggleSelection(toothpastePreferences, setToothpastePreferences, pref.value)
                        }
                        className="mr-3"
                      />
                      <span>{pref.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      case 6:
        return (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">Lifestyle Factors</h3>
            <p className="text-sm text-gray-600">These help us personalize your recommendations</p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Coffee/tea consumption frequency
                </label>
                <input
                  type="text"
                  value={coffeeTeaFrequency}
                  onChange={(e) => setCoffeeTeaFrequency(e.target.value)}
                  placeholder="e.g., Daily, Weekly, Rarely"
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Smoking/vaping status
                </label>
                <input
                  type="text"
                  value={smokingVapingStatus}
                  onChange={(e) => setSmokingVapingStatus(e.target.value)}
                  placeholder="e.g., Never, Occasional, Regular"
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Snacking habits
                </label>
                <input
                  type="text"
                  value={snackingHabits}
                  onChange={(e) => setSnackingHabits(e.target.value)}
                  placeholder="e.g., Frequent, Moderate, Rare"
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
          </div>
        );
      case 7:
        return (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">Terms & Privacy</h3>
            <div className="space-y-3">
              <label className="flex items-start">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-1 mr-3"
                />
                <span className="text-sm">
                  I accept the{' '}
                  <a href="/terms" className="text-blue-600 hover:underline" target="_blank">
                    Terms of Service
                  </a>
                </span>
              </label>
              <label className="flex items-start">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(e) => setPrivacyAccepted(e.target.checked)}
                  className="mt-1 mr-3"
                />
                <span className="text-sm">
                  I accept the{' '}
                  <a href="/privacy" className="text-blue-600 hover:underline" target="_blank">
                    Privacy Policy
                  </a>
                </span>
              </label>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <MedicalDisclaimer className="mb-6" />

        <div className="bg-white shadow rounded-lg p-8">
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-2xl font-bold">Welcome to SmileScore!</h2>
              <span className="text-sm text-gray-500">
                Step {step + 1} of 8
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-gradient-to-r from-blue-600 to-purple-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${((step + 1) / 8) * 100}%` }}
              />
            </div>
          </div>

          {error && (
            <div className="mb-4 bg-red-50 border border-red-400 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          )}

          {renderStep()}

          <div className="mt-8 flex justify-between">
            <button
              onClick={() => setStep(Math.max(0, step - 1))}
              disabled={step === 0}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            {step < 7 ? (
              <button
                onClick={handleNext}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Next
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Completing...' : 'Complete Setup'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

