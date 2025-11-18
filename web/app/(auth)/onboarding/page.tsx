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

export default function OnboardingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const supabase = createClient();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [ageRange, setAgeRange] = useState<string>('');
  const [sensitivityConcerns, setSensitivityConcerns] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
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
    if (step === 4 && (!termsAccepted || !privacyAccepted)) {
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
          onboarding_completed: true,
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      router.push('/dashboard');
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
                Step {step + 1} of 5
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all"
                style={{ width: `${((step + 1) / 5) * 100}%` }}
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
            {step < 4 ? (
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

