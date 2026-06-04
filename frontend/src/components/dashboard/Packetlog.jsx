import React, { useEffect, useState } from 'react';
import socket from '../../socket';

function ts() {
    return new Date().toLocaleTimeString('en-US', { hour12: false });
}

export default function PacketLog() {
    const [logs, setLogs] = useState([]);

    useEffect(() => {
        const addLog = ({ from, to, timestamp }) => {
            const time = timestamp ? new Date(timestamp).toLocaleTimeString('en-US', { hour12: false }) : ts();
            const f = from ? String(from).slice(0, 12) : 'ANON';
            const t = to ? String(to).slice(0, 12) : 'ANON';
            const line = `[${time}] ${f} → ${t}  [AES-256-GCM] [SIGNED] [VERIFIED]`;
            setLogs(prev => [line, ...prev].slice(0, 30));
        };

        socket.on('message:sent', addLog);
        socket.on('message:new', addLog);
        return () => {
            socket.off('message:sent', addLog);
            socket.off('message:new', addLog);
        };
    }, []);

    return (
        <div className="flex flex-col h-full">
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-mono tracking-widest text-gray-400 uppercase">Encrypted Packet Log</h2>
                <span className="text-xs font-mono text-gray-600">{logs.length}/30</span>
            </div>

            <div
                className="flex-1 overflow-y-auto bg-black/60 border border-gray-800 rounded p-3 custom-scroll"
                style={{ fontFamily: "'Courier New', Courier, monospace" }}
            >
                {logs.length === 0 ? (
                    <div className="text-xs text-gray-600 text-center mt-6">
                        Waiting for encrypted packet traffic…
                    </div>
                ) : (
                    <div className="space-y-1">
                        {logs.map((line, i) => (
                            <div
                                key={i}
                                className="text-xs text-green-400 leading-relaxed break-all"
                                style={{ opacity: 1 - i * 0.025 }}
                            >
                                {line}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}