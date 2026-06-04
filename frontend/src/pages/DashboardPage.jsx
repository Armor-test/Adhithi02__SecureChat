import React, { useEffect, useState, useRef, useCallback } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import StatCard from '../components/dashboard/Statcard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { connectSocket } from '../socket.js';
import ThreatFeed from '../components/dashboard/Threatfeed.jsx';
import ThreatChart from '../components/dashboard/Threatchart.jsx';
import PacketLog from '../components/dashboard/Packetlog.jsx';
import AttackPanel from '../components/dashboard/Attackpanel.jsx';
import KeyExchangeViz from '../components/dashboard/Keyexchangeviz.jsx';
import SocPanel from '../components/dashboard/SocPanel.jsx';
import SessionMap from '../components/dashboard/SessionMap.jsx';
import SocGuide from '../components/dashboard/SocGuide.jsx';
import LivePacketTracer from '../components/LivePacketTracer.jsx';
import { getThreatStats, getActiveUsers, simulateDemoAll } from '../services/dashboardService';
import { reportSessionLocation } from '../utils/shareLocation.js';
import socket from '../socket';

let LucideShield = null;
let LucideUsers = null;
let LucideLock = null;
let LucideActivity = null;
try {
  const m = require('lucide-react');
  LucideShield = m.Shield;
  LucideUsers = m.Users;
  LucideLock = m.Lock;
  LucideActivity = m.Activity;
} catch {
  /* optional icons */
}

const TABS = [
  { id: 'overview', label: 'Overview', desc: 'Sessions & summary' },
  { id: 'threats', label: 'Threats', desc: 'Charts & alerts' },
  { id: 'traffic', label: 'Traffic', desc: 'Live packets' },
  { id: 'lab', label: 'Security lab', desc: 'Attack demos' },
];

