import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
// same build and helpers as tests/delivery.test.mjs: the VR code must stay out of the first load
const root=fileURLToPath(new URL('../',import.meta.url)),dist=join(root,'dist');
execFileSync(process.execPath,['build.mjs'],{cwd:root,stdio:'pipe',env:{...process.env,FAST_BUILD:'1'}});
const html=readFileSync(join(dist,'index.html'),'utf8');
const read=url=>readFileSync(join(dist,url.slice(1)),'utf8');
const entryUrl=html.match(/<script type="module" src="(\/static\/app-[A-Za-z0-9]+\.js)"/)?.[1];
const cssUrl=html.match(/rel="stylesheet" href="(\/static\/app-[A-Za-z0-9]+\.css)"/)?.[1];
const preloads=[...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map(m=>m[1]);
const chunks=readdirSync(join(dist,'static','chunks')).map(name=>`/static/chunks/${name}`).filter(name=>name.endsWith('.js'));
const staticImports=url=>[...read(url).matchAll(/from"\.\.?\/(?:chunks\/)?([^"]+\.js)"/g)].map(m=>`/static/chunks/${m[1]}`);
const lazyImports=url=>[...read(url).matchAll(/import\("\.\.?\/(?:chunks\/)?([^"]+\.js)"\)/g)].map(m=>`/static/chunks/${m[1]}`);
const marker='immersive-vr';
const xrChunks=()=>chunks.filter(url=>read(url).includes(marker));
const walk=dir=>readdirSync(dir).flatMap(name=>{const path=join(dir,name);return statSync(path).isDirectory()?walk(path):[path];});

test('the VR code is in exactly one lazy chunk',()=>{
 const found=xrChunks();assert.equal(found.length,1,`chunks with the VR session code: ${found.join(', ')||'none'}`);
 const lazy=new Set(chunks.flatMap(lazyImports));
 assert.ok(lazy.has(found[0]),'that chunk is loaded by a dynamic import()');
});

test('the VR code is never in the first load',()=>{
 const eager=[entryUrl,...preloads].map(read).join('\n');
 assert.doesNotMatch(eager,new RegExp(marker),'no VR session code in the entry or its preloads');
 const [xr]=xrChunks();assert.ok(![entryUrl,...preloads].includes(xr),'the VR chunk is not preloaded');
});

test('the maintenance3d chunk only imports the VR chunk on demand, never statically',()=>{
 const [xr]=xrChunks(),maint=chunks.filter(url=>/^\/static\/chunks\/maintenance3d-[A-Z0-9]{8}\.js$/.test(url));
 assert.equal(maint.length,1,'one maintenance3d chunk');
 assert.ok(!staticImports(maint[0]).includes(xr),'no static import of the VR chunk');
 assert.ok(!read(maint[0]).includes(marker),'the VR session code is not inside maintenance3d');
 // nothing reaches the VR chunk by a static import from any other chunk either
 for(const url of [entryUrl,...chunks])if(url!==xr)assert.ok(!staticImports(url).includes(xr),`${url} must not import the VR chunk statically`);
});

test('the VR source uses no camera, no downloaded models and no network address',()=>{
 const src=walk(join(root,'src')).filter(f=>/\.(jsx?|css|hud)$/.test(f));
 for(const file of src){const text=readFileSync(file,'utf8');
  for(const word of ['getUserMedia','XRHandModelFactory','XRControllerModelFactory'])assert.ok(!text.includes(word),`${file} contains ${word}`);
  assert.doesNotMatch(text,/user[ -]friendly/i,`${file} has a banned phrase`);}
 const xrFiles=walk(join(root,'src/views/sim3d/xr'));assert.ok(xrFiles.length>=3,'session, interaction and panel files exist');
 for(const file of xrFiles){const text=readFileSync(file,'utf8');
  assert.doesNotMatch(text,/https?:\/\//,`${file} has a URL`);
  assert.doesNotMatch(text,/<video|fetch\(|new Worker\(|WebAssembly|\.(png|jpe?g|webp|glb|gltf)\b/i,`${file} loads something`);}
});

test('first load stays inside the same gzip budget as the delivery test',()=>{
 const gz=text=>gzipSync(text,{level:9}).length;
 const total=gz(html)+[entryUrl,cssUrl,...preloads].reduce((sum,url)=>sum+gz(read(url)),0);
 assert.ok(total<125*1024,`first load is ${(total/1024).toFixed(1)} KB gzip; budget is 125 KB`);
});
