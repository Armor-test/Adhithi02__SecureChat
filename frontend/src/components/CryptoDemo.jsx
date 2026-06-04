import { useState } from 'react';
import toast from 'react-hot-toast';
import { encryptForDemo } from '../services/messageService.js';
import { tamperCiphertext } from '../crypto/utils.js';
import { getOwnKeys } from '../crypto/keyStore.js';
import { decryptAESKey } from '../crypto/rsa.js';
import { importRawKey, decryptMessage } from '../crypto/aes.js';
import { verifySignature } from '../crypto/signatures.js';

const STEPS = [
  { key: 'plaintext', label: '1. Plaintext (client only)' },
  { key: 'ciphertext', label: '2. AES-GCM encrypt' },
  { key: 'encryptedAESKey', label: '3. RSA-OAEP wrap AES key' },
  { key: 'signature', label: '4. ECDSA sign plaintext' },
  { key: 'send', label: '5. Emit via Socket.io relay' },
];

export default function CryptoDemo({ recipientId }) {
  const [input, setInput] = useState('OPERATION NIGHTFALL — coordinates confirmed.');
  const [steps, setSteps] = useState(null);
  const [tamperResult, setTamperResult] = useState(null);
  const [loading, setLoading] = useState(false);

  async function runDemo() {
    if (!getOwnKeys()) {
      toast.error('Register to generate keys first');
      return;
    }

    setLoading(true);
    setTamperResult(null);
    try {
      const result = await encryptForDemo(input, recipientId);
      setSteps({
        plaintext: result.plaintext,
        ciphertext: result.ciphertext.slice(0, 64) + '…',
        iv: result.iv,
        encryptedAESKey: result.encryptedAESKey.slice(0, 64) + '…',
        signature: result.signature.slice(0, 48) + '…',
        send: '{ to, ciphertext, iv, encryptedAESKey, signature, nonce } → server relay',
        _full: result,
      });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function tamperDemo() {
    if (!steps?._full) {
      toast.error('Run encryption demo first');
      return;
    }

    const own = getOwnKeys();
    const tampered = tamperCiphertext(steps._full.ciphertext);

    setSteps((s) => ({
      ...s,
      ciphertext: tampered.slice(0, 64) + '… (TAMPERED)',
    }));

    try {
      const rawAes = await decryptAESKey(steps._full.encryptedAESKey, own.privateKey);
      const aesKey = await importRawKey(rawAes);

      let corruptedPlaintext;
      try {
        corruptedPlaintext = await decryptMessage(tampered, steps._full.iv, aesKey);
      } catch {
        setTamperResult(false);
        toast.error('Signature verification FAILED — tamper detected!', {
          duration: 6000,
          style: { background: '#450a0a', color: '#fca5a5', border: '1px solid #ef4444' },
        });
        return;
      }

      const valid = await verifySignature(
        corruptedPlaintext,
        steps._full.signature,
        own.publicSigningKey
      );

      setTamperResult(valid);
      if (!valid) {
        toast.error('Signature verification FAILED — tamper detected!', {
          duration: 6000,
          style: { background: '#450a0a', color: '#fca5a5', border: '1px solid #ef4444' },
        });
      }
    } catch {
      setTamperResult(false);
      toast.error('Tamper detected — integrity check failed');
    }
  }

  return (
    <div className="border border-green-900/50 rounded-lg bg-gray-900/50 p-4">
      <h3 className="text-green-400 font-mono text-sm uppercase tracking-widest mb-3">
        ▸ Crypto Pipeline Demo
      </h3>
      <p className="text-xs text-gray-500 mb-3 font-mono">
        All steps run in browser — server never sees plaintext.
      </p>

      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 text-sm font-mono text-green-300 mb-3 focus:border-green-600 outline-none"
        rows={2}
      />

      <div className="flex gap-2 mb-4 flex-wrap">
        <button
          type="button"
          onClick={runDemo}
          disabled={loading}
          className="px-4 py-2 bg-green-900/50 border border-green-700 text-green-400 text-xs font-mono uppercase hover:bg-green-900 disabled:opacity-50"
        >
          {loading ? 'Encrypting…' : 'Run Encrypt Pipeline'}
        </button>
        <button
          type="button"
          onClick={tamperDemo}
          disabled={!steps}
          className="px-4 py-2 bg-red-950/50 border border-red-800 text-red-400 text-xs font-mono uppercase hover:bg-red-900 disabled:opacity-50"
        >
          Tamper with Ciphertext
        </button>
      </div>

      {steps && (
        <div className="space-y-2 font-mono text-xs">
          {STEPS.map(({ key, label }) => (
            <div key={key} className="flex gap-2">
              <span className="text-green-600 shrink-0 w-48">{label}</span>
              <span className="text-gray-400 break-all">{steps[key] ?? steps.iv}</span>
            </div>
          ))}
        </div>
      )}

      {tamperResult === false && (
        <div className="mt-4 p-3 border border-red-600 bg-red-950/40 rounded text-red-400 font-mono text-sm animate-pulse">
          ⛔ INTEGRITY FAILURE — Ciphertext tampered, signature invalid
        </div>
      )}
    </div>
  );
}
