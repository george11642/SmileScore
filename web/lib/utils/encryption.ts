/**
 * Simple encryption utility for sensitive payment data
 * Uses base64 encoding for basic obfuscation
 * Note: For production, consider using proper encryption (AES-256) with a secret key
 */

/**
 * Encrypt sensitive data (bank account numbers, routing numbers)
 * Currently uses base64 encoding - upgrade to proper encryption for production
 */
export function encryptSensitiveData(data: string): string {
  if (!data) return '';
  // Simple base64 encoding for now
  // In production, use proper encryption like AES-256 with a secret key
  return Buffer.from(data).toString('base64');
}

/**
 * Decrypt sensitive data
 */
export function decryptSensitiveData(encryptedData: string): string {
  if (!encryptedData) return '';
  try {
    return Buffer.from(encryptedData, 'base64').toString('utf-8');
  } catch (error) {
    console.error('Error decrypting data:', error);
    return '';
  }
}

/**
 * Mask account number - show only last 4 digits
 */
export function maskAccountNumber(accountNumber: string): string {
  if (!accountNumber || accountNumber.length <= 4) {
    return '****';
  }
  return '****' + accountNumber.slice(-4);
}

/**
 * Mask routing number - show only last 4 digits
 */
export function maskRoutingNumber(routingNumber: string): string {
  if (!routingNumber || routingNumber.length <= 4) {
    return '****';
  }
  return '****' + routingNumber.slice(-4);
}
