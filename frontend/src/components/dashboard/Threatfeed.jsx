import React, { useEffect, useState, useRef } from 'react';
import { getRecentThreats } from '../../services/dashboardService';
import socket from '../../socket';

const TYPE_LABELS = {
    'brute-force': 'Brute Force Attack',
    'replay-attack': 'Replay Attack',
    'unknown-device': 'Unknown Device',
    'session-hijack': 'Session Hijack Attempt',
    mitm: 'Man-in-the-Middle',
    'message-tamper': 'Message Tampering',
};

const SEV_STYLES = {
    critical: 'bg-red-900/60 text-red-300 border-red-700',
    high: 'bg-orange-900/60 text-orange-300 border-orange-700',
    medium: 'bg-yellow-900/60 text-yellow-300 border-yellow-700',
    low: 'bg-gray-800 text-gray-400 border-gray-600',
};

const SEV_BORDER = {
    critical: 'border-l-red-600',
    high: 'border-l-orange-500',
    medium: 'border-l-yellow-500',
    low: 'border-l-gray-600',
};

function fmt(ts) {
    try {
        return new Date(ts).toLocaleTimeString('en-US', { hour12: false });
    } catch {
        return '--:--:--';
    }
}

function ThreatCard({ threat, isNew }) {
    return (
        <div
            className={`border-l-4 ${SEV_BORDER[threat.severity] || 'border-l-gray-600'} bg-gray-900/80 border border-gray-800 rounded p-3 transition-all duration-500 ${isNew ? 'opacity-100' : 'opacity-90'}`}
            style={isNew ? { animation: 'slideIn 0.3s ease-out' } : {}}
        >
            <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-mono font-semibold text-gray-200 truncate">
                            {TYPE_LABELS[threat.type] || threat.type}
                        </span>
                        <span className={`text-xs font-mono px-2 py-0.5 rounded border ${SEV_STYLES[threat.severity] || SEV_STYLES.low}`}>
                            {(threat.severity || 'unknown').toUpperCase()}
                        </span>
                        {threat.blocked ? (
                            <span className="text-xs font-mono px-2 py-0.5 rounded border bg-cyan-900/40 text-cyan-400 border-cyan-800">
                                BLOCKED
                            </span>
                        ) : (
                            <span className="text-xs font-mono px-2 py-0.5 rounded border bg-red-900/40 text-red-400 border-red-800">
                                DETECTED
                            </span>
                        )}
                    </div>
                    <div className="mt-1 flex items-center gap-4 text-xs font-mono text-gray-500 flex-wrap">
                        <span>SRC: {threat.sourceIp || 'unknown'}</span>
                        {threat.userId && <span>UID: {String(threat.userId).slice(0, 12)}…</span>}
                        <span>{fmt(threat.timestamp)}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function ThreatFeed() {
    const [threats, setThreats] = useState([]);
    const [newIds, setNewIds] = useState(new Set());
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        getRecentThreats(50)
            .then(data => {
                if (!mountedRef.current) return;
                setThreats(data.slice(0, 50));
                setLoading(false);
            })
            .catch(() => {
                if (!mountedRef.current) return;
                setError('Could not load threats. Backend may be offline.');
                setLoading(false);
            });

        return () => { mountedRef.current = false; };
    }, []);

    useEffect(() => {
        const handler = (threat) => {
            setThreats(prev => {
                const updated = [threat, ...prev].slice(0, 50);
                return updated;
            });
            setNewIds(prev => {
                const next = new Set(prev);
                next.add(threat.id);
                setTimeout(() => setNewIds(s => { const n = new Set(s); n.delete(threat.id); return n; }), 2000);
                return next;
            });
        };
        socket.on('threat:detected', handler);
        return () => socket.off('threat:detected', handler);
    }, []);

    return (
        <div className="flex flex-col h-full">
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-mono tracking-widest text-gray-400 uppercase">Live Threat Feed</h2>
                <span className="text-xs font-mono text-gray-600">{threats.length} events</span>
            </div>

            <style>{`@keyframes slideIn { from { opacity:0; transform:translateY(-8px) } to { opacity:1; transform:translateY(0) } }`}</style>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scroll">
                {loading && (
                    <div className="flex items-center justify-center h-20">
                        <span className="text-xs font-mono text-gray-600 animate-pulse">Loading threat intelligence…</span>
                    </div>
                )}
                {!loading && error && (
                    <div className="text-xs font-mono text-red-500 text-center py-6">{error}</div>
                )}
                {!loading && !error && threats.length === 0 && (
                    <div className="text-xs font-mono text-gray-600 text-center py-10">
                        No threats detected. System nominal.
                    </div>
                )}
                {threats.map(t => (
                    <ThreatCard key={t.id || t._id || Math.random()} threat={t} isNew={newIds.has(t.id)} />
                ))}
            </div>
        </div>
    );
}