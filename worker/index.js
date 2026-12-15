// Cloudflare Worker entry: serves the built game and hands every WebSocket to the one Hub object.
import page from '../dist/tavern-secrets.html';
export { Hub } from './hub.js';

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.headers.get('Upgrade') === 'websocket') return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
    if (url.pathname === '/favicon.ico') return new Response(null, { status: 204 });
    if (url.pathname !== '/') return new Response(null, { status: 404 });
    return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  },
};
