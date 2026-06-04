import React, { useState } from 'react';
import { simulateAttack } from '../../services/dashboardService';

const ATTACKS = [
    {
        key: 'mitm',
        label: 'SIMULATE MITM',
        color: 'red',
        resultMsg: 'Intercepted packet detected. Certificate mismatch. Connection terminated.',
    },
    {
        key: 'replay',
        label: 'SIMULATE REPLAY',
        color: 'orange',
        resultMsg: 'Duplicate nonce detected. Packet ID generated. BLOCKED.',
    },
    {
        key: 'tamper',
        label: 'SIMULATE TAMPER',
        color: 'yellow',
        resultMsg: 'Message hash mismatch. Signature verification FAILED. Alert raised.',
    },
    {
        key: 'bruteforce',
        label: 'SIMULATE BRUTE FORCE',
        color: 'amber',
        resultMsg: '6 failed login attempts from suspicious IP. IP flagged and rate limited.',
    },
    {
        key: 'unknown-device',
        label: 'SIMULATE UNKNOWN DEVICE',
        color: 'cyan',
        resultMsg: 'Login from unrecognized device fingerprint. Verification required.',
    },
    {
        key: 'session-hijack',
        label: 'SIMULATE SESSION HIJACK',
        color: 'fuchsia',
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

export default function AttackPanel() {
    const [loading, setLoading] = useState({});
    const [results, setResults] = useState({});
    const [errors, setErrors] = useState({});

    const handleSimulate = async (attack) => {
        setLoading(prev => ({ ...prev, [attack.key]: true }));
        setResults(prev => { const n = { ...prev }; delete n[attack.key]; return n; });
        setErrors(prev => { const n = { ...prev }; delete n[attack.key]; return n; });

        try {
            const data = await simulateAttack(attack.key);
            setResults(prev => ({ ...prev, [attack.key]: data?.threat || data }));
        } catch {
            setErrors(prev => ({
                ...prev,
                [attack.key]: 'Simulation failed. Backend is not reachable.',
            }));
        } finally {
            setLoading(prev => ({ ...prev, [attack.key]: false }));
        }
    };

    return (
        <div className="flex flex-col h-full">
            <div className="mb-4">
                <h2 className="text-xs font-mono tracking-widest text-gray-400 uppercase">Attack Simulation</h2>
                <p className="text-xs font-mono text-gray-600 mt-1">Inject synthetic threat events for demonstration</p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
                {ATTACKS.map(attack => (
                    <button
                        key={attack.key}
                        onClick={() => handleSimulate(attack)}
                        disabled={loading[attack.key]}
                        className={`border rounded px-3 py-2.5 text-xs font-mono tracking-wider transition-all duration-200 ${colorMap[attack.color]} disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                        {loading[attack.key] ? (
                            <span className="animate-pulse">EXECUTING…</span>
                        ) : attack.label}
                    </button>
                ))}
            </div>

            <div className="space-y-2 flex-1 overflow-y-auto">
                {ATTACKS.map(attack => {
                    const result = results[attack.key];
                    const err = errors[attack.key];
                    if (!result && !err) return null;

                    return (
                        <div
                            key={attack.key}
                            className={`border rounded p-3 transition-all duration-300 ${err ? 'border-gray-700 bg-gray-900/60' : resultBorder[attack.color]}`}
                            style={{ animation: 'fadeSlide 0.3s ease-out' }}
                        >
                            {err ? (
                                <p className="text-xs font-mono text-red-500">{err}</p>
                            ) : (
                                <>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className={`text-xs font-mono font-bold ${resultText[attack.color]}`}>
                                            {attack.label.replace('SIMULATE ', '')} EXECUTED
                                        </span>
                                        {result?.blocked && (
                                            <span className="text-xs font-mono text-cyan-400 border border-cyan-800 px-1.5 rounded">BLOCKED</span>
                                        )}
                                    </div>
                                    <p className={`text-xs font-mono ${resultText[attack.color]} opacity-80`}>
                                        {attack.resultMsg}
                                    </p>
                                    {result?.sourceIp && (
                                        <p className="text-xs font-mono text-gray-600 mt-1">SRC: {result.sourceIp}</p>
                                    )}
                                </>
                            )}
                        </div>
                    );
                })}
            </div>

            <style>{`@keyframes fadeSlide { from { opacity:0; transform:translateY(4px) } to { opacity:1; transform:none } }`}</style>
        </div>
    );
}