/**
 * E2E message flow — all crypto in browser; server is relay only.
 *
 * SEND:  plaintext → AES-GCM → RSA-OAEP wrap key → ECDSA sign → socket emit
 * RECV:  RSA unwrap → AES decrypt → ECDSA verify → display
 */

import toast from 'react-hot-toast';
import { getOwnKeys, getContactKey, setContactKey } from '../crypto/keyStore.js';
import { generateAESKey, encryptMessage, decryptMessage, exportRawKey, importRawKey } from '../crypto/aes.js';
import { encryptAESKey, decryptAESKey, generateKeyPair } from '../crypto/rsa.js';
import { tamperCiphertext } from '../crypto/utils.js';
import { signMessage, verifySignature } from '../crypto/signatures.js';
import { generateNonce } from '../crypto/utils.js';
import { packSecurePayload, unpackSecurePayload } from '../utils/classification.js';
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

function tamperSignature(signatureBase64) {
  return tamperCiphertext(signatureBase64);
}

/**
 * Build encrypted wire payload (does not send).
 */
export async function buildEncryptedPayload(to, plaintext, classification = 'UNCLASSIFIED') {
  const own = getOwnKeys();
  if (!own) {
    throw new Error('No encryption keys in memory. Register from this browser session.');
  }

  const contact = await fetchContactKeys(to);
  if (!contact?.rsaPublicKey) {
    throw new Error('Recipient public key unavailable.');
  }

  const secureBody = packSecurePayload(plaintext, classification);
  const aesKey = await generateAESKey();
  const { ciphertext, iv } = await encryptMessage(secureBody, aesKey);
  const rawAes = await exportRawKey(aesKey);
  const encryptedAESKey = await encryptAESKey(rawAes, contact.rsaPublicKey);
  const signature = await signMessage(secureBody, own.privateSigningKey);
  const nonce = generateNonce();

  return {
    to,
    ciphertext,
    iv,
    encryptedAESKey,
    signature,
    nonce,
    plaintext,
    classification,
  };
}

/** Emit payload on the socket relay (live wire). */
export function emitMessagePayload(payload) {
  const socket = getSocket();
  if (!socket?.connected) {
    throw new Error('Socket not connected — cannot relay encrypted message.');
  }
  socket.emit('message:send', payload);
}

/**
 * Encrypt and send a message via Socket.io.
 */
export async function sendMessage(to, plaintext, classification = 'UNCLASSIFIED') {
  const built = await buildEncryptedPayload(to, plaintext, classification);
  const { plaintext: pt, classification: cl, ...payload } = built;
  emitMessagePayload(payload);

  return {
    ...payload,
    timestamp: new Date().toISOString(),
    plaintext: pt,
    classification: cl,
  };
}

/** Re-send the exact same packet (same nonce) — live replay attack demo. */
export function replayMessagePayload(payload) {
  if (!payload?.to || !payload?.nonce) {
    throw new Error('No prior message to replay. Send a normal message first.');
  }
  emitMessagePayload({
    to: payload.to,
    ciphertext: payload.ciphertext,
    iv: payload.iv,
    encryptedAESKey: payload.encryptedAESKey,
    signature: payload.signature,
    nonce: payload.nonce,
  });
  return payload;
}

/** Send with corrupted signature or ciphertext — recipient verifies & reports tamper. */
export async function sendTamperedMessage(
  to,
  plaintext,
  classification = 'UNCLASSIFIED',
  mode = 'signature'
) {
  const built = await buildEncryptedPayload(to, plaintext, classification);
  const { plaintext: _pt, classification: _cl, ...payload } = built;

  if (mode === 'ciphertext') {
    payload.ciphertext = tamperCiphertext(payload.ciphertext);
  } else {
    payload.signature = tamperSignature(payload.signature);
  }

  emitMessagePayload(payload);
  return payload;
}

/**
 * Encrypt with a substituted RSA public key (MITM) then restore real contact key.
 */
export async function sendMitmMessage(to, plaintext, classification = 'UNCLASSIFIED') {
  const contact = await fetchContactKeys(to);
  const attackerPair = await generateKeyPair();

  setContactKey(to, {
    rsaPublicKey: attackerPair.publicKey,
    signingPublicKey: contact?.signingPublicKey || null,
  });

  try {
    const built = await buildEncryptedPayload(
      to,
      `[MITM DEMO] ${plaintext}`,
      classification
    );
    const { plaintext: _pt, classification: _cl, ...payload } = built;
    emitMessagePayload(payload);
    return payload;
  } finally {
    setContactKey(to, contact);
  }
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
  let classification = 'UNCLASSIFIED';
  let verified = false;

  try {
    const rawAes = await decryptAESKey(encryptedAESKey, own.privateKey);
    const aesKey = await importRawKey(rawAes);
    const decryptedRaw = await decryptMessage(ciphertext, iv, aesKey);
    const unpacked = unpackSecurePayload(decryptedRaw);
    plaintext = unpacked.body;
    classification = unpacked.classification;

    const contact = await fetchContactKeys(from);
    if (contact?.signingPublicKey && signature) {
      verified = await verifySignature(decryptedRaw, signature, contact.signingPublicKey);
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
    classification,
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
