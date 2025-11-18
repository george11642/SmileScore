'use client';

import { useState, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

type ShareCardProps = {
  analysisId: string;
  score: number;
  previousScore?: number;
  daysDiff?: number;
  referralUrl: string;
};

export function ShareCard({ analysisId, score, previousScore, daysDiff, referralUrl }: ShareCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [generating, setGenerating] = useState(false);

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

    // Background gradient
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#667eea');
    gradient.addColorStop(1, '#764ba2');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Title
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('SmileScore', canvas.width / 2, 100);

    // Score
    ctx.font = 'bold 120px Arial';
    ctx.fillText(`${score}`, canvas.width / 2, 280);

    // Improvement text
    if (previousScore && daysDiff) {
      const improvement = score - previousScore;
      const improvementText =
        improvement > 0
          ? `Score improved by +${improvement} in ${daysDiff} days`
          : `Score changed by ${improvement} in ${daysDiff} days`;
      ctx.font = '32px Arial';
      ctx.fillText(improvementText, canvas.width / 2, 360);
    }

    // Call to action
    ctx.font = '24px Arial';
    ctx.fillText('Try SmileScore today!', canvas.width / 2, 480);
    ctx.font = '18px Arial';
    ctx.fillText(referralUrl, canvas.width / 2, 520);

    // Disclaimer
    ctx.font = '14px Arial';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fillText('Not a replacement for professional dental care', canvas.width / 2, 600);

    // Convert to blob and download/share
    canvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `smilescore-${score}-${Date.now()}.png`;
        a.click();
        URL.revokeObjectURL(url);
      }
      setGenerating(false);
    });
  };

  const shareCard = async () => {
    if (!canvasRef.current) return;

    setGenerating(true);
    const canvas = canvasRef.current;

    // Generate image first
    await generateShareCard();

    // Convert to blob for sharing
    canvas.toBlob(async (blob) => {
      if (blob && navigator.share) {
        const file = new File([blob], `smilescore-${score}.png`, { type: 'image/png' });
        try {
          await navigator.share({
            title: `My SmileScore: ${score}`,
            text: `Check out my oral hygiene score!`,
            files: [file],
          });
        } catch (error) {
          console.error('Share failed:', error);
        }
      }
      setGenerating(false);
    });
  };

  return (
    <div className="space-y-4">
      <canvas ref={canvasRef} className="hidden" />
      <div className="flex gap-4">
        <button
          onClick={generateShareCard}
          disabled={generating}
          className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
        >
          {generating ? 'Generating...' : 'Download Share Card'}
        </button>
        {navigator.share && (
          <button
            onClick={shareCard}
            disabled={generating}
            className="px-6 py-3 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
          >
            Share
          </button>
        )}
      </div>
    </div>
  );
}

