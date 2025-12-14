'use client';

import { useState, useRef, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/auth/context';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Sparkles, Palette, Download, Share2 } from 'lucide-react';

type ShareCardProps = {
  analysisId: string;
  score: number;
  previousScore?: number;
  daysDiff?: number;
  referralUrl: string;
};

type CardCustomization = {
  gradient: 'blue-purple' | 'green-blue' | 'purple-pink' | 'orange-red';
  showImprovement: boolean;
  showDate: boolean;
  style: 'modern' | 'minimal' | 'bold';
};

export function ShareCard({ analysisId, score, previousScore, daysDiff, referralUrl }: ShareCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [generating, setGenerating] = useState(false);
  const { user } = useAuth();
  const supabase = createClient();
  const [subscriptionTier, setSubscriptionTier] = useState<string | null>(null);
  const [customization, setCustomization] = useState<CardCustomization>({
    gradient: 'blue-purple',
    showImprovement: true,
    showDate: true,
    style: 'modern',
  });

  useEffect(() => {
    if (user) {
      loadSubscriptionTier();
    }
  }, [user]);

  const loadSubscriptionTier = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('subscriptions')
      .select('tier, current_period_end')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();
    if (data) {
      // Check if subscription has expired
      if (data.current_period_end) {
        const expirationDate = new Date(data.current_period_end);
        const now = new Date();
        if (expirationDate <= now) {
          // Subscription has expired
          setSubscriptionTier(null);
          return;
        }
      }
      setSubscriptionTier(data.tier);
    }
  };

  const getGradientColors = (gradient: string) => {
    const gradients: Record<string, [string, string]> = {
      'blue-purple': ['var(--primary)', 'var(--secondary)'],
      'green-blue': ['var(--success)', 'var(--info)'],
      'purple-pink': ['var(--purple-500)', 'var(--pink-500)'],
      'orange-red': ['var(--orange-500)', 'var(--error)'],
    };
    return gradients[gradient] || gradients['blue-purple'];
  };

  const generateShareCard = async () => {
    if (!canvasRef.current) return;

    setGenerating(true);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      setGenerating(false);
      return;
    }

    // Set canvas size
    canvas.width = 1200;
    canvas.height = 630;

    const [color1, color2] = getGradientColors(customization.gradient);

    // Background gradient
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, color1);
    gradient.addColorStop(1, color2);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Style-specific adjustments
    const fontSize = customization.style === 'bold' ? 56 : customization.style === 'minimal' ? 40 : 48;
    const scoreFontSize = customization.style === 'bold' ? 140 : customization.style === 'minimal' ? 100 : 120;

    // Title
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${fontSize}px Arial`;
    ctx.textAlign = 'center';
    ctx.fillText('SmileScore', canvas.width / 2, customization.style === 'minimal' ? 80 : 100);

    // Score
    ctx.font = `bold ${scoreFontSize}px Arial`;
    ctx.fillText(`${score}`, canvas.width / 2, customization.style === 'minimal' ? 240 : 280);

    // Improvement text (if enabled)
    if (customization.showImprovement && previousScore && daysDiff) {
      const improvement = score - previousScore;
      const improvementText =
        improvement > 0
          ? `Score improved by +${improvement} in ${daysDiff} days`
          : `Score changed by ${improvement} in ${daysDiff} days`;
      ctx.font = customization.style === 'minimal' ? '28px Arial' : '32px Arial';
      ctx.fillText(improvementText, canvas.width / 2, customization.style === 'minimal' ? 320 : 360);
    }

    // Date (if enabled)
    if (customization.showDate) {
      const dateText = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      ctx.font = '20px Arial';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillText(dateText, canvas.width / 2, customization.showImprovement ? 420 : 360);
    }

    // Call to action
    ctx.font = customization.style === 'minimal' ? '20px Arial' : '24px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Try SmileScore today!', canvas.width / 2, customization.showDate ? 480 : 450);
    ctx.font = '18px Arial';
    ctx.fillText(referralUrl, canvas.width / 2, customization.showDate ? 520 : 490);

    // Disclaimer
    ctx.font = '14px Arial';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fillText('Not a replacement for professional dental care', canvas.width / 2, 600);

    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        resolve(blob);
      }, 'image/png');
    });
  };

  const uploadShareCard = async (blob: Blob) => {
    if (!user) return null;
    
    try {
      const filename = `share-cards/${user.id}/${Date.now()}.png`;
      const { error } = await supabase.storage
        .from('user-photos')
        .upload(filename, blob, {
          contentType: 'image/png',
          upsert: false
        });

      if (error) {
        console.error('Upload failed:', error);
        return null;
      }

      return filename;
    } catch (error) {
      console.error('Upload error:', error);
      return null;
    }
  };

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    setGenerating(true);

    try {
      const blob = await generateShareCard() as Blob | null;
      if (blob) {
        // Upload in background
        uploadShareCard(blob);

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `smilescore-${score}-${Date.now()}.png`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error('Download failed:', error);
    } finally {
      setGenerating(false);
    }
  };

  const handleShare = async () => {
    if (!canvasRef.current) return;
    setGenerating(true);

    try {
      const blob = await generateShareCard() as Blob | null;
      if (blob) {
        // Upload in background
        uploadShareCard(blob);

        if (navigator.share) {
          const file = new File([blob], `smilescore-${score}.png`, { type: 'image/png' });
          await navigator.share({
            title: `My SmileScore: ${score}`,
            text: `Check out my oral hygiene score! ${referralUrl}`,
            files: [file],
          });
        }
      }
    } catch (error) {
      console.error('Share failed:', error);
    } finally {
      setGenerating(false);
    }
  };

  const isPro = subscriptionTier === 'pro';

  return (
    <div className="space-y-4">
      <canvas ref={canvasRef} className="hidden" />
      
      {/* Pro Customization Options */}
      {isPro && (
        <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
          <div className="flex items-center mb-4">
            <Palette className="w-5 h-5 text-purple-600 mr-2" />
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              Customize Share Card
              <Badge variant="info" size="sm" className="ml-2 bg-purple-600 text-white">
                ⭐ Pro
              </Badge>
            </h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Gradient Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Color Gradient</label>
              <div className="grid grid-cols-2 gap-2">
                {(['blue-purple', 'green-blue', 'purple-pink', 'orange-red'] as const).map((grad) => {
                  const [c1, c2] = getGradientColors(grad);
                  return (
                    <button
                      key={grad}
                      onClick={() => setCustomization({ ...customization, gradient: grad })}
                      className={`p-3 rounded-lg border-2 transition-all ${
                        customization.gradient === grad ? 'border-purple-600 ring-2 ring-purple-200' : 'border-gray-200'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${c1}, ${c2})`,
                      }}
                    >
                      <span className="text-white text-xs font-medium capitalize">{grad.replace('-', ' ')}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Style Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Card Style</label>
              <select
                value={customization.style}
                onChange={(e) => setCustomization({ ...customization, style: e.target.value as any })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              >
                <option value="modern">Modern</option>
                <option value="minimal">Minimal</option>
                <option value="bold">Bold</option>
              </select>
            </div>

            {/* Toggle Options */}
            <div className="space-y-2">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={customization.showImprovement}
                  onChange={(e) => setCustomization({ ...customization, showImprovement: e.target.checked })}
                  className="mr-2 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                />
                <span className="text-sm text-gray-700">Show improvement</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={customization.showDate}
                  onChange={(e) => setCustomization({ ...customization, showDate: e.target.checked })}
                  className="mr-2 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                />
                <span className="text-sm text-gray-700">Show date</span>
              </label>
            </div>
          </div>
        </Card>
      )}

      {/* Action Buttons */}
      <div className="flex gap-4">
        <Button
          onClick={handleDownload}
          disabled={generating}
          size="lg"
          className="flex-1"
        >
          <Download className="w-5 h-5 mr-2" />
          {generating ? 'Generating...' : 'Download Share Card'}
        </Button>
        {typeof navigator !== 'undefined' && 'share' in navigator && typeof navigator.share === 'function' && (
          <Button
            onClick={handleShare}
            disabled={generating}
            variant="secondary"
            size="lg"
            className="flex-1"
          >
            <Share2 className="w-5 h-5 mr-2" />
            Share
          </Button>
        )}
      </div>
    </div>
  );
}

