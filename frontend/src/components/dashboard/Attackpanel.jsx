import React, { useState } from 'react';
import { simulateAttack, simulateDemoAll } from '../../services/dashboardService';

const ATTACKS = [
  {
    key: 'mitm',
    label: 'MITM',
    color: 'red',
    crypto: 'TLS + RSA key exchange — attacker cannot substitute keys without invalid certs.',
    resultMsg: 'Intercepted packet detected. Certificate mismatch. Connection terminated.',
  },
  {
    key: 'replay',
    label: 'Replay',
    color: 'orange',
    crypto: 'Unique nonce per message — duplicate nonce rejected at relay (Redis + DB).',
    resultMsg: 'Duplicate nonce detected. Packet ID generated. BLOCKED.',
  },
  {
    key: 'tamper',
    label: 'Tamper',
    color: 'yellow',
    crypto: 'ECDSA signature over ciphertext — any bit change fails verification in browser.',
    resultMsg: 'Message hash mismatch. Signature verification FAILED. Alert raised.',
  },
  {
    key: 'bruteforce',
    label: 'Brute force',
    color: 'amber',
    crypto: 'Rate limiting + MFA (TOTP) — password guessing throttled after failed logins.',
    resultMsg: '6 failed login attempts from suspicious IP. IP flagged and rate limited.',
  },
  {
    key: 'unknown-device',
    label: 'Unknown device',
    color: 'cyan',
    crypto: 'Device fingerprint binding — new browser flagged until user acknowledges.',
    resultMsg: 'Login from unrecognized device fingerprint. Verification required.',
  },
  {
    key: 'session-hijack',
    label: 'Session hijack',
    color: 'fuchsia',
    crypto: 'JWT + short-lived tokens — stolen cookie from another IP triggers termination.',
    resultMsg: 'Session token presented from conflicting IP address. Session terminated.',
  },
];

const colorMap = {
  red: 'border-red-700 text-red-400 hover:bg-red-900/30 active:bg-red-900/50',
  orange: 'border-orange-700 text-orange-400 hover:bg-orange-900/30 active:bg-orange-900/50',
  yellow: 'border-yellow-700 text-yellow-400 hover:bg-yellow-900/30 active:bg-yellow-900/50',
  amber: 'border-amber-700 text-amber-400 hover:bg-amber-900/30 active:bg-amber-900/50',
  cyan: 'border-cyan-700 text-cyan-400 hover:bg-cyan-900/30 active:bg-cyan-900/50',
  fuchsia: 'border-fuchsia-700 text-fuchsia-400 hover:bg-fuchsia-900/30 active:bg-fuchsia-900/50',
};

const resultBorder = {
  red: 'border-red-800 bg-red-900/20',
  orange: 'border-orange-800 bg-orange-900/20',
  yellow: 'border-yellow-800 bg-yellow-900/20',
  amber: 'border-amber-800 bg-amber-900/20',
  cyan: 'border-cyan-800 bg-cyan-900/20',
  fuchsia: 'border-fuchsia-800 bg-fuchsia-900/20',
};

const resultText = {
  red: 'text-red-400',
  orange: 'text-orange-400',
  yellow: 'text-yellow-400',
  amber: 'text-amber-400',
  cyan: 'text-cyan-400',
  fuchsia: 'text-fuchsia-400',
};

