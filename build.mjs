// Builds the whole site into dist/: the React app at /index.html, everything else under /static/ with a content hash in its name.
import {mkdir,rm,readFile,writeFile,readdir,copyFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {brotliCompressSync,gzipSync,constants} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {join,extname,relative,sep} from 'node:path';
// the account salts and hashes are settings (see .env.example); a local .env is read when present, a host's own settings win
try{process.loadEnvFile?.(new URL('./.env',import.meta.url));}catch{}
const USERS_ENV=Object.fromEntries(['SOFT','HARD','ADMIN'].flatMap(k=>['SALT','HASH'].map(f=>[`${k}_${f}`,process.env[`${k}_${f}`]||''])).concat([['SESSION_KEY',process.env.SESSION_KEY||'']]));
if(Object.values(USERS_ENV).some(v=>!v))console.warn('Warning: SOFT/HARD/ADMIN _SALT and _HASH settings or SESSION_KEY are missing, so the accounts without them cannot sign in (see .env.example).');
const root=fileURLToPath(new URL('./',import.meta.url)),src=join(root,'src'),dist=join(root,'dist'),out=join(dist,'static');
const hash=buffer=>createHash('sha256').update(buffer).digest('hex').slice(0,10);
const url=file=>'/'+relative(dist,file).split(sep).join('/');
const NAME='Training Academy',DESCRIPTION='Training Academy: learn facilities equipment in 3D and practise maintenance for soft and hard services.',THEME='#0b1f3a';
// Rebuild generated output so removed assets cannot survive in the application.
await rm(dist,{recursive:true,force:true});
await mkdir(out,{recursive:true});

// The Guide's recorded voice (src/assets/audio, made by scripts/make-guide-audio.py): hashed names, compiled into the guide's chunk.
const audioDir=join(src,'assets/audio'),clips={};
await mkdir(join(out,'audio'),{recursive:true});
for(const file of (await readdir(audioDir).catch(()=>[])).filter(name=>name.endsWith('.mp3'))){const body=await readFile(join(audioDir,file)),key=file.slice(0,-4),name=`audio/${key}-${hash(body)}.mp3`;await writeFile(join(out,name),body);clips[key]=`/static/${name}`;}

// Code splitting keeps three.js and every equipment screen out of the first load; they download when their page opens.
const result=await build({entryPoints:{app:join(src,'main.jsx')},outdir:out,entryNames:'[name]-[hash]',chunkNames:'chunks/[name]-[hash]',assetNames:'fonts/[name]-[hash]',bundle:true,splitting:true,minify:true,format:'esm',target:'es2022',jsx:'automatic',legalComments:'eof',metafile:true,absWorkingDir:root,loader:{'.hud':'text','.html':'text','.woff2':'file'},define:{'process.env.NODE_ENV':'"production"',__GUIDE_CLIPS__:JSON.stringify(clips),__USERS_ENV__:JSON.stringify(USERS_ENV)},logLevel:'warning'});
const outputs=result.metafile.outputs,appKey=Object.keys(outputs).find(key=>outputs[key].entryPoint?.endsWith('src/main.jsx'));
if(!appKey||!outputs[appKey].cssBundle)throw new Error('esbuild did not emit the app and its stylesheet');
const app=join(root,appKey),styles=join(root,outputs[appKey].cssBundle);
// every chunk the entry imports statically, however deep, is fetched in parallel with it; dynamic imports stay lazy
const eager=new Set();const walkImports=key=>{for(const i of outputs[key].imports)if(i.kind==='import-statement'&&outputs[i.path]&&!eager.has(i.path)){eager.add(i.path);walkImports(i.path);}};walkImports(appKey);
const preload=[...eager].map(key=>url(join(root,key)));

const assets={};
for(const file of ['favicon.svg','icon.svg']){const body=await readFile(join(src,'assets',file)),name=`${file.slice(0,-4)}-${hash(body)}.svg`;await writeFile(join(out,name),body);assets[file]=`/static/${name}`;}

// The page holds no script of its own: one stylesheet, one module, and the chunks that module needs at once.
const html=`<!doctype html><html lang="en" data-look="studio"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${DESCRIPTION}"><title>${NAME}</title><link rel="icon" type="image/svg+xml" href="${assets['favicon.svg']}"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="${THEME}"><link rel="stylesheet" href="${url(styles)}">${preload.map(href=>`<link rel="modulepreload" href="${href}">`).join('')}</head><body><div id="root"></div><noscript>${NAME} needs JavaScript to show the 3D equipment.</noscript><script type="module" src="${url(app)}"></script></body></html>`;
await writeFile(join(dist,'index.html'),html);
// An installed copy of the site is allowed to speak and play sound as soon as it opens, so the Guide can start after a reload.
await writeFile(join(dist,'manifest.webmanifest'),JSON.stringify({name:NAME,short_name:'Academy',description:'Learn the equipment. Practise maintenance.',start_url:'/',scope:'/',display:'standalone',background_color:THEME,theme_color:THEME,icons:[{src:assets['icon.svg'],sizes:'any',type:'image/svg+xml',purpose:'any'},{src:assets['icon.svg'],sizes:'any',type:'image/svg+xml',purpose:'maskable'}]}));
await copyFile(join(src,'sw.js'),join(dist,'sw.js'));

// Precompress once at build time so the server never compresses per request. FAST_BUILD=1 (local iteration only) skips the slow maximum-quality pass on large files.
async function* walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())yield*walk(path);else yield path;}}
const report=[],files=[];
for await(const file of walk(dist))files.push(file);
for(const file of files){
 if(!['.html','.js','.css','.svg','.woff2'].includes(extname(file)))continue;
 const body=await readFile(file),br=brotliCompressSync(body,{params:{[constants.BROTLI_PARAM_QUALITY]:process.env.FAST_BUILD&&body.length>3e5?4:11,[constants.BROTLI_PARAM_SIZE_HINT]:body.length}}),gz=gzipSync(body,{level:9});
 await writeFile(`${file}.br`,br);await writeFile(`${file}.gz`,gz);report.push([url(file),body.length,gz.length,br.length]);
}
const kb=n=>(n/1024).toFixed(1).padStart(7);
console.log('file'.padEnd(46),'raw KB  gzip KB  brotli KB');
for(const [file,raw,gz,br] of report.sort((a,b)=>a[0].localeCompare(b[0])))console.log(file.padEnd(46),kb(raw),kb(gz),kb(br));
const first=report.filter(([file])=>file==='/index.html'||file===url(styles)||file===url(app)||preload.includes(file));
console.log(`First load (html + css + entry + ${preload.length} preloaded chunk${preload.length===1?'':'s'}): ${kb(first.reduce((n,r)=>n+r[1],0))} KB raw, ${kb(first.reduce((n,r)=>n+r[2],0))} KB gzip, ${kb(first.reduce((n,r)=>n+r[3],0))} KB brotli`);
console.log(`Built ${NAME}: dist/`);
