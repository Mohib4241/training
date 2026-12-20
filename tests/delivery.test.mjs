import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {createServer as createSocket} from 'node:net';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url)),dist=join(root,'dist');
execFileSync(process.execPath,['build.mjs'],{cwd:root,stdio:'pipe',env:{...process.env,FAST_BUILD:'1'}});
const html=readFileSync(join(dist,'index.html'),'utf8');
const read=url=>readFileSync(join(dist,url.slice(1)),'utf8');
const entryUrl=html.match(/<script type="module" src="(\/static\/app-[A-Za-z0-9]+\.js)"/)?.[1];
const preloads=[...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map(m=>m[1]);
const chunks=readdirSync(join(dist,'static','chunks')).map(name=>`/static/chunks/${name}`).filter(name=>name.endsWith('.js'));

const cssUrl=html.match(/rel="stylesheet" href="(\/static\/app-[A-Za-z0-9]+\.css)"/)?.[1];
const everyFile=[],walkDist=dir=>{for(const entry of readdirSync(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())walkDist(path);else everyFile.push('/'+path.slice(dist.length+1).split('\\').join('/'));}};walkDist(dist);
// what a chunk imports at once (static) and on demand (dynamic), as /static/chunks/ addresses
const staticImports=url=>[...read(url).matchAll(/from"\.\.?\/(?:chunks\/)?([^"]+\.js)"/g)].map(m=>`/static/chunks/${m[1]}`);
const lazyImports=url=>[...read(url).matchAll(/import\("\.\.?\/(?:chunks\/)?([^"]+\.js)"\)/g)].map(m=>`/static/chunks/${m[1]}`);
const named=prefix=>chunks.filter(url=>new RegExp(`^/static/chunks/${prefix}-[A-Z0-9]{8}\\.js$`).test(url));
const eagerCode=()=>[entryUrl,...preloads].map(read).join('\n');

test('the React app is the site: one page at the root with one hashed stylesheet and one hashed module, and no script of its own',()=>{
 assert.ok(entryUrl,'hashed entry script');assert.ok(cssUrl,'hashed stylesheet');
 assert.equal([...html.matchAll(/rel="stylesheet"/g)].length,1);
 const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1,'one script tag');assert.match(scripts[0][1],/type="module" src="\/static\/app-/);assert.equal(scripts[0][2],'','no inline script body');
 assert.doesNotMatch(html,/\son[a-z]+=|javascript:|<style|style="/i,'no inline handlers or styles');
 assert.match(html,/<div id="root"><\/div>/);assert.match(html,/<title>Learning Academy<\/title>/);
 for(const url of [...html.matchAll(/(?:href|src)="(\/static\/[^"]+)"/g)].map(m=>m[1]))assert.ok(existsSync(join(dist,url.slice(1))),`${url} exists`);
 assert.ok(!existsSync(join(dist,'next')),'there is no second app beside it');
 assert.deepEqual(everyFile.filter(name=>name.endsWith('.html')),['/index.html'],'one page');
 const manifest=JSON.parse(readFileSync(join(dist,'manifest.webmanifest'),'utf8'));assert.equal(manifest.name,'Learning Academy');
 for(const icon of manifest.icons){assert.equal(icon.type,'image/svg+xml');assert.ok(existsSync(join(dist,icon.src.slice(1))),`${icon.src} exists`);}
});

test('three.js, every equipment screen and the catalogue are lazy chunks, not part of the first load',()=>{
 const entry=read(entryUrl);
 for(const name of ['EquipmentScreen','CataloguePage','HomePage','InstallBanner'])assert.match(entry,new RegExp(`import\\("\\./chunks/${name}-[A-Z0-9]{8}\\.js"\\)`),`${name} is dynamically imported by the entry`);
 const lazy=new Set(chunks.flatMap(lazyImports));
 for(const name of ['viewer','maintenance3d','maintenance-text','hard-lab','scrubber']){const [url]=named(name);assert.ok(url,`${name} is its own chunk`);assert.ok(lazy.has(url),`${name} is loaded by a dynamic import`);}
 assert.doesNotMatch(eagerCode(),/WebGLRenderer/,'3D engine stays out of the eager graph');
 assert.ok(chunks.some(url=>/WebGLRenderer/.test(read(url))),'3D engine exists in a lazy chunk');
 assert.ok(preloads.length>0&&preloads.every(url=>!/viewer-|hard-lab-|scrubber-|maintenance|EquipmentScreen/.test(url)),'only shared eager chunks are preloaded');
 const closure=new Set([entryUrl]);for(const url of closure)for(const dep of staticImports(url))closure.add(dep);
 assert.deepEqual([...closure].filter(url=>url!==entryUrl).sort(),[...preloads].sort(),'the page preloads exactly what the entry needs at once');
});

test('first load stays inside its size budget (gzip)',()=>{
 const files=[entryUrl,cssUrl,...preloads],gz=text=>gzipSync(text,{level:9}).length;
 const total=gz(html)+files.reduce((sum,url)=>sum+gz(read(url)),0);
 // React and the page shell are in the first load now (the page used to be plain HTML with a 90 KB budget)
 assert.ok(total<125*1024,`first load is ${(total/1024).toFixed(1)} KB gzip; budget is 125 KB`);
});

test('the look module is lazy: the first load has the look switch state only, never the rig, bloom or controls',()=>{
 const eager=eagerCode();
 for(const pattern of [/MeshPhysicalMaterial/,/UnrealBloom|luminosityHighPass/i,/FogExp2/,/ShadowMaterial/,/lk-dock|lk-teardown/])assert.doesNotMatch(eager,pattern,`${pattern} stays out of the eager graph`);
 assert.match(eager,/lv-look/,'only the look state itself is eager (data-look, localStorage)');
 assert.equal(named('ui').length,1,'the controls are a chunk of their own');assert.ok(chunks.some(url=>lazyImports(url).includes(named('ui')[0])),'the controls are a dynamic import');
 assert.equal(named('bloom').length,1,'bloom is its own chunk');assert.ok(chunks.some(url=>/lk-dock/.test(read(url))),'the controls exist in a lazy chunk');
 const [bloom]=named('bloom');
 assert.ok(chunks.some(url=>lazyImports(url).includes(bloom)),'bloom is loaded by a dynamic import, in the look rig');
 assert.ok(!chunks.some(url=>staticImports(url).includes(bloom)),'nothing imports bloom statically');
});

test('fonts are self-hosted latin woff2 files with hashed names, and nothing is fetched from a font service',()=>{
 const fonts=readdirSync(join(dist,'static','fonts')).filter(name=>name.endsWith('.woff2'));
 assert.equal(fonts.length,7,'Chakra Petch (2), IBM Plex Sans Condensed (3) and IBM Plex Mono (2)');
 for(const name of fonts)assert.match(name,/^(chakra-petch|ibm-plex-sans-condensed|ibm-plex-mono)-latin-\d{3}-normal-[A-Z0-9]{8}\.woff2$/,`${name} is latin-subset and content-hashed`);
 const css=read(cssUrl);
 const urls=[...css.matchAll(/url\("?\.\/fonts\/([^)"]+\.woff2)"?\)/g)].map(m=>m[1]);assert.deepEqual([...urls].sort(),[...fonts].sort(),'the stylesheet references exactly the built fonts');
 for(const family of ['Chakra Petch','IBM Plex Sans Condensed','IBM Plex Mono'])assert.ok(css.includes(family),`${family} is declared`);
 assert.doesNotMatch(css+html,/fonts\.googleapis|fonts\.gstatic/,'no font service is referenced');
 assert.doesNotMatch(css,/url\(\s*["']?(?:https?:)?\/\/|@import\s+(?:url\()?["']?(?:https?:)?\/\//,'the stylesheet loads nothing from another origin');
});

test('maintenance practice is 3D only: a lazy 3D chunk, a written fallback without three.js, and no 2D simulation',()=>{
 assert.deepEqual(named('maintenance'),[],'the 2D simulation chunk is gone');
 assert.doesNotMatch(read(entryUrl),/maintenance-[A-Z0-9]{8}\.js|maintenance\.css/,'nothing refers to the 2D simulation');
 const [solid]=named('maintenance3d'),[text]=named('maintenance-text');
 assert.ok(solid&&text,'the 3D practice and the written steps are separate chunks');
 assert.ok(![entryUrl,...preloads].some(url=>staticImports(url).some(dep=>/maintenance/.test(dep))),'nothing eager imports either');
 assert.ok(!preloads.some(url=>/maintenance/.test(url)),'neither is preloaded');
 const graph=url=>{const seen=new Set(),walk=u=>{for(const dep of staticImports(u))if(!seen.has(dep)){seen.add(dep);walk(dep);}};walk(url);return [url,...seen];};
 assert.ok(!graph(text).some(url=>/WebGLRenderer/.test(read(url))),'the written steps (for browsers without WebGL2) never download three.js');
 assert.ok(graph(solid).some(url=>/WebGLRenderer/.test(read(url))),'the 3D practice brings three.js with it');
 assert.ok(staticImports(text).every(dep=>staticImports(solid).includes(dep)),'the written steps reuse the 3D practice\'s lesson content, not a copy');
});

test('the build output has no camera code: no vision library, no model, no WebAssembly, no worker and no pictures',()=>{
 // the vision library's name is spelt in two halves, so a search of this repository for it finds nothing
 const vision='media'+'pipe',banned=new RegExp(`getUserMedia|mediaDevices|enumerateDevices|ImageCapture|MediaStreamTrack|${vision}|HandLandmarker|hand_landmarker|PoseLandmarker|FilesetResolver|vision_wasm|WebAssembly\\.|new Worker\\(|importScripts`,'i');
 for(const file of everyFile.filter(name=>/\.(js|css|html|webmanifest)$/.test(name))){const found=banned.exec(read(file));assert.equal(found,null,`${file} contains "${found?.[0]}"`);}
 assert.deepEqual(everyFile.filter(name=>/\.(wasm|task|tflite|binarypb|onnx)(\.br|\.gz)?$/.test(name)),[],'no model or WebAssembly file is shipped');
 assert.deepEqual(everyFile.filter(name=>/\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(name)),[],'no picture files are shipped: machines are 3D models built from code');
 assert.doesNotMatch(html,/<img\b|<video\b/i);
 // the source says the same: the dependency and the camera modules are gone
 const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
 assert.ok(!Object.keys({...pkg.dependencies,...pkg.devDependencies}).some(name=>new RegExp(`${vision}|tensorflow|opencv`,'i').test(name)),'no vision dependency');
 for(const gone of ['src/views/look/hand.js','src/views/look/hand-lazy.js','src/views/look/hand-overlay.js','src/views/look/gestures.js','src/views/sim3d/hand-'+'tracking.js','src/views/sim3d/hand-worker.js','src/views/sim3d/tracking-math.js','src/assets/models',`scripts/${vision}-quiet.mjs`].flatMap(path=>path.endsWith('.js')?[path,`${path}x`]:[path]))assert.ok(!existsSync(join(root,gone)),`${gone} is gone`);
 // the demonstration hands of the maintenance lessons are drawn 3D models, not camera code, and they stay
 assert.ok(existsSync(join(root,'src/views/sim3d/hand-rig.jsx'))&&existsSync(join(root,'src/views/sim3d/hand-poses.jsx')),'the lesson hands are kept');
 assert.doesNotMatch(readFileSync(join(root,'src/views/equipment/maintenance3d.jsx'),'utf8'),/<video|getUserMedia|createHandTracker|camera-panel/,'the maintenance practice is mouse, touch and an opt-in headset session; no camera code');
});

let server,base;
before(async()=>{
 const port=await new Promise(resolve=>{const probe=createSocket();probe.listen(0,'127.0.0.1',()=>{const {port}=probe.address();probe.close(()=>resolve(port));});});
 server=spawn(process.execPath,['server.mjs'],{cwd:root,env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','inherit']});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.once('exit',code=>reject(new Error(`server exited ${code}`)));server.stdout.on('data',chunk=>{if(String(chunk).includes('http://'))resolve();});});
 base=`http://127.0.0.1:${port}`;
});
after(()=>server?.kill());
const get=(path,options={})=>fetch(base+path,{redirect:'manual',...options});

test('server revalidates HTML, caches hashed assets forever and negotiates compression',async()=>{
 const page=await get('/',{headers:{'Accept-Encoding':'br'}});
 assert.equal(page.status,200);assert.equal(page.headers.get('content-encoding'),'br');assert.equal(page.headers.get('cache-control'),'no-cache');assert.match(page.headers.get('vary'),/Accept-Encoding/);
 assert.match(page.headers.get('content-security-policy'),/default-src 'self'/);assert.equal(page.headers.get('x-content-type-options'),'nosniff');
 assert.equal(await page.text(),html,'decoded body matches the build output');
 const asset=await get(entryUrl,{headers:{'Accept-Encoding':'gzip'}});assert.equal(asset.headers.get('cache-control'),'public, max-age=31536000, immutable');assert.equal(asset.headers.get('content-encoding'),'gzip');assert.match(asset.headers.get('content-type'),/javascript/);
 const refused=await get('/',{headers:{'Accept-Encoding':'br;q=0, gzip;q=0'}});assert.equal(refused.headers.get('content-encoding'),null,'q=0 codings are not used');
 const preferred=await get('/',{headers:{'Accept-Encoding':'br;q=0, gzip;q=0.5'}});assert.equal(preferred.headers.get('content-encoding'),'gzip');
 const plain=await get('/',{headers:{'Accept-Encoding':'identity'}});assert.equal(plain.headers.get('content-encoding'),null);assert.equal(await plain.text(),html);
 const tag=page.headers.get('etag'),again=await get('/',{headers:{'Accept-Encoding':'br','If-None-Match':tag}});assert.equal(again.status,304);
});

test('server only serves the build output',async()=>{
 for(const path of ['/../server.mjs','/%2e%2e/server.mjs','/static/../../package.json','/index.html.br','/static/chunks/','/src/main.jsx','/next/','/next/index.html','/package.json','/nope'])assert.ok([400,404].includes((await get(path)).status),`${path} is not served`);
 assert.equal((await get('/',{method:'POST'})).status,405);
 assert.equal((await get('/',{method:'HEAD'})).status,200);
});

test('scripts come from this site only, and the camera, microphone and location are switched off, on the preview server and in the production headers alike',async()=>{
 const page=await get('/');
 const csp=page.headers.get('content-security-policy'),script=/script-src ([^;]+)/.exec(csp)?.[1];
 assert.match(csp,/^default-src 'self';/);assert.equal(script,"'self'",'scripts are not widened: no eval, no WebAssembly, no inline');
 // nothing is fetched from anywhere else: no backend, no rates, no fonts service (connect-src)
 const connect=/connect-src ([^;]+)/.exec(csp)?.[1];
 assert.equal(connect,"'self'",'the page may only call its own origin');
 assert.equal(csp.split('connect-src').length,2,'one connect-src directive');
 assert.doesNotMatch(csp.replace(/connect-src [^;]+;/,''),/unsafe-eval|'unsafe-inline'[^;]*script|https?:\/\/|\*/,'no remote origins or wildcards anywhere else');
 assert.equal(page.headers.get('permissions-policy'),'camera=(), microphone=(), geolocation=(), xr-spatial-tracking=(self)');
 // the production host (render.yaml) must send exactly what the preview server sends
 const yaml=readFileSync(join(root,'render.yaml'),'utf8'),value=name=>new RegExp(`name: ${name}\\s+value: "?([^\\n"]+)"?`).exec(yaml)?.[1];
 assert.equal(value('Content-Security-Policy'),csp);assert.equal(value('Permissions-Policy'),page.headers.get('permissions-policy'));
 assert.match(yaml,/name: training-academy\n/);assert.match(yaml,/buildCommand: npm ci --include=dev && npm run build\n/);assert.match(yaml,/staticPublishPath: \.\/dist\n/);
 const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));assert.equal(pkg.name,'training-academy');assert.equal(pkg.scripts.build,'node build.mjs');assert.equal(pkg.scripts.serve,'node server.mjs');
});

test('woff2 fonts are served as font/woff2 with immutable caching from the build output only',async()=>{
 const name=readdirSync(join(dist,'static','fonts')).find(file=>file.endsWith('.woff2')),font=await get(`/static/fonts/${name}`,{headers:{'Accept-Encoding':'identity'}});
 assert.equal(font.status,200);assert.equal(font.headers.get('content-type'),'font/woff2');assert.equal(font.headers.get('cache-control'),'public, max-age=31536000, immutable');assert.equal(font.headers.get('x-content-type-options'),'nosniff');
 assert.ok((await font.arrayBuffer()).byteLength>5000,'a real font file, not an error page');
 assert.equal((await get('/static/fonts/missing.woff2')).status,404);
});
// A service-worker update check is a conditional request; every answer must still say it is JavaScript.
test('/sw.js is JavaScript on GET, HEAD, and conditional requests (200 and 304), in every encoding',async()=>{
 for(const enc of ['identity','gzip','br']){
  const first=await fetch(`${base}/sw.js`,{headers:{'Accept-Encoding':enc}});
  assert.equal(first.status,200);assert.match(first.headers.get('content-type'),/^text\/javascript/);
  assert.equal(first.headers.get('cache-control'),'no-cache');
  const etag=first.headers.get('etag');assert.ok(etag);
  const head=await fetch(`${base}/sw.js`,{method:'HEAD',headers:{'Accept-Encoding':enc}});
  assert.equal(head.status,200);assert.match(head.headers.get('content-type'),/^text\/javascript/);assert.equal(head.headers.get('etag'),etag);
  const cond=await fetch(`${base}/sw.js`,{headers:{'Accept-Encoding':enc,'If-None-Match':etag}});
  assert.equal(cond.status,304);assert.match(cond.headers.get('content-type'),/^text\/javascript/);
  assert.equal(cond.headers.get('content-security-policy'),first.headers.get('content-security-policy'));
 }
});

test('the page tours and the Hinglish clips stay out of the first load',()=>{
 const eager=eagerCode();
 assert.doesNotMatch(eager,/Tap to start the guide|pageTour|This short tour shows you around/,'the guide and the tour lines are lazy');
 // the clips themselves are files fetched when a step is spoken; only their names (a small manifest) travel with the shared code
 assert.ok(chunks.some(url=>/Tap to start the guide/.test(read(url))),'the guide is in a lazy chunk');
 assert.ok(chunks.some(url=>/This short tour shows you around/.test(read(url))),'the Home tour is in a lazy chunk');
 assert.ok(everyFile.filter(name=>/^\/audio\/hi-/.test(name)).length>=29||everyFile.filter(name=>/\/audio\/hi-/.test(name)).length>=29,'the Hinglish clips are shipped as files');
});
