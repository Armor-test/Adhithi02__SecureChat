import React, { useEffect, useState, useRef } from 'react';
import StatCard from '../components/dashboard/StatCard';
import ThreatFeed from '../components/dashboard/ThreatFeed';
import ThreatChart from '../components/dashboard/ThreatChart';
import ActiveUsers from '../components/dashboard/ActiveUsers';
import PacketLog from '../components/dashboard/PacketLog';
import AttackPanel from '../components/dashboard/AttackPanel';
import KeyExchangeViz from '../components/dashboard/KeyExchangeViz';
import { getThreatStats, getActiveUsers } from '../services/dashboardService';
import socket from '../socket';

// Safely try to import lucide-react icons
let LucideShield = null, LucideUsers = null, LucideLock = null, LucideActivity = null;
try {
    // eslint-disable-next-line no-undef
    const m = require('lucide-react');
    LucideShield = m.Shield;
    LucideUsers = m.Users;
    LucideLock = m.Lock;
    LucideActivity = m.Activity;
} catch {
    // lucide-react not available — icons simply won't render
}

export default function DashboardPage({ onNavigate }) {
    const [stats, setStats] = useState({ total: 0, byType: {}, blocked: 0, last24h: 0 });
    const [activeUsers, setActiveUsers] = useState([]);
    const [threatAlert, setThreatAlert] = useState(false);
    const alertTimerRef = useRef(null);

    useEffect(() => {
        getThreatStats().then(setStats).catch(() => { });
        getActiveUsers().then(setActiveUsers).catch(() => { });
    }, []);

    useEffect(() => {
        const onThreat = (threat) => {
            setStats(prev => ({
                ...prev,
                total: prev.total + 1,
                blocked: prev.blocked + (threat.blocked ? 1 : 0),
                last24h: prev.last24h + 1,
            }));
            setThreatAlert(true);
            clearTimeout(alertTimerRef.current);
            alertTimerRef.current = setTimeout(() => setThreatAlert(false), 5000);
        };
        const onConnect = (user) => {
            setActiveUsers(prev =>
                prev.find(u => u.userId === user.userId) ? prev : [...prev, user]
            );
        };
        const onDisconnect = ({ userId }) => {
            setActiveUsers(prev => prev.filter(u => u.userId !== userId));
        };

        socket.on('threat:detected', onThreat);
        socket.on('user:connected', onConnect);
        socket.on('user:disconnected', onDisconnect);
        return () => {
            socket.off('threat:detected', onThreat);
            socket.off('user:connected', onConnect);
            socket.off('user:disconnected', onDisconnect);
            clearTimeout(alertTimerRef.current);
        };
    }, []);

    const blockRate = stats.total > 0
        ? Math.round((stats.blocked / stats.total) * 100)
        : 0;

    return (
        <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col">
            {/* Scanline overlay */}
            <div
                className="pointer-events-none fixed inset-0 z-0 opacity-[0.015]"
                style={{
                    backgroundImage:
                        'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,255,60,0.4) 3px, transparent 3px)',
                    backgroundSize: '100% 4px',
                }}
            />

            {/* Header */}
            <header className="relative z-10 border-b border-gray-800 bg-black/70 px-6 py-4">
                <div className="max-w-screen-2xl mx-auto flex items-start justify-between gap-4 flex-wrap">
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                            </span>
                            <h1 className="text-lg font-mono font-bold tracking-widest text-green-400 uppercase">
                                SecureChat SOC Command Center
                            </h1>
                        </div>
                        <p className="text-xs font-mono text-gray-500 pl-5">
                            Real-time encrypted communication monitoring and threat intelligence
                        </p>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                        {/* Status badge */}
                        <div
                            className={`flex items-center gap-2 px-3 py-1.5 rounded border font-mono text-xs tracking-wider transition-all duration-500 ${threatAlert
                                    ? 'border-red-700 bg-red-900/30 text-red-400'
                                    : 'border-green-800 bg-green-900/20 text-green-400'
                                }`}
                        >
                            <span
                                className={`w-1.5 h-1.5 rounded-full ${threatAlert ? 'bg-red-400 animate-ping' : 'bg-green-400 animate-pulse'
                                    }`}
                            />
                            {threatAlert ? '⚠ THREAT DETECTED' : '✓ SYSTEM SECURE'}
                        </div>

                        {/* Navigation */}
                        {onNavigate && (
                            <div className="flex gap-2">
                                <button
                                    onClick={() => onNavigate('chat')}
                                    className="border border-gray-700 text-gray-400 hover:text-gray-200 hover:border-gray-500 px-3 py-1.5 rounded text-xs font-mono tracking-wider transition-all"
                                >
                                    [ CHAT ]
                                </button>
                                <button
                                    onClick={() => onNavigate('logout')}
                                    className="border border-gray-700 text-gray-500 hover:text-red-400 hover:border-red-800 px-3 py-1.5 rounded text-xs font-mono tracking-wider transition-all"
                                >
                                    [ LOGOUT ]
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="relative z-10 flex-1 max-w-screen-2xl mx-auto w-full px-4 py-5 space-y-5">

                {/* Stat cards row */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard
                        label="Active Users"
                        value={activeUsers.length}
                        icon={LucideUsers}
                        accent="green"
                        pulse
                    />
                    <StatCard
                        label="Threats Detected"
                        value={stats.total}
                        icon={LucideActivity}
                        accent="red"
                        subtext={`${stats.last24h} in last 24h`}
                    />
                    <StatCard
                        label="Attacks Blocked"
                        value={stats.blocked}
                        icon={LucideShield}
                        accent="cyan"
                        subtext={`${blockRate}% block rate`}
                    />
                    <StatCard
                        label="Encryption Status"
                        value="ACTIVE"
                        icon={LucideLock}
                        accent="green"
                        subtext="AES-256-GCM / RSA-OAEP / ECDSA"
                        pulse
                    />
                </div>

                {/* Main 3-col grid */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                    {/* Left: chart + packet log */}
                    <div className="flex flex-col gap-4">
                        <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-4 h-56">
                            <ThreatChart />
                        </div>
                        <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-4 h-56">
                            <PacketLog />
                        </div>
                    </div>

                    {/* Center: threat feed */}
                    <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-4" style={{ minHeight: 460 }}>
                        <ThreatFeed />
                    </div>

                    {/* Right: active users */}
                    <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-4" style={{ minHeight: 460 }}>
                        <ActiveUsers />
                    </div>
                </div>

                {/* Bottom 2-col grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-4" style={{ minHeight: 300 }}>
                        <AttackPanel />
                    </div>
                    <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-4" style={{ minHeight: 300 }}>
                        <KeyExchangeViz />
                    </div>
                </div>

            </main>

            <footer className="relative z-10 border-t border-gray-900 py-2 px-6 text-center">
                <span className="text-xs font-mono text-gray-700">
                    SECURECHAT · END-TO-END ENCRYPTED · SOC MONITORING v1.0
                </span>
            </footer>
        </div>
    );
}