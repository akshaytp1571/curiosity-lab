import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.dirname(fileURLToPath(import.meta.url));
const portText = (process.env.LAB_PORT || '4173').trim();
const port = Number(portText);
if (!/^\d+$/.test(portText) || !Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('LAB_PORT must be an integer between 0 and 65535.');
  process.exitCode = 1;
} else {
  const server = http.createServer(async (req, res) => {
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return; }
    let route;
    try { route = new URL(req.url, 'http://localhost').pathname; }
    catch { res.writeHead(400); res.end('Bad request'); return; }
    if (route === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    if (!['/', '/index.html'].includes(route)) { res.writeHead(404); res.end('Not found'); return; }
    try {
      const html = await readFile(path.join(root, 'index.html'));
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      res.end(req.method === 'HEAD' ? undefined : html);
    } catch { res.writeHead(500); res.end('Run node build.mjs first.'); }
  });
  server.on('error', error => {
    console.error('Could not start Curiosity Lab: ' + error.message);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => {
    const address = server.address();
    console.log('Curiosity Lab: http://127.0.0.1:' + address.port);
  });
}
