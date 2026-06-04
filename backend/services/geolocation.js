const http = require('http');

function getClientIp(socket) {
  const forwarded = socket.handshake?.headers?.['x-forwarded-for'];
  if (forwarded) {
    return String(foredwarded).split(',')[0].trim();
  }

  let ip = socket.handshake?.address || socket.request?.socket?.remoteAddress || '';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return ip;
}

function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('172.')) return true;
  return false;
}

/**
 * Free IP geolocation (ip-api.com). Returns null for private/local IPs.
 */
function lookupIp(ip) {
  return new Promise((resolve) => {
    if (isPrivateIp(ip)) {
      return resolve(null);
    }

    const url = `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,message,country,city,lat,lon`;

    const req = http.get(url, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const data = JSON.parse(body);
          if (data.status === 'success' && data.lat != null && data.lon != null) {
            resolve({
              lat: data.lat,
              lng: data.lon,
              city: data.city || '',
              country: data.country || '',
              geoSource: 'ip',
            });
          } else {
            resolve(null);
          }
        } catch {
          resolve(null);
        }
      });
    });

    req.on('error', () => resolve(null));
    req.setTimeout(4000, () => {
      req.destroy();
      resolve(null);
    });
  });
}

function buildGeoPayload(geo) {
  if (!geo || geo.lat == null || geo.lng == null) return {};
  return {
    lat: geo.lat,
    lng: geo.lng,
    city: geo.city || '',
    country: geo.country || '',
    geoSource: geo.geoSource || 'ip',
    region: [geo.city, geo.country].filter(Boolean).join(', ') || 'Unknown',
  };
}

module.exports = {
  getClientIp,
  isPrivateIp,
  lookupIp,
  buildGeoPayload,
};
