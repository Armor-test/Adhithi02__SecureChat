/**
 * Regenerate in-memory E2E keys after page refresh (forward secrecy).
 */
import toast from 'react-hot-toast';
import { api } from './api.js';
import { initSession, hasOwnKeys } from '../crypto/keyStore.js';

export async function ensureCryptoKeys() {
  if (hasOwnKeys()) return true;

  try {
    const keys = await initSession();
    await api.uploadMyKeys(keys.publicKey, keys.signingPublicKey);
    return true;
  } catch (err) {
    toast.error(err.message || 'Failed to restore encryption keys');
    return false;
  }
}
