// Error handling utilities for Edge Functions
// Provides standardized error responses with CORS headers

import { corsHeaders } from './cors.ts';

/**
 * Creates a standardized error response with CORS headers
 * @param message - Error message to return
 * @param status - HTTP status code
 * @returns Response object with error JSON and CORS headers
 */
export function createErrorResponse(message: string, status: number): Response {
  return new Response(
    JSON.stringify({ error: message }),
    {
      status,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    }
  );
}

/**
 * Extracts error message from unknown error types
 * @param error - Error object of unknown type
 * @returns Standardized error string
 */
export function handleError(error: unknown): string {
  if (error instanceof Error) {
    console.error('Error occurred:', error.message, error.stack);
    return error.message;
  }

  if (typeof error === 'string') {
    console.error('Error occurred:', error);
    return error;
  }

  console.error('Unknown error occurred:', error);
  return 'An unknown error occurred';
}
