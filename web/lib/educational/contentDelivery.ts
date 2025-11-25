import { createClient } from '@/lib/supabase/client';

export type ContextualTip = {
  contentId: string;
  title: string;
  snippet: string;
  reason: string;
};

export async function getContextualTips(
  userId: string,
  context: 'low_score' | 'plateau' | 'new_routine' | 'declining'
): Promise<ContextualTip[]> {
  const supabase = createClient();
  const tips: ContextualTip[] = [];

  let category: string | null = null;
  let tags: string[] = [];

  switch (context) {
    case 'low_score':
      category = 'brushing_technique';
      tags = ['improvement', 'basics'];
      break;
    case 'plateau':
      category = 'understanding_score';
      tags = ['motivation', 'consistency'];
      break;
    case 'new_routine':
      category = 'basics';
      tags = ['getting_started'];
      break;
    case 'declining':
      category = 'when_to_see_dentist';
      tags = ['concern', 'professional'];
      break;
  }

  const query = supabase
    .from('educational_content')
    .select('id, title, content, category')
    .limit(3);

  if (category) {
    query.eq('category', category);
  }

  if (tags.length > 0) {
    query.contains('tags', tags);
  }

  const { data } = await query;

  if (data) {
    data.forEach((item) => {
      const snippet = item.content.substring(0, 150) + '...';
      tips.push({
        contentId: item.id,
        title: item.title,
        snippet,
        reason: `Relevant to your current ${context.replace('_', ' ')}`,
      });
    });
  }

  return tips;
}

export async function getTipsForScore(userId: string, score: number): Promise<ContextualTip[]> {
  if (score < 50) {
    return getContextualTips(userId, 'low_score');
  } else if (score >= 50 && score < 70) {
    return getContextualTips(userId, 'plateau');
  }
  return [];
}