export default function AttackPanel({ onSimulated, onRunFullDemo }) {
  const [loading, setLoading] = useState({});
  const [fullDemoLoading, setFullDemoLoading] = useState(false);
  const [results, setResults] = useState({});
  const [errors, setErrors] = useState({});
  const [timeline, setTimeline] = useState([]);

  const handleSimulate = async (attack) => {
    setLoading((prev) => ({ ...prev, [attack.key]: true }));
    setResults((prev) => {
      const n = { ...prev };
      delete n[attack.key];
      return n;
    });
    setErrors((prev) => {
      const n = { ...prev };
      delete n[attack.key];
      return n;
    });

    try {
      const data = await simulateAttack(attack.key);
      const threat = data?.threat || data;
      setResults((prev) => ({ ...prev, [attack.key]: threat }));
      onSimulated?.(threat);
    } catch (err) {
      const m = err?.message || '';
      const msg =
        m.includes('403') || m.toLowerCase().includes('admin')
          ? 'Admin access required for attack simulation.'
          : m || 'Simulation failed. Backend may be offline.';
      setErrors((prev) => ({ ...prev, [attack.key]: msg }));
    } finally {
      setLoading((prev) => ({ ...prev, [attack.key]: false }));
    }
  };

  const handleFullDemo = async () => {
    setFullDemoLoading(true);
    setTimeline([]);
    setErrors({});

    try {
      const data = await simulateDemoAll();
      const threats = data?.threats || [];
      const nextResults = {};
      const steps = [];

      threats.forEach((t, i) => {
        const attack = ATTACKS.find((a) => a.key === t.attackType || a.key === t.metadata?.attackType);
        const key = attack?.key || ATTACKS[i]?.key;
        if (key) nextResults[key] = t;
        steps.push({
          step: i + 1,
          label: attack?.label || t.type,
          severity: t.severity,
          blocked: t.blocked,
          message: t.message || attack?.resultMsg,
          crypto: attack?.crypto,
        });
      });

      setResults(nextResults);
      setTimeline(steps);
      onRunFullDemo?.(threats);
      threats.forEach((t) => onSimulated?.(t));
    } catch (err) {
      const m = err?.message || 'Full demo failed.';
      setErrors((prev) => ({ ...prev, _full: m }));
    } finally {
      setFullDemoLoading(false);
    }
  };

  const anyLoading = fullDemoLoading || Object.values(loading).some(Boolean);

  return (
    <div className="flex flex-col h-full">
      <div className="mb-4 p-4 rounded-lg border border-cyan-900/60 bg-cyan-950/20">
        <p className="text-sm text-cyan-300 font-medium mb-1">Cryptography security demonstration</p>
        <p className="text-xs text-gray-400 leading-relaxed">
          Each attack maps to a real control in SecureChat: E2E encryption (AES-256-GCM), digital
          signatures (ECDSA), replay nonces, MFA, device binding, and session tokens. Run the full
          sequence to populate charts and the threat feed for your presentation.
        </p>
        <button
          type="button"
          onClick={handleFullDemo}
          disabled={anyLoading}
          className="mt-3 w-full sm:w-auto px-4 py-2.5 rounded-lg border border-cyan-600 text-cyan-300 text-sm font-medium hover:bg-cyan-900/40 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {fullDemoLoading ? 'Running all 6 attacks…' : 'Run full crypto demo (all 6 attacks)'}
        </button>
        {errors._full && (
          <p className="mt-2 text-xs font-mono text-red-500">{errors._full}</p>
        )}
      </div>

      {timeline.length > 0 && (
        <ol className="mb-4 space-y-2 border border-gray-800 rounded-lg p-3 bg-gray-900/40 max-h-48 overflow-y-auto custom-scroll">
          {timeline.map((step) => (
            <li key={step.step} className="text-xs border-l-2 border-cyan-800 pl-3 py-1">
              <span className="text-cyan-500 font-mono">Step {step.step}/6</span>
              <span className="text-gray-200 font-medium ml-2">{step.label}</span>
              {step.blocked && (
                <span className="ml-2 text-[10px] text-green-500 border border-green-800 px-1 rounded">
                  BLOCKED
                </span>
              )}
              <p className="text-gray-500 mt-0.5">{step.message}</p>
              {step.crypto && <p className="text-gray-600 mt-0.5 italic">{step.crypto}</p>}
            </li>
          ))}
        </ol>
      )}

      <p className="text-xs text-gray-500 mb-2">Or run individual scenarios:</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
        {ATTACKS.map((attack) => (
          <button
            key={attack.key}
            type="button"
            onClick={() => handleSimulate(attack)}
            disabled={anyLoading || loading[attack.key]}
            className={`border rounded px-3 py-2.5 text-xs font-mono tracking-wider transition-all duration-200 ${colorMap[attack.color]} disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {loading[attack.key] ? (
              <span className="animate-pulse">Running…</span>
            ) : (
              <>Simulate {attack.label}</>
            )}
          </button>
        ))}
      </div>

      <div className="space-y-2 flex-1 overflow-y-auto">
        {ATTACKS.map((attack) => {
          const result = results[attack.key];
          const err = errors[attack.key];
          if (!result && !err) return null;

          return (
            <div
              key={attack.key}
              className={`border rounded p-3 transition-all duration-300 ${err ? 'border-gray-700 bg-gray-900/60' : resultBorder[attack.color]}`}
            >
              {err ? (
                <p className="text-xs font-mono text-red-500">{err}</p>
              ) : (
                <>
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className={`text-xs font-mono font-bold ${resultText[attack.color]}`}>
                      {attack.label.toUpperCase()} — DETECTED
                    </span>
                    {result?.blocked && (
                      <span className="text-xs font-mono text-cyan-400 border border-cyan-800 px-1.5 rounded">
                        BLOCKED
                      </span>
                    )}
                    {result?.severity && (
                      <span className="text-[10px] font-mono text-gray-500 uppercase">
                        {result.severity}
                      </span>
                    )}
                  </div>
                  <p className={`text-xs font-mono ${resultText[attack.color]} opacity-90`}>
                    {attack.resultMsg}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-1.5">{attack.crypto}</p>
                  {result?.sourceIp && (
                    <p className="text-xs font-mono text-gray-600 mt-1">SRC: {result.sourceIp}</p>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
