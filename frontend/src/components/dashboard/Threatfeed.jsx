import React, { useEffect, useState, useRef, useCallback } from 'react';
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
      className={`border-l-4 shrink-0 ${SEV_BORDER[threat.severity] || 'border-l-gray-600'} bg-gray-900/80 border border-gray-800 rounded p-3 transition-all duration-500 ${isNew ? 'opacity-100' : 'opacity-90'}`}
      style={isNew ? { animation: 'slideIn 0.3s ease-out' } : {}}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-mono font-semibold text-gray-200 truncate">
              {TYPE_LABELS[threat.type] || threat.type}
            </span>
            <span
              className={`text-xs font-mono px-2 py-0.5 rounded border ${SEV_STYLES[threat.severity] || SEV_STYLES.low}`}
            >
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

export default function ThreatFeed({ embedded = false, refreshKey = 0 }) {
  const [threats, setThreats] = useState([]);
  const [newIds, setNewIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);
  const mountedRef = useRef(true);
  const listRef = useRef(null);

  const updateScrollHint = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setHasMoreBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 8);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    setLoading(true);
    setError(null);
    getRecentThreats(50)
      .then((data) => {
        if (!mountedRef.current) return;
        setThreats(data.slice(0, 50));
        setLoading(false);
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setError('Could not load threats. Log in as admin and ensure backend is running.');
        setLoading(false);
      });

    return () => {
      mountedRef.current = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    updateScrollHint();
    const el = listRef.current;
    if (!el) return undefined;
    el.addEventListener('scroll', updateScrollHint);
    const ro = new ResizeObserver(updateScrollHint);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', updateScrollHint);
      ro.disconnect();
    };
  }, [threats, loading, updateScrollHint]);

  useEffect(() => {
    const handler = (threat) => {
      setThreats((prev) => [threat, ...prev].slice(0, 50));
      setNewIds((prev) => {
        const next = new Set(prev);
        next.add(threat.id);
        setTimeout(() => {
          setNewIds((s) => {
            const n = new Set(s);
            n.delete(threat.id);
            return n;
          });
        }, 2000);
        return next;
      });
    };
    socket.on('threat:detected', handler);
    return () => socket.off('threat:detected', handler);
  }, []);

  return (
    <div className="flex flex-col h-full min-h-0">
      {!embedded && (
        <div className="flex items-center justify-between mb-3 shrink-0">
          <h2 className="text-xs font-mono tracking-widest text-gray-400 uppercase">Live Threat Feed</h2>
          <span className="text-xs font-mono text-gray-600">{threats.length} events</span>
        </div>
      )}
      {embedded && (
        <div className="flex items-center justify-between mb-2 shrink-0">
          <p className="text-xs text-gray-600">{threats.length} events logged</p>
          {threats.length > 0 && (
            <p className="text-[10px] font-mono text-gray-500">Scroll ↓ for older alerts</p>
          )}
        </div>
      )}

      <style>{`@keyframes slideIn { from { opacity:0; transform:translateY(-8px) } to { opacity:1; transform:translateY(0) } }`}</style>

      <div className="relative flex-1 min-h-0">
        <div
          ref={listRef}
          role="log"
          aria-label="Security threat alerts"
          tabIndex={0}
          className="soc-feed-scroll h-full max-h-full overflow-y-scroll overflow-x-hidden space-y-2 pr-2 pb-2 border border-gray-800/80 rounded-lg bg-black/20 p-2 focus:outline-none focus:ring-1 focus:ring-cyan-900"
        >
          {loading && (
            <div className="flex items-center justify-center h-20">
              <span className="text-xs font-mono text-gray-600 animate-pulse">
                Loading threat intelligence…
              </span>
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
          {threats.map((t) => (
            <ThreatCard
              key={t.id || t._id || `${t.type}-${t.timestamp}`}
              threat={t}
              isNew={newIds.has(t.id)}
            />
          ))}
        </div>

        {hasMoreBelow && !loading && threats.length > 0 && (
          <div
            className="pointer-events-none absolute bottom-0 left-0 right-2 h-10 rounded-b-lg bg-gradient-to-t from-gray-950 via-gray-950/80 to-transparent flex items-end justify-center pb-1"
            aria-hidden
          >
            <span className="text-[10px] font-mono text-cyan-700/90">More below</span>
          </div>
        )}
      </div>
    </div>
  );
}
