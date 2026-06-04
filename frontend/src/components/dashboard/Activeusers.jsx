import React, { useEffect, useState, useRef } from 'react';
import { getActiveUsers } from '../../services/dashboardService';
import socket from '../../socket';

function trunc(str, n = 14) {
    if (!str) return '—';
    return str.length > n ? str.slice(0, n) + '…' : str;
}

function fmt(ts) {
    try { return new Date(ts).toLocaleTimeString('en-US', { hour12: false }); }
    catch { return '—'; }
}

export default function ActiveUsers() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        getActiveUsers()
            .then(data => { if (mountedRef.current) { setUsers(data); setLoading(false); } })
            .catch(() => { if (mountedRef.current) setLoading(false); });
        return () => { mountedRef.current = false; };
    }, []);

    useEffect(() => {
        const onConnect = (user) => {
            setUsers(prev => {
                if (prev.find(u => u.userId === user.userId)) return prev;
                return [...prev, user];
            });
        };
        const onDisconnect = ({ userId }) => {
            setUsers(prev => prev.filter(u => u.userId !== userId));
        };
        socket.on('user:connected', onConnect);
        socket.on('user:disconnected', onDisconnect);
        return () => {
            socket.off('user:connected', onConnect);
            socket.off('user:disconnected', onDisconnect);
        };
    }, []);

    return (
        <div className="flex flex-col h-full">
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-mono tracking-widest text-gray-400 uppercase">Active Sessions</h2>
                <span className="text-xs font-mono text-green-600">{users.length} online</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scroll">
                {loading && (
                    <div className="text-xs font-mono text-gray-600 animate-pulse text-center py-6">Querying sessions…</div>
                )}

                {!loading && users.length === 0 && (
                    <div className="text-xs font-mono text-gray-600 text-center py-8 leading-relaxed">
                        No active secure sessions currently connected.
                    </div>
                )}

                {users.map((u) => (
                    <div
                        key={u.userId}
                        className="bg-gray-900/60 border border-gray-800 rounded p-3 transition-all"
                    >
                        <div className="flex items-center gap-2 mb-1">
                            <span className="relative flex h-2 w-2 flex-shrink-0">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-50" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                            </span>
                            <span className="text-sm font-mono font-semibold text-green-400 truncate">{u.username || 'Unknown'}</span>
                        </div>
                        <div className="pl-4 space-y-0.5">
                            <div className="text-xs font-mono text-gray-500">
                                UID: <span className="text-gray-400">{trunc(u.userId, 16)}</span>
                            </div>
                            {u.sessionId && (
                                <div className="text-xs font-mono text-gray-500">
                                    SID: <span className="text-gray-400">{trunc(u.sessionId, 16)}</span>
                                </div>
                            )}
                            {u.fingerprint && (
                                <div className="text-xs font-mono text-gray-500">
                                    FP: <span className="text-cyan-700">{trunc(u.fingerprint, 16)}</span>
                                </div>
                            )}
                            {u.connectedAt && (
                                <div className="text-xs font-mono text-gray-600">
                                    since {fmt(u.connectedAt)}
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}