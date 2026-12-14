import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url)),read=f=>readFileSync(join(root,f),'utf8');
// Some hosts (for example the embedded preview browser in a desktop app) refuse every service worker script with
// "An unknown error occurred when fetching the script.", even for a script that fetches fine. The page must treat
// registration as optional: after load, errors swallowed, and the worker must stay a do-nothing install helper.
test('service worker registration is optional: after load, and a failure is swallowed',()=>{
 const src=read('src/services/pwa.service.jsx');
 assert.match(src,/'serviceWorker' in navigator/);
 assert.match(src,/addEventListener\('load'/);
 assert.match(src,/register\('\/sw\.js'\)\.catch\(/);
});
test('embedded app browsers that refuse every worker script are skipped, so the console stays clean',async()=>{
 const src=read('src/services/pwa.service.jsx');
 assert.match(src,/refusesServiceWorkers\(navigator\.userAgent\)/);
 const {refusesServiceWorkers}=await import('../src/services/pwa.service.jsx');
 assert.equal(refusesServiceWorkers('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Claude/19.9903.1 Chrome/156.0.8078.129 Safari/537.36'),true);
 assert.equal(refusesServiceWorkers('Mozilla/5.0 Electron/30.0.0 Safari/537.36'),true);
 assert.equal(refusesServiceWorkers('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'),false);
});
test('the worker answers no request and caches nothing, so a failed or stale worker can never serve old pages',()=>{
 const sw=read('src/sw.js').split('\n').filter(l=>!l.startsWith('//')).join('\n');
 assert.doesNotMatch(sw,/caches\.|respondWith|importScripts|fetch\(/);
 assert.match(sw,/skipWaiting/);assert.match(sw,/clients\.claim/);
});
test('/sw.js is revalidated every time and served as JavaScript, in the production headers and the preview server',()=>{
 const yaml=read('render.yaml');
 assert.match(yaml,/- path: \/sw\.js\s+name: Cache-Control\s+value: no-cache/);
 const server=read('server.mjs');
 assert.match(server,/'\.js':'text\/javascript/);
 assert.match(server,/startsWith\('\/static\/'\)\?'public, max-age=31536000, immutable':'no-cache'/);
});
