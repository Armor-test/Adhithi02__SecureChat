/**
 * Base64 ↔ ArrayBuffer helpers for Web Crypto API.
 * All encoding stays in the browser — server never sees raw key material.
 */

export function bufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBuffer(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/** 32-char hex nonce (16 bytes) per contract. */
export function generateNonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** SHA-256 fingerprint — first 16 hex chars of public key (contract §3). */
export async function keyFingerprint(publicKeyBase64) {
  const data = new TextEncoder().encode(publicKeyBase64);
  const hash = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return hex.slice(0, 16);
}

/** Flip one byte in base64 ciphertext (demo tamper). */
export function tamperCiphertext(ciphertextBase64) {
  const bytes = new Uint8Array(base64ToBuffer(ciphertextBase64));
  if (bytes.length > 0) {
    bytes[0] ^= 0xff;
  }
  return bufferToBase64(bytes.buffer);
}
