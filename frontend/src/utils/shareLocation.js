import { getSocket } from '../socket.js';

/**
 * Send browser GPS location to server for the session map (with user permission).
 */
export function reportSessionLocation() {
  const socket = getSocket();
  if (!socket?.connected) return;

  if (!navigator.geolocation) {
    console.info('[SecureChat] Geolocation not supported in this browser.');
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      socket.emit('session:geo', {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        source: 'gps',
      });
    },
    () => {
      console.info('[SecureChat] Location permission denied — map may use IP or estimated position.');
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 120000 }
  );
}
