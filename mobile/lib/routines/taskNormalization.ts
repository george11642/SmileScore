/**
 * Task name normalization utilities to prevent duplicate tasks
 * with similar names (e.g., "Brush teeth" vs "Brushing" vs "Brush your teeth")
 */

/**
 * Normalizes a task name to a standard form for comparison
 */
export function normalizeTaskName(name: string): string {
  if (!name) return '';

  let normalized = name.toLowerCase().trim();

  // Remove common prefixes and suffixes
  normalized = normalized.replace(/^(to|the|a|an|your|my)\s+/i, '');
  normalized = normalized.replace(/\s+(teeth|tooth|mouth|oral)$/i, '');
  normalized = normalized.replace(/\s+/g, ' '); // Normalize whitespace

  // Extract core action from longer descriptions
  // Check for key action words first (this handles long descriptive task names)
  if (/\bbrush(ing)?\b/i.test(normalized) || /\btoothbrush\b/i.test(normalized)) {
    return 'brush teeth';
  }
  if (/\bfloss(ing)?\b/i.test(normalized) || /\binterdental\b/i.test(normalized)) {
    return 'floss';
  }
  if (/\bmouthwash\b/i.test(normalized) || /\brinse.*mouthwash\b/i.test(normalized) || /\brinse.*fluoride\b/i.test(normalized)) {
    return 'mouthwash';
  }
  if (/\btongue.*clean(ing)?\b/i.test(normalized) || /\bclean.*tongue\b/i.test(normalized) || /\bscrape.*tongue\b/i.test(normalized)) {
    return 'tongue cleaning';
  }
  if (/\bwhiten(ing)?\b/i.test(normalized)) {
    return 'whitening';
  }

  // Standardize common task keywords
  const standardizations: { [key: string]: string } = {
    // Brushing variations
    '^brush(ing)?(\\s+teeth)?(\\s+your)?(\\s+teeth)?$': 'brush teeth',
    '^tooth\\s+brush(ing)?$': 'brush teeth',
    '^brushing$': 'brush teeth',
    
    // Flossing variations
    '^floss(ing)?(\\s+teeth)?(\\s+your)?(\\s+teeth)?$': 'floss',
    '^use\\s+floss$': 'floss',
    '^dental\\s+floss$': 'floss',
    
    // Mouthwash variations
    '^mouthwash$': 'mouthwash',
    '^rinse\\s+with\\s+mouthwash$': 'mouthwash',
    '^use\\s+mouthwash$': 'mouthwash',
    '^mouth\\s+rinse$': 'mouthwash',
    
    // Tongue cleaning variations
    '^tongue\\s+clean(ing)?$': 'tongue cleaning',
    '^tongue\\s+scraper$': 'tongue cleaning',
    '^clean\\s+tongue$': 'tongue cleaning',
    '^scrape\\s+tongue$': 'tongue cleaning',
    
    // Whitening variations
    '^whiten(ing)?(\\s+teeth)?$': 'whitening',
    '^whitening\\s+strip(s)?$': 'whitening',
    '^use\\s+whitening\\s+strip(s)?$': 'whitening',
    
    // Deep cleaning variations
    '^deep\\s+clean(ing)?$': 'deep cleaning',
    '^deep\\s+clean(ing)?\\s+teeth$': 'deep cleaning',
  };

  // Apply standardizations
  for (const [pattern, replacement] of Object.entries(standardizations)) {
    const regex = new RegExp(pattern, 'i');
    if (regex.test(normalized)) {
      normalized = replacement;
      break;
    }
  }

  return normalized.trim();
}

/**
 * Checks if two task names are similar (normalized forms match)
 */
export function areTasksSimilar(name1: string, name2: string): boolean {
  if (!name1 || !name2) return false;
  
  // Exact match (case-insensitive)
  if (name1.toLowerCase().trim() === name2.toLowerCase().trim()) {
    return true;
  }
  
  const normalized1 = normalizeTaskName(name1);
  const normalized2 = normalizeTaskName(name2);
  
  if (normalized1 === normalized2) {
    return true;
  }

  // Additional fuzzy matching for very similar names
  // Check if one is a substring of the other (for cases like "brush" vs "brush teeth")
  if (normalized1.length > 0 && normalized2.length > 0) {
    if (normalized1.includes(normalized2) || normalized2.includes(normalized1)) {
      // Only consider similar if the shorter name is at least 4 characters
      const shorter = normalized1.length < normalized2.length ? normalized1 : normalized2;
      if (shorter.length >= 4) {
        return true;
      }
    }
  }
  
  // Check for high word overlap (for tasks with similar meaning but different wording)
  const words1 = new Set(normalized1.split(/\s+/).filter(w => w.length > 3));
  const words2 = new Set(normalized2.split(/\s+/).filter(w => w.length > 3));
  
  if (words1.size > 0 && words2.size > 0) {
    const intersection = new Set([...words1].filter(w => words2.has(w)));
    const union = new Set([...words1, ...words2]);
    
    // If more than 70% of significant words overlap, consider them similar
    const similarity = intersection.size / union.size;
    if (similarity >= 0.7 && intersection.size >= 2) {
      return true;
    }
  }

  return false;
}

/**
 * Finds the canonical (most descriptive) name from a list of similar task names
 */
export function getCanonicalTaskName(names: string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];

  // Prefer names that are more descriptive (longer, more specific)
  // But avoid overly long names
  const sorted = [...names].sort((a, b) => {
    // Prefer names with "teeth" or specific terms
    const aHasSpecific = /teeth|tongue|mouthwash|floss/i.test(a);
    const bHasSpecific = /teeth|tongue|mouthwash|floss/i.test(b);
    
    if (aHasSpecific && !bHasSpecific) return -1;
    if (!aHasSpecific && bHasSpecific) return 1;
    
    // Prefer longer names (more descriptive) but not too long
    if (a.length > b.length && a.length <= 30) return -1;
    if (b.length > a.length && b.length <= 30) return 1;
    
    return 0;
  });

  return sorted[0];
}

