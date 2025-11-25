/**
 * Default notification times for common routine tasks
 * These are used when a task doesn't have a scheduled_time set
 */

export function getDefaultTimesForTask(taskName: string): string[] {
  const normalizedName = taskName.toLowerCase().trim();

  // Brush teeth / Brushing - morning and night
  if (
    normalizedName.includes('brush') ||
    normalizedName.includes('brushing') ||
    normalizedName === 'brush teeth'
  ) {
    return ['08:00', '20:00']; // 8:00 AM and 8:00 PM
  }

  // Floss / Flossing - typically at night
  if (
    normalizedName.includes('floss') ||
    normalizedName.includes('flossing')
  ) {
    return ['21:00']; // 9:00 PM
  }

  // Mouthwash - morning and night
  if (
    normalizedName.includes('mouthwash') ||
    normalizedName.includes('rinse')
  ) {
    return ['08:30', '20:30']; // 8:30 AM and 8:30 PM
  }

  // Tongue cleaning - morning and night
  if (
    normalizedName.includes('tongue') ||
    normalizedName.includes('scraper') ||
    normalizedName.includes('clean tongue')
  ) {
    return ['08:15', '20:15']; // 8:15 AM and 8:15 PM
  }

  // Whitening strips - typically at night
  if (
    normalizedName.includes('whiten') ||
    normalizedName.includes('strip') ||
    normalizedName.includes('bleach')
  ) {
    return ['21:00']; // 9:00 PM
  }

  // Deep cleaning - typically weekly, default to Sunday evening
  if (
    normalizedName.includes('deep clean') ||
    normalizedName.includes('deep cleaning')
  ) {
    return ['19:00']; // 7:00 PM
  }

  // Default fallback: morning and evening
  return ['08:00', '20:00'];
}

/**
 * Check if a time string is in valid HH:MM format
 */
export function isValidTimeFormat(time: string): boolean {
  const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
  return timeRegex.test(time);
}

/**
 * Parse time string (HH:MM) to hours and minutes
 */
export function parseTime(time: string): { hours: number; minutes: number } | null {
  if (!isValidTimeFormat(time)) {
    return null;
  }

  const [hours, minutes] = time.split(':').map(Number);
  return { hours, minutes };
}

