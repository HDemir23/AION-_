// Security utilities — SSRF protection, error sanitization, address validation

/**
 * Validate a base URL to prevent SSRF attacks.
 * Blocks internal IPs, localhost, and metadata endpoints.
 */
export function validateBaseUrl(url: string): { valid: boolean; error?: string } {
  try {
    const parsed = new URL(url);

    // Block non-HTTP(S) protocols
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, error: 'Only HTTP/HTTPS protocols are allowed' };
    }

    const hostname = parsed.hostname.toLowerCase();

    // Block localhost variants
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0' || hostname === '::1') {
      return { valid: false, error: 'Localhost URLs are not allowed' };
    }

    // Block cloud metadata endpoints
    if (hostname === '169.254.169.254' || hostname === 'metadata.google.internal') {
      return { valid: false, error: 'Cloud metadata endpoints are not allowed' };
    }

    // Block private IP ranges
    const privateRanges = ['10.', '172.16.', '172.17.', '172.18.', '172.19.',
      '172.20.', '172.21.', '172.22.', '172.23.', '172.24.', '172.25.',
      '172.26.', '172.27.', '172.28.', '172.29.', '172.30.', '172.31.',
      '192.168.'];
    if (privateRanges.some(prefix => hostname.startsWith(prefix))) {
      return { valid: false, error: 'Private IP addresses are not allowed' };
    }

    // In production, require HTTPS
    if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
      return { valid: false, error: 'HTTPS is required in production' };
    }

    return { valid: true };
  } catch {
    return { valid: false, error: 'Invalid URL format' };
  }
}

/**
 * Sanitize error messages to prevent stack trace leakage.
 * Returns first line only, truncated to 200 chars.
 */
export function sanitizeError(err: unknown): string {
  if (err instanceof Error) {
    return err.message.split('\n')[0].slice(0, 200);
  }
  if (typeof err === 'string') {
    return err.split('\n')[0].slice(0, 200);
  }
  return 'An unexpected error occurred';
}

/**
 * Validate an Ethereum address format (0x + 40 hex chars).
 */
export function isValidAddress(address: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(address);
}
