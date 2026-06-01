/**
 * ECDSA P-256 digital signatures for message integrity.
 * Signatures are computed over plaintext — tampering fails verification client-side.
 */

import { bufferToBase64, base64ToBuffer } from './utils.js';
import { decodeKeyMaterial } from './keyFormat.js';

const ECDSA_ALGO = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN_PARAMS = { name: 'ECDSA', hash: 'SHA-256' };

/** Generate ECDSA P-256 signing key pair. */
export async function generateSigningKeyPair() {
  return crypto.subtle.generateKey(ECDSA_ALGO, true, ['sign', 'verify']);
}

/** SHA-256 digest + ECDSA sign → base64 signature. */
export async function signMessage(message, privateSigningKey) {
  const data = new TextEncoder().encode(message);
  const signature = await crypto.subtle.sign(SIGN_PARAMS, privateSigningKey, data);
  return bufferToBase64(signature);
}

/** Verify ECDSA signature over message. */
export async function verifySignature(message, signature, publicSigningKey) {
  const data = new TextEncoder().encode(message);
  return crypto.subtle.verify(
    SIGN_PARAMS,
    publicSigningKey,
    base64ToBuffer(signature),
    data
  );
}

/** Export signing public key as base64 SPKI. */
export async function exportSigningPublicKey(key) {
  const spki = await crypto.subtle.exportKey('spki', key);
  return bufferToBase64(spki);
}

/** Import signing public key from base64 SPKI or PEM. */
export async function importSigningPublicKey(keyMaterial) {
  const spki = decodeKeyMaterial(keyMaterial);
  return crypto.subtle.importKey('spki', spki, ECDSA_ALGO, true, ['verify']);
}

export async function exportSigningPrivateKey(key) {
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', key);
  return bufferToBase64(pkcs8);
}

export async function importSigningPrivateKey(base64) {
  return crypto.subtle.importKey('pkcs8', base64ToBuffer(base64), ECDSA_ALGO, true, ['sign']);
}
