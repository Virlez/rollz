import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import type { AddressInfo } from 'node:net';

// Real HTTP origin, not request interception: service workers can still handle
// an origin outage on engines whose browser-wide offline emulation prevents navigation.
export async function startControlledOrigin() {
  const root = resolve(process.cwd(), 'app');
  const mime: Record<string, string> = {
    '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
    '.wasm': 'application/wasm', '.css': 'text/css', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json',
  };
  let disconnected = false;
  let rejected = 0;
  const server = createServer(async (req, res) => {
    if (disconnected) {
      rejected += 1;
      req.socket.destroy();
      return;
    }
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    const filename = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!filename.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(filename);
      res.writeHead(200, { 'Content-Type': mime[extname(filename)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise<void>((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', done);
  });
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    disconnect() { disconnected = true; },
    rejectedRequests() { return rejected; },
    async close() {
      server.closeAllConnections();
      await new Promise<void>((done, fail) => server.close(error => error ? fail(error) : done()));
    },
  };
}
