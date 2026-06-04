import React, { useEffect, useState } from 'react';
import { getThreatStats } from '../../services/dashboardService';
import socket from '../../socket';

const BAR_MAX_PX = 72;

function BarSection({ title, data, emptyLabel, accent = 'red' }) {
  const max = Math.max(...data.map((d) => d[1]), 1);
  const barColor =
    accent === 'cyan'
      ? 'bg-cyan-900/70 border-cyan-500'
      : 'bg-red-900/70 border-red-500';

  return (
    <div className="mb-4">
      <h3 className="text-[10px] font-mono tracking-widest text-gray-500 uppercase mb-2">{title}</h3>
      {data.length === 0 ? (
        <div className="h-[80px] flex items-center justify-center border border-dashed border-gray-800 rounded bg-black/30">
          <span className="text-xs font-mono text-gray-600 text-center px-2">{emptyLabel}</span>
        </div>
      ) : (
        <div className="flex items-end gap-2 h-[80px] px-1 border-b border-gray-800">
          {data.map(([label, count]) => {
            const barPx = Math.max(Math.round((count / max) * BAR_MAX_PX), 6);
            return (
              <div key={label} className="flex-1 flex flex-col items-center justify-end gap-1 min-w-0 group">
                <span className="text-[10px] font-mono text-gray-500 tabular-nums">{count}</span>
                <div
                  className={`w-full max-w-[48px] rounded-t border-t-2 transition-all duration-500 ${barColor}`}
                  style={{ height: `${barPx}px` }}
                  title={`${label}: ${count}`}
                />
                <span
                  className="text-[9px] font-mono text-gray-500 truncate w-full text-center"
                  title={label}
                >
                  {String(label).replace('-attack', '').replace('-attempt', '').slice(0, 8)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ThreatChart({ stats: statsProp, onRefresh, embedded = false, refreshKey = 0 }) {
  const [stats, setStats] = useState({ byType: {}, bySeverity: {}, timeline: [], total: 0 });

  const fetchStats = () =>
    getThreatStats()
      .then((s) => {
        setStats(s);
        onRefresh?.(s);
      })
      .catch(() => {});

  useEffect(() => {
    fetchStats();
    const onUpdate = () => fetchStats();
    socket.on('threat:detected', onUpdate);
    return () => socket.off('threat:detected', onUpdate);
  }, [refreshKey]);

  useEffect(() => {
    if (statsProp) setStats((prev) => ({ ...prev, ...statsProp }));
  }, [statsProp]);

  const merged = { ...stats, ...statsProp };

  const byType = Object.entries(merged.byType || {})
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  const bySeverity = Object.entries(merged.bySeverity || {})
    .filter(([, count]) => count > 0)
    .sort((a, b) => {
      const order = { critical: 4, high: 3, medium: 2, low: 1 };
      return (order[b[0]] || 0) - (order[a[0]] || 0);
    });

  const timeline = (merged.timeline || []).slice(-12);
  const timelineData = timeline.map((t) => {
    const hour = t.time
      ? new Date(t.time).toLocaleTimeString('en-US', { hour: '2-digit', hour12: false })
      : '?';
    return [hour, t.count];
  });

  return (
    <div className="flex flex-col">
      {!embedded && (
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-mono tracking-widest text-gray-400 uppercase">Threat Analytics</h2>
          <span className="text-[10px] font-mono text-gray-600">{merged.total ?? 0} total</span>
        </div>
      )}
      {embedded && (
        <p className="text-xs text-gray-600 mb-3">{merged.total ?? 0} threats recorded in total</p>
      )}

      <BarSection
        title="By attack type"
        data={byType}
        emptyLabel="No data — use Attack Simulation below"
        accent="red"
      />
      <BarSection
        title="By severity"
        data={bySeverity}
        emptyLabel="No severity breakdown yet"
        accent="cyan"
      />
      <BarSection
        title="Last 24 hours"
        data={timelineData}
        emptyLabel="No hourly events in last 24h"
        accent="red"
      />
    </div>
  );
}
