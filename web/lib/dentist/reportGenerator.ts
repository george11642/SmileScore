import jsPDF from 'jspdf';
import { createClient } from '@/lib/supabase/client';

type Analysis = {
  id: string;
  score: number;
  created_at: string;
  summary: {
    what_looks_good?: string[];
    needs_attention?: string[];
    concerns?: string[];
  };
  recommendations?: {
    daily_routines?: string[];
    weekly_routines?: string[];
  };
};

type HabitLog = {
  date: string;
  task_name: string;
  routine_template_id: string;
};

type UserProfile = {
  name: string | null;
  age_range: string | null;
  goals: string[] | null;
  sensitivity_concerns: string[] | null;
};

export async function generatePDFReport(userId: string): Promise<Blob> {
  const supabase = createClient();

  // Fetch user profile
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('name, age_range, goals, sensitivity_concerns')
    .eq('id', userId)
    .single();

  if (profileError) {
    console.error('Error fetching profile:', profileError);
  }

  // Fetch all analyses
  const { data: analyses, error: analysesError } = await supabase
    .from('analyses')
    .select('id, score, created_at, summary, recommendations')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (analysesError) {
    console.error('Error fetching analyses:', analysesError);
  }

  // Fetch habit logs
  const { data: habitLogs, error: habitsError } = await supabase
    .from('habit_logs')
    .select('date, task_name, routine_template_id')
    .eq('user_id', userId)
    .order('date', { ascending: true });

  if (habitsError) {
    console.error('Error fetching habit logs:', habitsError);
  }

  // Fetch active routines
  const { data: routines, error: routinesError } = await supabase
    .from('user_routines')
    .select('routine_template_id, routine_template:routine_templates(name)')
    .eq('user_id', userId)
    .eq('is_active', true);

  if (routinesError) {
    console.error('Error fetching routines:', routinesError);
  }

  // Initialize PDF
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  let yPosition = margin;

  // Helper function to add a new page if needed
  const checkPageBreak = (requiredSpace: number = 20) => {
    if (yPosition + requiredSpace > pageHeight - margin) {
      doc.addPage();
      yPosition = margin;
      return true;
    }
    return false;
  };

  // Helper function to add text with word wrap
  const addText = (text: string, fontSize: number = 10, isBold: boolean = false, color: number[] = [0, 0, 0]) => {
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    if (isBold) {
      doc.setFont('helvetica', 'bold');
    } else {
      doc.setFont('helvetica', 'normal');
    }

    const lines = doc.splitTextToSize(text, pageWidth - 2 * margin);
    lines.forEach((line: string) => {
      checkPageBreak(6);
      doc.text(line, margin, yPosition);
      yPosition += 6;
    });
  };

  // Cover Page
  doc.setFillColor(102, 126, 234); // Blue gradient color
  doc.rect(0, 0, pageWidth, 60, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(32);
  doc.setFont('helvetica', 'bold');
  doc.text('SmileScore', pageWidth / 2, 30, { align: 'center' });
  
  doc.setFontSize(18);
  doc.setFont('helvetica', 'normal');
  doc.text('Oral Hygiene Report', pageWidth / 2, 45, { align: 'center' });

  yPosition = 80;
  doc.setTextColor(0, 0, 0);

  addText(`Generated: ${new Date().toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  })}`, 12, true);

  yPosition += 10;

  if (profile) {
    addText(`Patient: ${profile.name || 'User'}`, 14, true);
    if (profile.age_range) {
      addText(`Age Range: ${profile.age_range.replace('_', '-').replace('plus', '+')}`, 10);
    }
    yPosition += 5;
  }

  // Medical Disclaimer
  checkPageBreak(30);
  doc.setDrawColor(255, 0, 0);
  doc.setLineWidth(0.5);
  doc.rect(margin, yPosition, pageWidth - 2 * margin, 25);
  yPosition += 5;
  addText('IMPORTANT MEDICAL DISCLAIMER', 10, true, [255, 0, 0]);
  addText('This report is for informational and educational purposes only. It is not a substitute for professional dental care or medical advice. Always consult with a licensed dentist for diagnosis, treatment, or any concerns about your oral health.', 9);
  yPosition += 5;

  // Analysis History Section
  checkPageBreak(30);
  yPosition += 10;
  addText('Analysis History', 16, true, [102, 126, 234]);
  yPosition += 5;

  if (analyses && analyses.length > 0) {
    // Table header
    checkPageBreak(15);
    doc.setFillColor(240, 240, 240);
    doc.rect(margin, yPosition, pageWidth - 2 * margin, 10, 'F');
    yPosition += 7;
    
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Date', margin + 5, yPosition);
    doc.text('Score', margin + 70, yPosition);
    doc.text('Status', margin + 100, yPosition);
    yPosition += 8;

    // Table rows
    analyses.forEach((analysis: Analysis) => {
      checkPageBreak(12);
      const date = new Date(analysis.created_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      
      const score = analysis.score;
      let status = '';
      let statusColor: number[] = [0, 0, 0];
      
      if (score >= 70) {
        status = 'Excellent';
        statusColor = [34, 197, 94]; // Green
      } else if (score >= 50) {
        status = 'Good';
        statusColor = [234, 179, 8]; // Yellow
      } else {
        status = 'Needs Improvement';
        statusColor = [239, 68, 68]; // Red
      }

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0, 0, 0);
      doc.text(date.substring(0, 20), margin + 5, yPosition);
      
      doc.setFont('helvetica', 'bold');
      doc.text(score.toString(), margin + 70, yPosition);
      
      doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
      doc.text(status.substring(0, 30), margin + 100, yPosition);
      doc.setTextColor(0, 0, 0);
      
      yPosition += 8;
    });

    // Score Statistics
    yPosition += 5;
    checkPageBreak(25);
    const scores = analyses.map((a: Analysis) => a.score);
    const avgScore = Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
    const minScore = Math.min(...scores);
    const maxScore = Math.max(...scores);
    const firstScore = scores[0];
    const lastScore = scores[scores.length - 1];
    const scoreChange = lastScore - firstScore;

    addText('Score Statistics', 12, true);
    addText(`Average Score: ${avgScore}`, 10);
    addText(`Range: ${minScore} - ${maxScore}`, 10);
    if (analyses.length > 1) {
      addText(`Overall Change: ${scoreChange > 0 ? '+' : ''}${scoreChange} points`, 10);
    }
  } else {
    addText('No analyses available yet.', 10);
  }

  // Habit Completion Summary
  yPosition += 10;
  checkPageBreak(30);
  addText('Habit Completion Summary', 16, true, [102, 126, 234]);
  yPosition += 5;

  if (habitLogs && habitLogs.length > 0) {
    // Group habits by task name
    const taskCounts: Record<string, number> = {};
    habitLogs.forEach((log: HabitLog) => {
      taskCounts[log.task_name] = (taskCounts[log.task_name] || 0) + 1;
    });

    const sortedTasks = Object.entries(taskCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10); // Top 10 most completed tasks

    sortedTasks.forEach(([taskName, count]) => {
      checkPageBreak(8);
      addText(`• ${taskName}: ${count} times`, 10);
    });

    // Calculate completion rate
    const uniqueDates = new Set(habitLogs.map((log: HabitLog) => log.date));
    const totalDays = uniqueDates.size;
    const totalHabits = habitLogs.length;
    const avgHabitsPerDay = totalDays > 0 ? (totalHabits / totalDays).toFixed(1) : '0';

    yPosition += 5;
    checkPageBreak(15);
    addText(`Total Days Tracked: ${totalDays}`, 10);
    addText(`Total Habits Completed: ${totalHabits}`, 10);
    addText(`Average Habits per Day: ${avgHabitsPerDay}`, 10);
  } else {
    addText('No habit data available yet.', 10);
  }

  // Active Routines
  if (routines && routines.length > 0) {
    yPosition += 10;
    checkPageBreak(20);
    addText('Active Routines', 12, true);
    routines.forEach((routine: any) => {
      checkPageBreak(8);
      const routineName = routine.routine_template?.name || 'Unknown Routine';
      addText(`• ${routineName}`, 10);
    });
  }

  // Recent Recommendations
  if (analyses && analyses.length > 0) {
    yPosition += 10;
    checkPageBreak(30);
    addText('Recent Recommendations', 16, true, [102, 126, 234]);
    yPosition += 5;

    const latestAnalysis = analyses[analyses.length - 1] as Analysis;
    const recommendations = latestAnalysis.recommendations;

    if (recommendations) {
      if (recommendations.daily_routines && recommendations.daily_routines.length > 0) {
        addText('Daily Routines:', 10, true);
        recommendations.daily_routines.forEach((rec: string) => {
          checkPageBreak(8);
          addText(`  • ${rec}`, 9);
        });
        yPosition += 3;
      }

      if (recommendations.weekly_routines && recommendations.weekly_routines.length > 0) {
        addText('Weekly Routines:', 10, true);
        recommendations.weekly_routines.forEach((rec: string) => {
          checkPageBreak(8);
          addText(`  • ${rec}`, 9);
        });
      }
    }

    // Summary insights
    if (latestAnalysis.summary) {
      yPosition += 10;
      checkPageBreak(30);
      addText('Summary Insights', 12, true);

      if (latestAnalysis.summary.what_looks_good && latestAnalysis.summary.what_looks_good.length > 0) {
        addText('What Looks Good:', 10, true, [34, 197, 94]);
        latestAnalysis.summary.what_looks_good.forEach((item: string) => {
          checkPageBreak(8);
          addText(`  • ${item}`, 9);
        });
        yPosition += 3;
      }

      if (latestAnalysis.summary.needs_attention && latestAnalysis.summary.needs_attention.length > 0) {
        addText('Areas for Improvement:', 10, true, [234, 179, 8]);
        latestAnalysis.summary.needs_attention.forEach((item: string) => {
          checkPageBreak(8);
          addText(`  • ${item}`, 9);
        });
      }
    }
  }

  // Footer on last page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(128, 128, 128);
    doc.text(
      `Page ${i} of ${totalPages} | SmileScore Report - Generated ${new Date().toLocaleDateString()}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' }
    );
  }

  // Generate blob
  const pdfBlob = doc.output('blob');
  return pdfBlob;
}
