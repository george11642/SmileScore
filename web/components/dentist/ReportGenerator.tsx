'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { generatePDFReport } from '@/lib/dentist/reportGenerator';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FileText, Download, Share2 } from 'lucide-react';

export function ReportGenerator() {
  const { user } = useAuth();
  const [generating, setGenerating] = useState(false);

  const handleGeneratePDF = async () => {
    if (!user) return;
    setGenerating(true);

    try {
      const pdfBlob = await generatePDFReport(user.id);
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smilescore-report-${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error: any) {
      alert(error.message || 'Failed to generate report');
    } finally {
      setGenerating(false);
    }
  };

  const handleShare = async () => {
    if (!user) return;

    const recipientEmail = prompt('Enter dentist email address:');
    if (!recipientEmail) return;

    const recipientName = prompt('Enter dentist name (optional):') || 'Dentist';
    
    // Generate a text summary
    const supabase = createClient();
    const { data: analyses } = await supabase
      .from('analyses')
      .select('score, created_at, summary')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5);

    let reportSummary = `SmileScore Report Summary\nGenerated: ${new Date().toLocaleDateString()}\n\n`;
    
    if (analyses && analyses.length > 0) {
      const latest = analyses[0];
      reportSummary += `Latest Score: ${latest.score}\n`;
      reportSummary += `Date: ${new Date(latest.created_at).toLocaleDateString()}\n\n`;
      
      if (latest.summary) {
        const summary = latest.summary as any;
        if (summary.what_looks_good) {
          reportSummary += 'What Looks Good:\n';
          summary.what_looks_good.forEach((item: string) => {
            reportSummary += `- ${item}\n`;
          });
          reportSummary += '\n';
        }
        if (summary.needs_attention) {
          reportSummary += 'Areas for Improvement:\n';
          summary.needs_attention.forEach((item: string) => {
            reportSummary += `- ${item}\n`;
          });
        }
      }
    }

    try {
      const response = await fetch('/api/dentist/share-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail,
          recipientName,
          reportSummary,
        }),
      });

      if (!response.ok) throw new Error('Failed to share report');

      alert('Report summary sent successfully!');
    } catch (error: any) {
      alert(error.message || 'Failed to share report');
    }
  };

  return (
    <Card>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2 flex items-center">
            <FileText className="w-6 h-6 mr-2 text-blue-600" />
            Generate Report
          </h2>
          <p className="text-gray-600">
            Create a comprehensive PDF report of your analysis history to share with your dentist
          </p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-2">Report Includes:</h3>
          <ul className="space-y-1 text-sm text-gray-700">
            <li>• Complete analysis history with scores</li>
            <li>• Score trends over time</li>
            <li>• Habit completion summary</li>
            <li>• Recommendations and insights</li>
            <li>• Photo timeline (if available)</li>
          </ul>
        </div>

        <div className="flex gap-4">
          <Button
            onClick={handleGeneratePDF}
            disabled={generating}
            className="bg-gradient-to-r from-blue-600 to-purple-600"
          >
            <Download className="w-4 h-4 mr-2" />
            {generating ? 'Generating...' : 'Download PDF Report'}
          </Button>
          <Button variant="outline" onClick={handleShare}>
            <Share2 className="w-4 h-4 mr-2" />
            Share Summary
          </Button>
        </div>
      </div>
    </Card>
  );
}

