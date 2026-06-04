import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../services/api.js';
import {
  replayMessagePayload,
  sendTamperedMessage,
  sendMitmMessage,
} from '../services/messageService.js';

const ATTACKS = [
  {
    id: 'replay',
    label: 'Replay',
    desc: 'Re-send last packet with same nonce — server blocks & alerts SOC.',
    needsContact: true,
    needsLastPayload: true,
    color: 'orange',
    live: true,
  },
  {
    id: 'tamper-sig',
    label: 'Tamper (signature)',
    desc: 'Corrupt ECDSA signature on wire — recipient fails verify & reports.',
    needsContact: true,
    color: 'yellow',
    live: true,
  },
  {
    id: 'tamper-ctx',
    label: 'Tamper (ciphertext)',
    desc: 'Flip ciphertext bytes — integrity failure at decrypt/verify.',
    needsContact: true,
    color: 'amber',
    live: true,
  },
  {
    id: 'mitm',
    label: 'MITM (wrong key)',
    desc: 'Encrypt with attacker RSA key — recipient cannot decrypt correctly.',
    needsContact: true,
    color: 'red',
    live: true,
  },
  {
    id: 'bruteforce',
    label: 'Brute force',
    desc: 'Six failed-auth attempts on your IP — real rate-limit counter.',
    needsContact: false,
    color: 'amber',
    live: true,
  },
  {
    id: 'unknown-device',
    label: 'Unknown device',
    desc: 'New device fingerprint on your account — SOC + banner alert.',
    needsContact: false,
    color: 'cyan',
    live: true,
  },
  {
    id: 'session-hijack',
    label: 'Session hijack',
    desc: 'Simulate token use from conflicting IP — session binding check.',
    needsContact: false,
    color: 'fuchsia',
    live: true,
  },
];

const btnClass = {
  orange: 'border-orange-800 text-orange-400 hover:bg-orange-950/50',
  yellow: 'border-yellow-800 text-yellow-400 hover:bg-yellow-950/50',
  amber: 'border-amber-800 text-amber-400 hover:bg-amber-950/50',
  red: 'border-red-800 text-red-400 hover:bg-red-950/50',
  cyan: 'border-cyan-800 text-cyan-400 hover:bg-cyan-950/50',
  fuchsia: 'border-fuchsia-800 text-fuchsia-400 hover:bg-fuchsia-950/50',
};

export default function LiveAttackDemo({ recipientId, recipientName, lastPayload }) {
  const [loading, setLoading] = useState(null);
  const [log, setLog] = useState([]);

  function pushLog(text, ok = true) {
    setLog((prev) => [{ text, ok, at: new Date().toLocaleTimeString() }, ...prev].slice(0, 8));
  }

  async function runAttack(attack) {
    if (attack.needsContact && !recipientId) {
      toast.error('Select a contact first');
      return;
    }
    if (attack.needsLastPayload && !lastPayload) {
      toast.error('Send a normal encrypted message first, then run replay');
      return;
    }

    setLoading(attack.id);
    try {
      switch (attack.id) {
        case 'replay':
          replayMessagePayload(lastPayload);
          pushLog('Replay packet sent — watch for BLOCKED toast & admin Threats tab');
          toast('Replay sent — server should reject duplicate nonce', { icon: '🔁' });
          break;
        case 'tamper-sig':
          await sendTamperedMessage(
            recipientId,
            'TAMPER DEMO — invalid signature on live wire',
            'CONFIDENTIAL',
            'signature'
          );
          pushLog('Tampered signature sent to ' + (recipientName || 'contact'));
          toast('Tampered message sent — open recipient chat to see verify fail', { icon: '⚠️' });
          break;
        case 'tamper-ctx':
          await sendTamperedMessage(
            recipientId,
            'TAMPER DEMO — corrupted ciphertext',
            'CONFIDENTIAL',
            'ciphertext'
          );
          pushLog('Corrupted ciphertext sent');
          break;
        case 'mitm':
          await sendMitmMessage(
            recipientId,
            'MITM intercepted this key exchange',
            'SECRET'
          );
          pushLog('MITM message encrypted with wrong RSA key');
          toast('MITM demo sent — recipient likely cannot decrypt', { icon: '🕵️' });
          break;
        case 'bruteforce': {
          const res = await api.demoLiveBruteForce();
          pushLog(res.message || 'Brute-force counter updated');
          toast.success('Brute-force demo — check admin SOC Threats', { duration: 5000 });
          break;
        }
        case 'unknown-device': {
          const res = await api.demoLiveUnknownDevice();
          pushLog(res.message || 'Unknown device check run');
          toast('Unknown device event — check SOC & amber banner', { icon: '📱' });
          break;
        }
        case 'session-hijack': {
          const res = await api.demoLiveSessionHijack();
          pushLog(res.message || 'Session hijack check run');
          toast.success('Session hijack demo — check admin dashboard', { duration: 5000 });
          break;
        }
        default:
          break;
      }
    } catch (err) {
      pushLog(err.message || 'Attack demo failed', false);
      toast.error(err.message || 'Demo failed');
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="border border-amber-900/50 rounded-lg bg-gray-900/50 p-4">
      <h3 className="text-amber-400 font-mono text-sm uppercase tracking-widest mb-1">
        ▸ Live attack lab (chat)
      </h3>
      <p className="text-[11px] text-gray-500 mb-3 leading-relaxed">
        Real traffic through the relay and threat engine — open the{' '}
        <strong className="text-gray-400">admin SOC</strong> in another window to see alerts and
        charts update.
      </p>

      <div className="space-y-2">
        {ATTACKS.map((a) => (
          <button
            key={a.id}
            type="button"
            disabled={loading !== null}
            onClick={() => runAttack(a)}
            className={`w-full text-left border rounded-lg px-3 py-2 transition-colors disabled:opacity-50 ${btnClass[a.color]}`}
          >
            <span className="text-xs font-mono font-bold block">
              {loading === a.id ? 'Running…' : a.label}
              {a.live && (
                <span className="ml-2 text-[9px] text-green-600 border border-green-900 px-1 rounded">
                  LIVE
                </span>
              )}
            </span>
            <span className="text-[10px] text-gray-500 block mt-0.5 leading-snug">{a.desc}</span>
          </button>
        ))}
      </div>

      {log.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-gray-800 pt-2 max-h-32 overflow-y-auto">
          {log.map((entry, i) => (
            <li
              key={i}
              className={`text-[10px] font-mono ${entry.ok ? 'text-gray-500' : 'text-red-500'}`}
            >
              [{entry.at}] {entry.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
