import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../ui/', import.meta.url);
const types = { 'index.html': 'text/html', 'style.css': 'text/css', 'app.mjs': 'text/javascript', 'scene.mjs': 'text/javascript', 'capture.mjs': 'text/javascript', 'camera-input.mjs': 'text/javascript', 'icon.svg': 'image/svg+xml' };
const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const name = path === '/' ? 'index.html' : path.slice(1);
  if (!Object.hasOwn(types, name) || req.method !== 'GET') { res.writeHead(404); res.end(); return; }
  try { const bytes = await readFile(fileURLToPath(new URL(name, root))); res.writeHead(200, { 'Content-Type': types[name], 'Cache-Control': 'no-store' }); res.end(bytes); }
  catch { res.writeHead(500); res.end('Preview unavailable.'); }
});
server.listen(8890, '127.0.0.1', () => console.log('Quiet Current practice preview: http://127.0.0.1:8890'));
