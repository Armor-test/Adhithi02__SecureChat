/**
 * Decode public/private key material from contract base64 SPKI or legacy PEM.
 */

export function decodeKeyMaterial(input) {
  if (!input || typeof input !== 'string') {
    throw new Error('Key data is empty');
  }

  let trimmed = input.trim();

  // PEM: extract base64 between headers
  if (trimmed.includes('-----BEGIN')) {
    const match = trimmed.match(/-----BEGIN[^-]+-----([\s\S]+?)-----END[^-]+-----/);
    if (!match) {
      throw new Error('Invalid PEM format');
    }
    trimmed = match[1].replace(/\s/g, '');
  } else {
    // Raw base64 may include whitespace
    trimmed = trimmed.replace(/\s/g, '');
  }

  // URL-safe base64 → standard
  trimmed = trimmed.replace(/-/g, '+').replace(/_/g, '/');
  const pad = trimmed.length % 4;
  if (pad) {
    trimmed += '='.repeat(4 - pad);
  }

  try {
    const binary = atob(trimmed);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  } catch {
    throw new Error(
      'Invalid key encoding. Re-register this account from the app so keys are stored as base64 SPKI.'
    );
  }
}

export function isPemKey(input) {
  return typeof input === 'string' && input.includes('-----BEGIN');
}
