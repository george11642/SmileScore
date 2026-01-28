/**
 * Supabase Realtime subscription utilities for live data updates
 *
 * IMPORTANT: Enable Realtime on the 'analyses' table in your Supabase dashboard:
 * 1. Go to Database > Replication
 * 2. Enable Realtime for the 'analyses' table
 * 3. Ensure RLS policies are in place for secure access
 */

import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';

export type AnalysisUpdate = {
  id: string;
  status?: string;
  score?: number;
  summary?: any;
  recommendations?: any;
  categories?: any;
  [key: string]: any;
};

export type UserAnalysisInsert = {
  id: string;
  user_id: string;
  created_at: string;
  [key: string]: any;
};

/**
 * Subscribe to real-time updates for a specific analysis
 * Use this to monitor analysis processing status changes
 *
 * @param supabase - Supabase client instance
 * @param analysisId - ID of the analysis to monitor
 * @param onUpdate - Callback when analysis is updated
 * @returns RealtimeChannel instance for cleanup
 */
export function subscribeToAnalysis(
  supabase: SupabaseClient,
  analysisId: string,
  onUpdate: (payload: AnalysisUpdate) => void
): RealtimeChannel {
  const channel = supabase
    .channel(`analysis:${analysisId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'analyses',
        filter: `id=eq.${analysisId}`,
      },
      (payload) => {
        onUpdate(payload.new as AnalysisUpdate);
      }
    )
    .subscribe();

  return channel;
}

/**
 * Subscribe to real-time updates for all analyses of a specific user
 * Use this to monitor new analyses being created or existing analyses being updated
 *
 * @param supabase - Supabase client instance
 * @param userId - User ID to monitor
 * @param onInsert - Callback when new analysis is inserted
 * @param onUpdate - Callback when analysis is updated
 * @returns RealtimeChannel instance for cleanup
 */
export function subscribeToUserAnalyses(
  supabase: SupabaseClient,
  userId: string,
  onInsert?: (payload: UserAnalysisInsert) => void,
  onUpdate?: (payload: AnalysisUpdate) => void
): RealtimeChannel {
  const channel = supabase.channel(`user-analyses:${userId}`);

  if (onInsert) {
    channel.on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'analyses',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        onInsert(payload.new as UserAnalysisInsert);
      }
    );
  }

  if (onUpdate) {
    channel.on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'analyses',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        onUpdate(payload.new as AnalysisUpdate);
      }
    );
  }

  channel.subscribe();

  return channel;
}

/**
 * Unsubscribe from a Realtime channel and clean up resources
 * Always call this in useEffect cleanup or component unmount
 *
 * @param channel - RealtimeChannel instance to unsubscribe
 */
export async function unsubscribe(channel: RealtimeChannel): Promise<void> {
  await channel.unsubscribe();
}
