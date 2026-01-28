import { createClient } from './client';

/**
 * Invoke a Supabase Edge Function with type-safe response handling
 *
 * @param functionName - Name of the edge function to invoke
 * @param body - Request body to send to the function
 * @returns Typed response data from the function
 * @throws Error if the function returns an error or fails
 */
export async function invokeFunction<T>(
  functionName: string,
  body?: object
): Promise<T> {
  const supabase = createClient();
  const { data, error } = await supabase.functions.invoke(functionName, {
    body,
  });

  // Check for errors from the edge function
  if (error) {
    throw new Error(`Edge function '${functionName}' failed: ${error.message}`);
  }

  // Check if the response data itself contains an error
  if (data && typeof data === 'object' && 'error' in data) {
    throw new Error(
      `Edge function '${functionName}' returned error: ${
        (data as any).error
      }`
    );
  }

  return data as T;
}
