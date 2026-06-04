/**
 * Auth service — keys generated client-side per CONTRACT.md §7.
 * Server receives only public keys; private keys stay in keyStore (memory).
 */

import { api, setAuthToken, clearAuthToken, getDeviceFingerprint } from './api.js';
import { generateKeyPair, exportPublicKey } from '../crypto/rsa.js';
import {
  generateSigningKeyPair,
  exportSigningPublicKey,
} from '../crypto/signatures.js';
import { storeOwnKeys, clearAll, getOwnKeys, getContactKey, setContactKey } from '../crypto/keyStore.js';
import { importPublicKey } from '../crypto/rsa.js';
import { importSigningPublicKey } from '../crypto/signatures.js';

export async function register({ username, email, password }) {
  const { publicKey, privateKey } = await generateKeyPair();
  const { publicKey: pubSign, privateKey: privSign } = await generateSigningKeyPair();

  const publicKeyB64 = await exportPublicKey(publicKey);
  const signingPublicKeyB64 = await exportSigningPublicKey(pubSign);

  const data = await api.register({
    username,
    email,
    password,
    publicKey: publicKeyB64,
    signingPublicKey: signingPublicKeyB64,
  });

  setAuthToken(data.token);

  storeOwnKeys({
    privateKey,
    publicKey,
    privateSigningKey: privSign,
    publicSigningKey: pubSign,
  });

  return {
    token: data.token,
    user: data.user,
    publicKey: publicKeyB64,
    signingPublicKey: signingPublicKeyB64,
  };
}

export async function login({ email, password }) {
  const fingerprint = getDeviceFingerprint();
  const data = await api.login({ email, password }, fingerprint);

  setAuthToken(data.token);

  // If server returns PEM keys (legacy backend), import them — otherwise keys must exist from register
  if (data.privateKey && data.publicKey) {
    // Backend may return PEM strings — not used in contract-compliant flow
  }

  return {
    token: data.token,
    user: data.user,
    unknownDevice: data.unknownDevice ?? false,
    requiresMFA: data.requiresMFA ?? false,
    hasKeys: getOwnKeys() !== null,
  };
}

export function logout() {
  clearAuthToken();
  clearAll();
}

export async function ensureContactKeys(userId) {
  const existing = getContactKey(userId);
  if (existing) return existing;

  const data = await api.getUserKeys(userId);
  const rsaPublicKey = await importPublicKey(data.publicKey);
  let signingPublicKey = null;

  if (data.signingPublicKey) {
    signingPublicKey = await importSigningPublicKey(data.signingPublicKey);
  }

  const keys = { rsaPublicKey, signingPublicKey };
  setContactKey(userId, keys);
  return keys;
}
