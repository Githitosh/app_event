/* serve.mjs: www/ on this computer, to look at the app in a browser (npm run serve).

   Only this computer can ask (127.0.0.1). In a browser the phone's parts are stood in for by the
   browser's own (see src/app/native.mjs): good for looking at the screens, not for the phone's storage,
   share sheet or notifications.

     node scripts/serve.mjs [port] */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const www = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'www');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.map': 'application/json', '.png': 'image/png', '.gz': 'application/gzip', '.json': 'application/json' };
export function serve(port = 8000) {
  const server = createServer(async (req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(www, name.endsWith('/') ? name + 'index.html' : name);
    if (!file.startsWith(www)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch (e) { res.writeHead(404).end('not found'); }
  });
  return new Promise(done => server.listen(port, '127.0.0.1', () => done(server)));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2]) || 8000;
  await serve(port);
  console.log(`http://127.0.0.1:${port}/   (?demo=1 for the sample)`);
}
