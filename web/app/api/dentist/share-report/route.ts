import { createClient } from '@/lib/supabase/server';
import { resend, FROM_EMAIL } from '@/lib/resend/client';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { recipientEmail, recipientName, reportSummary } = body;

    if (!recipientEmail) {
      return NextResponse.json({ error: 'Recipient email is required' }, { status: 400 });
    }

    // Get user profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('name, email')
      .eq('id', user.id)
      .single();

    const userName = profile?.name || 'SmileScore User';

    // Send email with report summary
    const emailHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
            .disclaimer { background: #fee2e2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0; border-radius: 4px; }
            .button { display: inline-block; background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>SmileScore Report Summary</h1>
            </div>
            <div class="content">
              <p>Hello ${recipientName || 'Dentist'},</p>
              
              <p>${userName} has shared their SmileScore oral hygiene report summary with you.</p>
              
              ${reportSummary ? `
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <h3>Report Summary</h3>
                  <pre style="white-space: pre-wrap; font-family: inherit;">${reportSummary}</pre>
                </div>
              ` : ''}
              
              <div class="disclaimer">
                <strong>Important Medical Disclaimer:</strong><br>
                This report is for informational and educational purposes only. It is not a substitute for professional dental care or medical advice. Always consult with a licensed dentist for diagnosis, treatment, or any concerns about oral health.
              </div>
              
              <p>This summary was generated from the SmileScore app, which uses AI to analyze oral hygiene photos and provide guidance. For a complete report, please request the full PDF from the patient.</p>
              
              <p>Best regards,<br>SmileScore Team</p>
            </div>
          </div>
        </body>
      </html>
    `;

    if (!resend) {
      return NextResponse.json({ error: 'Email service not configured' }, { status: 500 });
    }

    await resend.emails.send({
      from: FROM_EMAIL,
      to: recipientEmail,
      subject: `SmileScore Report Summary from ${userName}`,
      html: emailHtml,
    });

    // Save report share record
    await supabase.from('dentist_reports').insert({
      user_id: user.id,
      report_type: 'summary',
      report_data: { recipientEmail, recipientName, summary: reportSummary },
      shared_with: recipientEmail,
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error sharing report:', error);
    return NextResponse.json({ error: error.message || 'Failed to share report' }, { status: 500 });
  }
}

