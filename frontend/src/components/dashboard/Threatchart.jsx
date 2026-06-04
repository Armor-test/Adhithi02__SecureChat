import React, { useEffect, useState } from 'react';
import { getThreatStats } from '../../services/dashboardService';
import socket from '../../socket';

export default function ThreatChart() {
    const [stats, setStats] = useState({ byType: {} });

    const fetchStats = () => getThreatStats().then(setStats).catch(() => {});

    useEffect(() => {
        fetchStats();
        socket.on('threat:detected', fetchStats);
        return () => socket.off('threat:detected', fetchStats);
    }, []);

    const data = Object.entries(stats.byType || {})
        .filter(([_, count]) => count > 0)
        .sort((a, b) => b[1] - a[1]);

    const max = Math.max(...data.map(d => d[1]), 1);

    return (
        <div className="flex flex-col h-full">
            <h2 className="text-xs font-mono tracking-widest text-gray-400 uppercase mb-4">Threat Distribution</h2>
            <div className="flex-1 flex items-end gap-2 mt-auto pb-2">
                {data.length === 0 ? (
                    <div className="w-full text-center text-xs font-mono text-gray-600 mb-6">No threat data available</div>
                ) : (
                    data.slice(0, 6).map(([type, count]) => {
                        const height = Math.max((count / max) * 100, 4);
                        return (
                            <div key={type} className="flex-1 flex flex-col items-center gap-2 group relative">
                                {/* Tooltip */}
                                <div className="absolute -top-8 bg-gray-800 text-xs text-gray-200 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10 font-mono border border-gray-700">
                                    {type}: {count}
                                </div>
                                <div className="w-full bg-gray-800 rounded-t relative overflow-hidden flex-1 flex items-end">
                                    <div 
                                        className="w-full bg-red-900/60 border-t-2 border-red-500 transition-all duration-500 ease-out" 
                                        style={{ height: `${height}%` }}
                                    ></div>
                                </div>
                                <div className="text-[10px] font-mono text-gray-500 truncate w-full text-center" title={type}>
                                    {type.replace('-attack', '').replace('-attempt', '').slice(0, 8)}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}