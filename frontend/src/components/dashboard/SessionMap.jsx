import React, { useMemo, useState } from 'react';
import { enrichSession } from '../../utils/sessionMap.js';
import { reportSessionLocation } from '../../utils/shareLocation.js';

const MAP_SRC = '/world-map.svg';

const GEO_LABELS = {
  gps: 'GPS (browser)',
  ip: 'IP geolocation',
  estimate: 'Estimated (no location yet)',
};

function fmtCoord(lat, lng) {
  const la = parseFloat(lat);
  const lo = parseFloat(lng);
  if (Number.isNaN(la) || Number.isNaN(lo)) return '';
  const latStr = la >= 0 ? `${Math.abs(la).toFixed(2)}°N` : `${Math.abs(la).toFixed(2)}°S`;
  const lngStr = lo >= 0 ? `${Math.abs(lo).toFixed(2)}°E` : `${Math.abs(lo).toFixed(2)}°W`;
  return `${latStr} · ${lngStr}`;
}

function MapMarker({ session, active, onEnter, onLeave }) {
  return (
    <button
      type="button"
      className="absolute z-10 -translate-x-1/2 -translate-y-full group focus:outline-none"
      style={{ left: `${session.map.x}%`, top: `${session.map.y}%` }}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onFocus={onEnter}
      onBlur={onLeave}
      aria-label={`${session.username} in ${session.map.region}`}
    >
      <span
        className={`absolute left-1/2 top-full -translate-x-1/2 w-0 h-0 border-l-[5px] border-r-[5px] border-t-[7px] border-l-transparent border-r-transparent ${
          active ? 'border-t-green-400' : 'border-t-green-600'
        }`}
      />
      <span className="relative flex">
        {active && (
          <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-40 animate-ping" />
        )}
        <span
          className={`relative inline-flex rounded-full h-3.5 w-3.5 border-2 shadow-lg ${
            active
              ? 'bg-green-400 border-white shadow-green-400/60 scale-125'
              : 'bg-green-500 border-green-200 shadow-green-900/80'
          }`}
        />
      </span>
      <span
        className={`pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded text-[10px] font-medium whitespace-nowrap transition-opacity ${
          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        } bg-gray-900 border border-green-800 text-green-300`}
      >
        {session.username}
      </span>
    </button>
  );
}

export default function SessionMap({ users = [] }) {
  const [hovered, setHovered] = useState(null);
  const sessions = useMemo(() => users.map(enrichSession), [users]);

  return (
    <div className="flex flex-col xl:flex-row gap-5">
      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <button
            type="button"
            onClick={() => reportSessionLocation()}
            className="text-xs px-3 py-1.5 rounded border border-green-800 text-green-400 hover:bg-green-950/50"
          >
            Update my location on map
          </button>
          <span className="text-[10px] text-gray-600">
            Allow browser location when prompted — pins use GPS or IP, not random placement.
          </span>
        </div>

        <div className="relative rounded-xl overflow-hidden border border-gray-700/80 shadow-inner aspect-[2/1] min-h-[220px] bg-[#0c1929]">
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(180deg, #0a1628 0%, #0f2847 50%, #0a1628 100%)',
            }}
          />

          <img
            src={MAP_SRC}
            alt="World map"
            className="absolute inset-0 w-full h-full object-cover opacity-80"
            style={{
              filter: 'brightness(0.35) contrast(1.2) saturate(0.5) sepia(0.25) hue-rotate(185deg)',
            }}
          />

          <div
            className="absolute inset-0 pointer-events-none opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(rgba(34,211,238,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.15) 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />

          <div className="absolute left-0 right-0 top-1/2 h-px bg-cyan-900/40 pointer-events-none" />
          <div className="absolute top-0 bottom-0 left-1/2 w-px bg-cyan-900/40 pointer-events-none" />

          {sessions.map((s) => (
            <MapMarker
              key={s.userId}
              session={s}
              active={hovered?.userId === s.userId}
              onEnter={() => setHovered(s)}
              onLeave={() => setHovered(null)}
            />
          ))}

          {sessions.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 z-20">
              <p className="text-sm text-gray-400 text-center px-8 max-w-sm leading-relaxed">
                No active sessions on the map.
                <br />
                <span className="text-xs text-gray-500 mt-2 block">
                  Open <strong className="text-gray-300">Chat</strong> in another browser and allow
                  location — a pin appears at the real coordinates.
                </span>
              </p>
            </div>
          )}

          <span className="absolute left-2 top-2 text-[9px] font-mono text-cyan-800/80 pointer-events-none">
            GLOBAL SESSION MAP
          </span>
          <span className="absolute right-2 bottom-2 text-[9px] font-mono text-gray-600 pointer-events-none">
            Live GPS / IP · equirectangular
          </span>
        </div>

        <p className="text-[11px] text-gray-600 mt-2 leading-relaxed">
          Pins use <strong className="text-gray-500">browser GPS</strong> when permitted, otherwise{' '}
          <strong className="text-gray-500">public IP geolocation</strong>. On localhost, click
          &quot;Update my location&quot; and allow the browser prompt.
        </p>
      </div>

      <div className="xl:w-72 shrink-0">
        <h3 className="text-sm font-medium text-gray-200 mb-1">Active sessions</h3>
        <p className="text-xs text-gray-500 mb-3">
          {sessions.length} user{sessions.length !== 1 ? 's' : ''} connected
        </p>

        <ul className="space-y-2 max-h-[240px] overflow-y-auto custom-scroll">
          {sessions.length === 0 ? (
            <li className="text-sm text-gray-600 py-6 text-center border border-dashed border-gray-800 rounded-lg">
              Waiting for connections…
            </li>
          ) : (
            sessions.map((s) => (
              <li
                key={s.userId}
                onMouseEnter={() => setHovered(s)}
                onMouseLeave={() => setHovered(null)}
                className={`rounded-lg border p-3 cursor-default transition-all ${
                  hovered?.userId === s.userId
                    ? 'border-green-600 bg-green-950/40 shadow-sm shadow-green-900/30'
                    : 'border-gray-800 bg-gray-900/60'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
                  <p className="font-medium text-green-400 text-sm truncate">{s.username}</p>
                </div>
                <p className="text-xs text-gray-500 mt-1.5 pl-4">{s.map.region}</p>
                <p className="text-[10px] text-gray-600 font-mono pl-4 mt-0.5">
                  {s.map.coordLabel || fmtCoord(s.map.lat, s.map.lng)}
                </p>
                <p className="text-[10px] text-cyan-800 pl-4 mt-0.5">
                  {GEO_LABELS[s.map.geoSource] || s.map.geoSource}
                </p>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
