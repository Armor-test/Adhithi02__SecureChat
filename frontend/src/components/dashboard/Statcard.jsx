import React from 'react';

const accentMap = {
    green: {
        border: 'border-green-800',
        text: 'text-green-400',
        glow: 'shadow-green-900/50',
        bg: 'bg-green-900/10',
        pulse: 'bg-green-400',
    },
    red: {
        border: 'border-red-800',
        text: 'text-red-400',
        glow: 'shadow-red-900/50',
        bg: 'bg-red-900/10',
        pulse: 'bg-red-400',
    },
    cyan: {
        border: 'border-cyan-800',
        text: 'text-cyan-400',
        glow: 'shadow-cyan-900/50',
        bg: 'bg-cyan-900/10',
        pulse: 'bg-cyan-400',
    },
    amber: {
        border: 'border-amber-800',
        text: 'text-amber-400',
        glow: 'shadow-amber-900/50',
        bg: 'bg-amber-900/10',
        pulse: 'bg-amber-400',
    },
};

export default function StatCard({ label, value, subtext, icon: Icon, accent = 'green', pulse = false }) {
    const c = accentMap[accent] || accentMap.green;

    return (
        <div
            className={`relative rounded-lg border ${c.border} ${c.bg} p-5 flex flex-col gap-2 shadow-lg ${c.glow} overflow-hidden`}
            style={{ backdropFilter: 'blur(4px)' }}
        >
            {/* Corner decoration */}
            <div className={`absolute top-0 right-0 w-16 h-16 opacity-5 rounded-bl-full ${c.bg}`} />

            <div className="flex items-center justify-between">
                <span className="text-xs font-mono tracking-widest text-gray-500 uppercase">{label}</span>
                {Icon && <Icon size={16} className={`${c.text} opacity-70`} />}
            </div>

            <div className={`text-3xl font-mono font-bold ${c.text} tracking-tight`}>
                {value}
            </div>

            {subtext && (
                <div className="text-xs font-mono text-gray-500 leading-relaxed">{subtext}</div>
            )}

            {pulse && (
                <div className="flex items-center gap-2 mt-1">
                    <span className="relative flex h-2 w-2">
                        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${c.pulse} opacity-60`} />
                        <span className={`relative inline-flex rounded-full h-2 w-2 ${c.pulse}`} />
                    </span>
                    <span className="text-xs font-mono text-gray-500">LIVE</span>
                </div>
            )}
        </div>
    );
}
