/**
 * RSA-OAEP key handling (2048-bit, SHA-256).
 * Used to wrap ephemeral AES session keys — server only relays ciphertext.
 */

import { bufferToBase64, base64ToBuffer } from './utils.js';
import { decodeKeyMaterial } from './keyFormat.js';

const RSA_ALGO = {
  name: 'RSA-OAEP',
  modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]),
  hash: 'SHA-256',
};

const RSA_IMPORT = { name: 'RSA-OAEP', hash: 'SHA-256' };

/** Generate RSA-OAEP 2048-bit key pair. Returns CryptoKey objects. */
export async function generateKeyPair() {
  return crypto.subtle.generateKey(RSA_ALGO, true, ['encrypt', 'decrypt']);
}

/** Export SPKI public key as base64 string. */
export async function exportPublicKey(cryptoKey) {
  const spki = await crypto.subtle.exportKey('spki', cryptoKey);
  return bufferToBase64(spki);
}

/** Import base64 SPKI or PEM → CryptoKey for encryption. */
export async function importPublicKey(keyMaterial) {
  const spki = decodeKeyMaterial(keyMaterial);
  return crypto.subtle.importKey('spki', spki, RSA_IMPORT, true, ['encrypt']);
}

/** RSA-OAEP encrypt raw AES key bytes → base64. */
export async function encryptAESKey(aesKeyBuffer, recipientPublicKey) {
  const encrypted = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    recipientPublicKey,
    aesKeyBuffer
  );
  return bufferToBase64(encrypted);
}

/** RSA-OAEP decrypt base64 → ArrayBuffer of raw AES key. */
export async function decryptAESKey(encryptedBase64, privateKey) {
  return crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    privateKey,
    base64ToBuffer(encryptedBase64)
  );
}

/** Import PKCS8 private key from PEM or base64 (login recovery if needed). */
export async function importPrivateKey(base64Pkcs8) {
  return crypto.subtle.importKey('pkcs8', base64ToBuffer(base64Pkcs8), RSA_IMPORT, true, [
    'decrypt',
  ]);
}

export async function exportPrivateKey(cryptoKey) {
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', cryptoKey);
  return bufferToBase64(pkcs8);
}
