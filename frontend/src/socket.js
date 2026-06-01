/**
 * Socket.io client — authenticated relay to backend.
 * Server validates JWT and forwards encrypted blobs; never sees plaintext.
 */

import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { getAuthToken } from './services/api.js';
import { receiveMessage } from './services/messageService.js';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socket = null;
/** @type {((msg: object) => void) | null} */
let onMessageHandler = null;
/** @type {((flag: boolean) => void) | null} */
let onUnknownDeviceHandler = null;

export function getSocket() {
  return socket;
}

export function connectSocket({ onMessage, onUnknownDevice } = {}) {
  if (onMessage) onMessageHandler = onMessage;
  if (onUnknownDevice) onUnknownDeviceHandler = onUnknownDevice;

  const token = getAuthToken();
  if (!token) return null;

  if (socket?.connected) return socket;

  socket = io(SOCKET_URL, {
    auth: { token },
    autoConnect: true,
  });

  socket.on('connect', () => {
    console.log('[SecureChat] Socket connected — relay only, E2E in browser');
  });

  socket.on('connect_error', (err) => {
    toast.error(`Socket auth failed: ${err.message}`);
  });

  socket.on('message:new', async (payload) => {
    try {
      const decrypted = await receiveMessage(payload);
      onMessageHandler?.({
        id: payload.id,
        ...decrypted,
        own: false,
      });
    } catch (err) {
      toast.error(err.message);
    }
  });

  socket.on('threat:detected', (threat) => {
    const severityColors = {
      critical: '#ef4444',
      high: '#f97316',
      medium: '#eab308',
      low: '#22c55e',
    };
    toast(
      `🛡 THREAT: ${threat.type} (${threat.severity}) — ${threat.blocked ? 'BLOCKED' : 'logged'}`,
      {
        duration: 8000,
        style: {
          background: '#1c1917',
          color: severityColors[threat.severity] || '#22c55e',
          border: `1px solid ${severityColors[threat.severity] || '#166534'}`,
          fontFamily: 'monospace',
        },
      }
    );
  });

  socket.on('security:unknown-device', ({ fingerprint }) => {
    onUnknownDeviceHandler?.(true);
    toast('⚠ Unknown device login detected', {
      icon: '🔐',
      duration: 10000,
      style: { background: '#422006', color: '#fbbf24', border: '1px solid #d97706' },
    });
    console.warn('[SecureChat] Unknown device fingerprint:', fingerprint);
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  onMessageHandler = null;
  onUnknownDeviceHandler = null;
}

export function setMessageHandler(handler) {
  onMessageHandler = handler;
}
