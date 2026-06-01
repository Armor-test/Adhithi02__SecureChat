/**
 * SESSION KEY STORE
 *
 * Keys are generated fresh on every login (forward secrecy).
 * Private keys are held in module memory only — never written to disk,
 * localStorage, or sessionStorage.
 *
 * On logout, clearSession() wipes all keys from memory.
 * Old messages cannot be decrypted in a new session. This is intentional.
 */

import { generateKeyPair, exportPublicKey, exportPrivateKey } from './rsa.js';
import {
  generateSigningKeyPair,
  exportSigningPublicKey,
  exportSigningPrivateKey,
} from './signatures.js';

/** @type {CryptoKey | null} */
let rsaPrivateCrypto = null;
/** @type {CryptoKey | null} */
let rsaPublicCrypto = null;
/** @type {CryptoKey | null} */
let signingPrivateCrypto = null;
/** @type {CryptoKey | null} */
let signingPublicCrypto = null;

let publicKeyB64 = null;
let signingPublicKeyB64 = null;
let privateKeyB64 = null;
let signingPrivateKeyB64 = null;

/** @type {Map<string, { rsaPublicKey: CryptoKey, signingPublicKey: CryptoKey }>} */
const contactKeys = new Map();

/**
 * Generate fresh RSA + ECDSA pairs for this session; store in memory only.
 * @returns {{ publicKey: string, signingPublicKey: string, privateKey: string, signingPrivateKey: string }}
 */
export async function initSession() {
  clearSession();

  const rsaPair = await generateKeyPair();
  const signPair = await generateSigningKeyPair();

  publicKeyB64 = await exportPublicKey(rsaPair.publicKey);
  signingPublicKeyB64 = await exportSigningPublicKey(signPair.publicKey);
  privateKeyB64 = await exportPrivateKey(rsaPair.privateKey);
  signingPrivateKeyB64 = await exportSigningPrivateKey(signPair.privateKey);

  rsaPrivateCrypto = rsaPair.privateKey;
  rsaPublicCrypto = rsaPair.publicKey;
  signingPrivateCrypto = signPair.privateKey;
  signingPublicCrypto = signPair.publicKey;

  return {
    publicKey: publicKeyB64,
    signingPublicKey: signingPublicKeyB64,
    privateKey: privateKeyB64,
    signingPrivateKey: signingPrivateKeyB64,
  };
}

/** Wipe session keys from memory (logout). */
export function clearSession() {
  rsaPrivateCrypto = null;
  rsaPublicCrypto = null;
  signingPrivateCrypto = null;
  signingPublicCrypto = null;
  publicKeyB64 = null;
  signingPublicKeyB64 = null;
  privateKeyB64 = null;
  signingPrivateKeyB64 = null;
}

export function getPrivateKey() {
  return rsaPrivateCrypto;
}

export function getSigningPrivateKey() {
  return signingPrivateCrypto;
}

export function getPublicKey() {
  return publicKeyB64;
}

export function getSigningPublicKey() {
  return signingPublicKeyB64;
}

/** Used by messageService — CryptoKey objects for active session. */
export function getOwnKeys() {
  if (!rsaPrivateCrypto) return null;
  return {
    privateKey: rsaPrivateCrypto,
    publicKey: rsaPublicCrypto,
    privateSigningKey: signingPrivateCrypto,
    publicSigningKey: signingPublicCrypto,
  };
}

export function hasOwnKeys() {
  return rsaPrivateCrypto !== null;
}

/** @deprecated Session keys come from initSession() after login. */
export function storeOwnKeys(keys) {
  rsaPrivateCrypto = keys.privateKey;
  rsaPublicCrypto = keys.publicKey;
  signingPrivateCrypto = keys.privateSigningKey;
  signingPublicCrypto = keys.publicSigningKey;
}

export function setContactKey(userId, keys) {
  contactKeys.set(userId, {
    rsaPublicKey: keys.rsaPublicKey,
    signingPublicKey: keys.signingPublicKey,
  });
}

export function getContactKey(userId) {
  return contactKeys.get(userId) ?? null;
}

export function clearContactKey(userId) {
  contactKeys.delete(userId);
}

export function clearContactKeys() {
  contactKeys.clear();
}

export function clearAll() {
  clearSession();
  clearContactKeys();
}