function mergeSession(prev, u) {
  const i = prev.findIndex((x) => x.userId === u.userId);
  if (i >= 0) {
    const next = [...prev];
    next[i] = { ...next[i], ...u };
    return next;
  }
  return [...prev, u];
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState({ total: 0, byType: {}, blocked: 0, last24h: 0, timeline: [] });
  const [activeUsers, setActiveUsers] = useState([]);
  const [threatAlert, setThreatAlert] = useState(false);
  const [recentThreats, setRecentThreats] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const alertTimerRef = useRef(null);

  const refreshStats = useCallback(() => {
    return getThreatStats()
      .then((s) => {
        setStats(s);
        setLoadError(null);
        return s;
      })
      .catch((err) => {
        setLoadError('Cannot load SOC data — log in as admin and ensure the backend is running.');
        throw err;
      });
  }, []);

  const refreshUsers = useCallback(() => {
    return getActiveUsers()
      .then((users) => {
        setActiveUsers(users);
        return users;
      })
      .catch((err) => {
        throw err;
      });
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshStats(), refreshUsers()]);
      reportSessionLocation();
      setRefreshKey((k) => k + 1);
      toast.success('Dashboard refreshed', { duration: 2000 });
    } catch {
      toast.error('Refresh failed — are you logged in as admin?');
    } finally {
      setRefreshing(false);
    }
  }, [refreshStats, refreshUsers]);

  useEffect(() => {
    connectSocket({ role: 'admin' });
    reportSessionLocation();
  }, []);

  useEffect(() => {
    refreshStats();
    refreshUsers();
    const poll = setInterval(() => {
      refreshStats();
      refreshUsers();
    }, 15000);
    return () => clearInterval(poll);
  }, []);

  useEffect(() => {
    const onThreat = (threat) => {
      setStats((prev) => {
        const byType = { ...prev.byType };
        if (threat.type) byType[threat.type] = (byType[threat.type] || 0) + 1;
        return {
          ...prev,
          total: prev.total + 1,
          blocked: prev.blocked + (threat.blocked ? 1 : 0),
          last24h: prev.last24h + 1,
          byType,
        };
      });
      setRecentThreats((prev) => [threat, ...prev].slice(0, 6));
      setThreatAlert(true);
      clearTimeout(alertTimerRef.current);
      alertTimerRef.current = setTimeout(() => setThreatAlert(false), 8000);
    };

    const onSessionUpdate = (u) => {
      setActiveUsers((prev) => mergeSession(prev, u));
    };

    const onDisconnect = ({ userId }) => {
      setActiveUsers((prev) => prev.filter((x) => x.userId !== userId));
    };

    socket.on('threat:detected', onThreat);
    socket.on('user:connected', onSessionUpdate);
    socket.on('user:geo-updated', onSessionUpdate);
    socket.on('user:disconnected', onDisconnect);

    return () => {
      socket.off('threat:detected', onThreat);
      socket.off('user:connected', onSessionUpdate);
      socket.off('user:geo-updated', onSessionUpdate);
      socket.off('user:disconnected', onDisconnect);
      clearTimeout(alertTimerRef.current);
    };
  }, []);

  const blockRate = stats.total > 0 ? Math.round((stats.blocked / stats.total) * 100) : 0;

  async function loadDemoChartData() {
    setDemoLoading(true);
    try {
      await simulateDemoAll();
      refreshStats();
      setTab('threats');
    } catch {
      setLoadError('Demo failed — confirm you are logged in as admin.');
    } finally {
      setDemoLoading(false);
    }
  }

  function handleFullDemo() {
    refreshStats();
    setTab('threats');
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <Toaster position="top-right" />
      <header className="border-b border-gray-800 bg-gray-900/80 sticky top-0 z-20 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold text-gray-100">Security Dashboard</h1>
              <p className="text-sm text-gray-500">
                Signed in as <span className="text-green-500">{user?.username}</span> (admin)
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-xs px-3 py-1.5 rounded-full border ${
                  threatAlert
                    ? 'border-red-700 bg-red-950 text-red-400'
                    : 'border-green-800 bg-green-950 text-green-500'
                }`}
              >
                {threatAlert ? 'Threat detected' : 'All systems normal'}
              </span>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="text-xs px-3 py-1.5 rounded border border-gray-700 text-gray-400 hover:text-white disabled:opacity-50"
              >
                {refreshing ? 'Refreshing…' : 'Refresh'}
              </button>
              <button
                type="button"
                onClick={loadDemoChartData}
                disabled={demoLoading}
                className="text-xs px-3 py-1.5 rounded border border-cyan-800 text-cyan-500 hover:bg-cyan-950 disabled:opacity-50"
              >
                {demoLoading ? 'Running demo…' : 'Run full security demo'}
              </button>
            </div>
          </div>

          {recentThreats.length > 0 && (
            <div className="mt-3 space-y-1 max-h-28 overflow-y-auto custom-scroll">
              {recentThreats.slice(0, 3).map((t) => (
                <div
                  key={t.id || `${t.type}-${t.timestamp}`}
                  className="text-xs font-mono px-3 py-1.5 rounded border border-gray-800 bg-gray-900/80 flex flex-wrap gap-2 items-center"
                >
                  <span
                    className={
                      t.severity === 'critical'
                        ? 'text-red-400'
                        : t.severity === 'high'
                          ? 'text-orange-400'
                          : 'text-yellow-500'
                    }
                  >
                    {t.type?.replace(/-/g, ' ').toUpperCase()}
                  </span>
                  <span className="text-gray-500">{t.severity}</span>
                  {t.blocked && <span className="text-cyan-500">BLOCKED</span>}
                  {t.sourceIp && <span className="text-gray-600">from {t.sourceIp}</span>}
                </div>
              ))}
            </div>
          )}

          {loadError && (
            <p className="mt-2 text-sm text-amber-500 bg-amber-950/30 border border-amber-900 rounded px-3 py-2">
              {loadError}
            </p>
          )}

          <nav className="flex gap-1 mt-4 overflow-x-auto pb-1" aria-label="SOC sections">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex-shrink-0 px-4 py-2 rounded-lg text-left transition-colors ${
                  tab === t.id
                    ? 'bg-cyan-950 border border-cyan-800 text-cyan-300'
                    : 'bg-transparent border border-transparent text-gray-500 hover:text-gray-300 hover:bg-gray-900'
                }`}
              >
                <span className="block text-sm font-medium">{t.label}</span>
                <span className="block text-[10px] opacity-70">{t.desc}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        <SocGuide />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard label="Online now" value={activeUsers.length} icon={LucideUsers} accent="green" pulse />
          <StatCard
            label="Total threats"
            value={stats.total}
            icon={LucideActivity}
            accent="red"
            subtext={`${stats.last24h} in last 24 hours`}
          />
          <StatCard
            label="Blocked"
            value={stats.blocked}
            icon={LucideShield}
            accent="cyan"
            subtext={`${blockRate}% block rate`}
          />
          <StatCard
            label="Encryption"
            value="ON"
            icon={LucideLock}
            accent="green"
            subtext="E2E active on all chat"
            pulse
          />
        </div>

        {tab === 'overview' && (
          <SocPanel
            title="Global session map"
            subtitle="Live users at real GPS or IP coordinates"
            help="Open Chat in another browser, allow location when asked, and pins move to the correct place on the map."
          >
            <SessionMap users={activeUsers} />
          </SocPanel>
        )}

        {tab === 'threats' && (
          <div className="space-y-4">
            <SocPanel
              title="Threat analytics"
              subtitle="Breakdown of detected attack types and severity"
              help="Use Security lab → Run full crypto demo, or the header button Run full security demo."
            >
              <ThreatChart
                stats={stats}
                onRefresh={(s) => setStats(s)}
                embedded
                refreshKey={refreshKey}
              />
            </SocPanel>
            <SocPanel
              title="Alert feed"
              subtitle="Newest security events first"
              help="Each simulated attack appears here with severity and BLOCKED status when applicable."
            >
              <div className="h-[min(52vh,520px)] min-h-[360px] flex flex-col">
                <ThreatFeed embedded refreshKey={refreshKey} />
              </div>
            </SocPanel>
          </div>
        )}

        {tab === 'traffic' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SocPanel
              title="Packet tracer"
              subtitle="Animated view of encrypted messages in transit"
              help="Send a chat message while logged in as another user — you will see a packet move across the wire."
            >
              <LivePacketTracer />
            </SocPanel>
            <SocPanel
              title="Packet log"
              subtitle="Recent ciphertext previews (server never sees plaintext)"
            >
              <div className="h-48">
                <PacketLog embedded />
              </div>
            </SocPanel>
            <div className="lg:col-span-2">
              <SocPanel
                title="Encryption pipeline"
                subtitle="How a message is protected before it leaves the browser"
              >
                <KeyExchangeViz embedded />
              </SocPanel>
            </div>
          </div>
        )}

        {tab === 'lab' && (
          <SocPanel
            title="Attack simulation"
            subtitle="Six cryptography-backed scenarios for your project demo"
            help="Run the full demo to fire all six attacks at once, then open Threats to show charts and the feed."
          >
            <AttackPanel onSimulated={() => refreshStats()} onRunFullDemo={handleFullDemo} />
          </SocPanel>
        )}
      </main>
    </div>
  );
}
