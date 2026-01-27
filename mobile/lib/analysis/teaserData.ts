/**
 * Teaser Data Utilities
 *
 * Utilities for extracting partial analysis data to show in teaser/paywall flow.
 * Shows enough value to create desire for full results without giving away all details.
 */

export interface TeaserData {
  overallScore: number;
  topInsight: string;           // Best/most positive insight
  improvementHint: string;      // One area that could improve (vague)
  categoryCount: number;        // "8 categories analyzed"
  tipCount: number;             // "15+ personalized tips"
  hiddenCategories: string[];   // Names of hidden categories
}

export interface FullAnalysisData {
  score: number;
  recommendations: string[];
  categories?: {
    name: string;
    score: number;
    insights: string[];
  }[];
  // ... other fields from actual analysis structure
}

/**
 * Extract teaser data from full analysis result
 */
export function extractTeaserData(analysis: any): TeaserData {
  const score = analysis?.score || 0;
  const recommendations = analysis?.recommendations || [];
  const categories = analysis?.categories || [];

  // Pick the most positive recommendation/insight for topInsight
  const topInsight = recommendations.length > 0
    ? recommendations[0]
    : "Your smile has great potential!";

  // Find lowest scoring category for improvement hint (but keep it vague)
  let improvementHint = "There's room for improvement in your oral care routine";
  if (categories.length > 0) {
    const sorted = [...categories].sort((a, b) => a.score - b.score);
    const lowestCategory = sorted[0];
    if (lowestCategory) {
      improvementHint = `Focus on improving your ${lowestCategory.name.toLowerCase()}`;
    }
  }

  // Count categories and tips
  const categoryCount = categories.length || 8;
  const tipCount = recommendations.length || 15;

  // Get category names for "what's hidden" display
  const hiddenCategories = categories.map((cat: any) => cat.name);

  return {
    overallScore: score,
    topInsight,
    improvementHint,
    categoryCount,
    tipCount,
    hiddenCategories,
  };
}

/**
 * Generate marketing copy based on score range
 */
export function generateTeaserCopy(teaser: TeaserData): { headline: string; subheadline: string } {
  const score = teaser.overallScore;

  if (score >= 80) {
    return {
      headline: "Great smile!",
      subheadline: "See how to make it even better with personalized tips",
    };
  } else if (score >= 60) {
    return {
      headline: "Good foundation!",
      subheadline: "Discover your improvement areas and get expert guidance",
    };
  } else {
    return {
      headline: "Your smile journey starts here",
      subheadline: "Unlock personalized insights to transform your oral health",
    };
  }
}

/**
 * Get the 2 insights to show in teaser
 * First is positive, second is vague improvement hint
 */
export function getTeaserInsights(teaser: TeaserData): string[] {
  return [
    teaser.topInsight,
    teaser.improvementHint,
  ];
}
