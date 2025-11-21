'use client';

import { useState, useRef, useEffect } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { MedicalDisclaimer } from '@/components/auth/MedicalDisclaimer';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type LimitInfo = {
  allowed: boolean;
  remaining: number;
  limit: number;
  tier: string | null;
};

export default function AnalysisPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitInfo, setLimitInfo] = useState<LimitInfo | null>(null);

  useEffect(() => {
    if (user) {
      loadLimitInfo();
    }
  }, [user]);

  const loadLimitInfo = async () => {
    try {
      const response = await fetch('/api/analyses/limit');
      if (response.ok) {
        const data = await response.json();
        setLimitInfo(data);
      }
    } catch (error) {
      console.error('Failed to load limit info:', error);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please select an image file');
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError('Image size must be less than 10MB');
        return;
      }
      setSelectedFile(file);
      setError(null);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !user) return;

    setUploading(true);
    setError(null);

    try {
      // Upload to Supabase Storage
      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      const filePath = `user-photos/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('user-photos')
        .upload(filePath, selectedFile, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      // Get public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from('user-photos').getPublicUrl(filePath);

      // Call analysis API
      const response = await fetch('/api/analyses/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          photo_url: publicUrl,
          photo_storage_path: filePath,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Analysis failed');
      }

      const analysisData = await response.json();
      // Reload limit info after successful analysis
      loadLimitInfo();
      router.push(`/dashboard/analyses/${analysisData.id}`);
    } catch (err: any) {
      setError(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <ProtectedRoute>
      <SubscriptionGate>
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto">
          <MedicalDisclaimer className="mb-6" />

          <div className="bg-white shadow rounded-lg p-8">
            <div className="flex justify-between items-center mb-6">
              <h1 className="text-2xl font-bold">Take a Photo for Analysis</h1>
              {limitInfo && (
                <div className="text-right">
                  {limitInfo.tier === 'pro' ? (
                    <div className="text-sm text-gray-600">
                      <span className="font-semibold text-purple-600">Pro Plan</span>
                      <div className="text-xs">Unlimited analyses</div>
                    </div>
                  ) : (
                    <div className="text-sm">
                      <div className="font-semibold text-blue-600">
                        {limitInfo.remaining} of {limitInfo.limit} remaining
                      </div>
                      <div className="text-xs text-gray-600">this month</div>
                      {limitInfo.remaining <= 2 && limitInfo.remaining > 0 && (
                        <Link
                          href="/pricing"
                          className="text-xs text-blue-600 hover:underline mt-1 block"
                        >
                          Upgrade to Pro for unlimited →
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {limitInfo && !limitInfo.allowed && (
              <div className="mb-4 bg-yellow-50 border border-yellow-400 text-yellow-800 px-4 py-3 rounded">
                <div className="font-semibold mb-1">Monthly Limit Reached</div>
                <div className="text-sm">
                  You've used all {limitInfo.limit} analyses for this month.{' '}
                  {limitInfo.tier === 'essential' && (
                    <>
                      <Link href="/pricing" className="underline font-semibold">
                        Upgrade to Pro
                      </Link>{' '}
                      for unlimited analyses.
                    </>
                  )}
                </div>
              </div>
            )}

            {error && (
              <div className="mb-4 bg-red-50 border border-red-400 text-red-700 px-4 py-3 rounded">
                {error}
              </div>
            )}

            {!preview ? (
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Select Photo
                </button>
                <p className="mt-4 text-sm text-gray-600">
                  Please select a clear photo of your teeth or smile
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative">
                  <img
                    src={preview}
                    alt="Preview"
                    className="w-full rounded-lg border border-gray-300"
                  />
                </div>
                <div className="flex gap-4">
                  <button
                    onClick={() => {
                      setSelectedFile(null);
                      setPreview(null);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  >
                    Retake
                  </button>
                  <button
                    onClick={handleUpload}
                    disabled={uploading || (limitInfo && !limitInfo.allowed)}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {uploading ? 'Uploading...' : limitInfo && !limitInfo.allowed ? 'Limit Reached' : 'Upload & Analyze'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}

