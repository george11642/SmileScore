import { Alert } from 'react-native';

export function handleError(error: any, context?: string) {
  console.error(`Error${context ? ` in ${context}` : ''}:`, error);

  const message =
    error?.message ||
    error?.error ||
    'An unexpected error occurred. Please try again.';

  Alert.alert('Error', message);
}

export function handleApiError(error: any, defaultMessage = 'Request failed') {
  if (error?.response?.data?.error) {
    return error.response.data.error;
  }
  if (error?.message) {
    return error.message;
  }
  return defaultMessage;
}

