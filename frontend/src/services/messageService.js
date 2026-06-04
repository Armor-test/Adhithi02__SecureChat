/**
 * E2E message flow — all crypto in browser; server is relay only.
 *
 * SEND:  plaintext → AES-GCM → RSA-OAEP wrap key → ECDSA sign → socket emit
 * RECV:  RSA unwrap → AES decrypt → ECDSA verify → display
 */

import toast from 'react-hot-toast';
import { getOwnKeys, getContactKey, setContactKey } from '../crypto/keyStore.js';
import { generateAESKey, encryptMessage, decryptMessage, exportRawKey, importRawKey } from '../crypto/aes.js';
import { encryptAESKey, decryptAESKey } from '../crypto/rsa.js';
import { signMessage, verifySignature } from '../crypto/signatures.js';
import { generateNonce } from '../crypto/utils.js';
import { api } from './api.js';
import { importPublicKey } from '../crypto/rsa.js';
import { importSigningPublicKey } from '../crypto/signatures.js';
import { getSocket } from '../socket.js';

async function fetchContactKeys(userId) {
  const cached = getContactKey(userId);
  if (cached) return cached;

  const data = await api.getUserKeys(userId);
  if (!data?.publicKey) {
    throw new Error('Recipient has no public key on server. They must register via the app.');
  }

  try {
    const rsaPublicKey = await importPublicKey(data.publicKey);
    const signingPublicKey = data.signingPublicKey
      ? await importSigningPublicKey(data.signingPublicKey)
      : null;

    const keys = { rsaPublicKey, signingPublicKey };
    setContactKey(userId, keys);
    return keys;
  } catch (err) {
    throw new Error(
      err.message ||
        'Could not load contact keys. Delete old test users and register again in the app.'
    );
  }
}

/**
 * Encrypt and send a message via Socket.io.
 * @param {string} to - recipient userId
 * @param {string} plaintext
 * @returns {Promise<object>} encrypted payload (for demo display)
 */
export async function sendMessage(to, plaintext) {
  const own = getOwnKeys();
  if (!own) {
    throw new Error('No encryption keys in memory. Register from this browser session.');
  }

  const contact = await fetchContactKeys(to);
  if (!contact?.rsaPublicKey) {
    throw new Error('Recipient public key unavailable.');
  }

  const aesKey = await generateAESKey();
  const { ciphertext, iv } = await encryptMessage(plaintext, aesKey);
  const rawAes = await exportRawKey(aesKey);
  const encryptedAESKey = await encryptAESKey(rawAes, contact.rsaPublicKey);
  const signature = await signMessage(plaintext, own.privateSigningKey);
  const nonce = generateNonce();

  const payload = {
    to,
    ciphertext,
    iv,
    encryptedAESKey,
    signature,
    nonce,
  };

  const socket = getSocket();
  if (!socket?.connected) {
    throw new Error('Socket not connected — cannot relay encrypted message.');
  }
  socket.emit('message:send', payload);

  return {
    ...payload,
    timestamp: new Date().toISOString(),
    plaintext,
  };
}

/**
 * Decrypt and verify an incoming message payload.
 * @param {object} payload - MessagePayload from server
 * @returns {Promise<{ plaintext: string, verified: boolean, from: string, timestamp: string, raw: object }>}
 */
export async function receiveMessage(payload) {
  const own = getOwnKeys();
  if (!own) {
    throw new Error('No decryption keys in memory.');
  }

  const { from, ciphertext, iv, encryptedAESKey, signature, timestamp } = payload;

  let plaintext = '[decryption failed]';
  let verified = false;

  try {
    const rawAes = await decryptAESKey(encryptedAESKey, own.privateKey);
    const aesKey = await importRawKey(rawAes);
    plaintext = await decryptMessage(ciphertext, iv, aesKey);

    const contact = await fetchContactKeys(from);
    if (contact?.signingPublicKey && signature) {
      verified = await verifySignature(plaintext, signature, contact.signingPublicKey);
      if (!verified) {
        toast.error('⚠ TAMPER DETECTED — Signature verification failed!', {
          duration: 6000,
          style: { background: '#450a0a', color: '#fca5a5', border: '1px solid #ef4444' },
        });

        api.reportThreat({
          type: 'message-tamper',
          severity: 'high',
          metadata: { sender: from, timestamp },
          blocked: false
        }).catch(() => {});
      }
    } else {
      // Sender has no signing key on file (legacy account) — decrypt only
      verified = true;
    }
  } catch (err) {
    console.error('Message decrypt error:', err);
    toast.error('Failed to decrypt message — possible tampering or wrong keys.');
    verified = false;
  }

  return {
    plaintext,
    verified,
    from,
    timestamp,
    raw: payload,
  };
}

/** Demo helper: run encrypt pipeline without sending (wraps AES key with own RSA key for self-contained tamper demo). */
export async function encryptForDemo(plaintext, _recipientUserId) {
  const own = getOwnKeys();
  if (!own) throw new Error('No keys in memory');

  const aesKey = await generateAESKey();
  const { ciphertext, iv } = await encryptMessage(plaintext, aesKey);
  const rawAes = await exportRawKey(aesKey);
  // Demo uses own public key so tamper test can decrypt locally
  const encryptedAESKey = await encryptAESKey(rawAes, own.publicKey);
  const signature = await signMessage(plaintext, own.privateSigningKey);

  return { plaintext, ciphertext, iv, encryptedAESKey, signature };
}

/** Demo helper: verify tampered ciphertext. */
export async function verifyTampered(plaintext, signature, senderUserId) {
  const contact = await fetchContactKeys(senderUserId);
  if (!contact?.signingPublicKey) return false;
  return verifySignature(plaintext, signature, contact.signingPublicKey);
}
