/**
 * AES-GCM symmetric encryption for message bodies.
 * Each message uses a fresh 256-bit key — forward secrecy per message.
 */

import { bufferToBase64, base64ToBuffer } from './utils.js';

const AES_ALGO = { name: 'AES-GCM', length: 256 };
const IV_LENGTH = 12;

/** Generate AES-GCM 256-bit key. */
export async function generateAESKey() {
  return crypto.subtle.generateKey(AES_ALGO, true, ['encrypt', 'decrypt']);
}

/** Encrypt plaintext → { ciphertext, iv } (both base64). */
export async function encryptMessage(message, aesKey) {
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = new TextEncoder().encode(message);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);
  return {
    ciphertext: bufferToBase64(ciphertext),
    iv: bufferToBase64(iv.buffer),
  };
}

/** Decrypt base64 ciphertext + iv → plaintext string. */
export async function decryptMessage(ciphertext, iv, aesKey) {
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(base64ToBuffer(iv)) },
    aesKey,
    base64ToBuffer(ciphertext)
  );
  return new TextDecoder().decode(plaintext);
}

/** Export raw AES key bytes for RSA wrapping. */
export async function exportRawKey(aesKey) {
  return crypto.subtle.exportKey('raw', aesKey);
}

/** Import raw AES key bytes after RSA unwrap. */
export async function importRawKey(rawBuffer) {
  return crypto.subtle.importKey('raw', rawBuffer, AES_ALGO, true, ['encrypt', 'decrypt']);
}
