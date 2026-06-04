import React, { useEffect, useState } from 'react';
import socket from '../socket';

const MAX = 8;

export default function LivePacketTracer() {
  const [packets, setPackets] = useState([]);

  useEffect(() => {
    const onPacket = (pkt) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setPackets((prev) => [{ id, ...pkt, at: Date.now() }, ...prev].slice(0, MAX));
    };
    socket.on('packet:logged', onPacket);
    return () => socket.off('packet:logged', onPacket);
  }, []);

  return (
    <div>
      <div className="relative h-20 border border-dashed border-gray-800 rounded-lg overflow-hidden mb-3 bg-black/40">
        <div className="absolute inset-y-0 left-[15%] w-px bg-gray-700" />
        <div className="absolute inset-y-0 left-[50%] w-px bg-gray-700" />
        <div className="absolute inset-y-0 right-[15%] w-px bg-gray-700" />
        <span className="absolute left-2 bottom-1 text-[10px] text-gray-600">Sender</span>
        <span className="absolute left-1/2 -translate-x-1/2 bottom-1 text-[10px] text-amber-700">Server relay</span>
        <span className="absolute right-2 bottom-1 text-[10px] text-gray-600">Receiver</span>
        {packets.slice(0, 2).map((p) => (
          <div
            key={p.id}
            className="absolute top-1/2 -translate-y-1/2 text-xs text-amber-400 bg-amber-950/90 border border-amber-700 px-2 py-0.5 rounded animate-[slidePacket_2s_ease-in-out]"
            style={{ left: '15%' }}
          >
            Encrypted
          </div>
        ))}
        {packets.length === 0 && (
          <p className="absolute inset-0 flex items-center justify-center text-xs text-gray-600">
            Send a chat message to see traffic
          </p>
        )}
      </div>

      <ul className="space-y-1 max-h-28 overflow-y-auto custom-scroll text-xs text-gray-500">
        {packets.map((p) => (
          <li key={p.id} className="truncate font-mono">
            <span className="text-green-600">{String(p.from || '?').slice(0, 8)}</span>
            {' → '}
            <span className="text-cyan-700">{String(p.to || '?').slice(0, 8)}</span>
            <span className="text-gray-700 ml-1">{p.ciphertextPreview || ''}</span>
          </li>
        ))}
      </ul>

      <style>{`
        @keyframes slidePacket {
          0% { left: 15%; opacity: 1; }
          50% { left: 50%; opacity: 1; }
          100% { left: 85%; opacity: 0; }
        }
      `}</style>
    </div>
  );
}
