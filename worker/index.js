// Cloudflare Worker entry: serves the built game and hands every WebSocket to the one Hub object.
import page from '../dist/tavern-secrets.html';
export { Hub } from './hub.js';

const SECURITY_HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'content-security-policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'strict-transport-security': 'max-age=31536000',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

// Other websites may not connect their visitors here. A page opened from a file sends "null".
function allowedOrigin(origin, host) {
  if (!origin || !/^https?:/.test(origin)) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.headers.get('Upgrade') === 'websocket') {
      if (!allowedOrigin(req.headers.get('Origin'), url.host)) return new Response(null, { status: 403 });
      return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
    }
    if (url.pathname === '/favicon.ico') return new Response(null, { status: 204 });
    if (url.pathname !== '/') return new Response(null, { status: 404 });
    return new Response(page, { headers: SECURITY_HEADERS });
  },
};
