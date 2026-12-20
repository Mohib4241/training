// The house rules every file has to keep: the product is "Learning Academy", it is generic (no client, provider or site names),
// it ships no pictures, and its colours come from one set of tokens with readable contrast.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,relative,extname} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const SKIP=new Set(['node_modules','dist','.git','tmp','output']);
const files=[];(function walk(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){if(SKIP.has(entry.name))continue;const path=join(dir,entry.name);if(entry.isDirectory())walk(path);else files.push(relative(root,path));}})(root);
const TEXT=new Set(['.js','.jsx','.mjs','.css','.hud','.html','.md','.json','.yaml','.yml','.py','.svg','.txt','']);
const text=file=>readFileSync(join(root,file),'utf8');

test('no client, provider or site name appears anywhere: not in text, code, comments or file names',()=>{
 // each name is spelt in pieces, so this file passes its own check
 const names=[['E','FS'],['C','oE'],['GE','MS'],['D','AA'],['G','FS'],['G','NS'],['W','EK'],['M','TW'],['S','RI']].map(parts=>parts.join(''));
 const phrases=[['Centre of ','Excellence'],['Center of ','Excellence']].map(parts=>parts.join(''));
 const banned=new RegExp(`\\b(?:${names.join('|')})\\b|${phrases.join('|')}`,'i');
 for(const file of files){
  assert.equal(banned.exec(file),null,`file name ${file}`);
  if(!TEXT.has(extname(file)))continue;
  const body=text(file),found=banned.exec(body);
  assert.equal(found,null,`${file}: "${found?.[0]}" near "${found?body.slice(Math.max(0,found.index-30),found.index+30).replace(/\s+/g,' '):''}"`);
 }
});

test('the product is called Learning Academy everywhere the name is shown',()=>{
 for(const file of ['build.mjs','server.mjs','src/views/layout/Sidebar.jsx','src/views/layout/AppShell.jsx','src/controllers/shell.controller.jsx','README.md'])assert.match(text(file),/Learning Academy|LEARNING ACADEMY/,file);
 const old=new RegExp(['Learning '+'Vision','learning'+'-vision'].join('|'),'i');
 for(const file of files.filter(name=>TEXT.has(extname(name))&&!name.startsWith('package-lock')))assert.equal(old.exec(text(file)),null,`${file} still uses an old name`);
 // the product has no robots, finance or backend: nothing in the shipped code or the readme may speak of them
 const gone=new RegExp(['Rob'+'ots?\\b','Supa'+'base','Sau'+'di','autom'+'ation'].join('|'),'i');
 for(const file of files.filter(name=>/^(src\/|README|build\.mjs|server\.mjs|render\.yaml|package\.json)/.test(name)&&TEXT.has(extname(name))))assert.equal(gone.exec(text(file)),null,`${file} speaks of a removed part`);
 const pkg=JSON.parse(text('package.json'));assert.equal(pkg.name,'training-academy');assert.match(pkg.description,/Learning Academy/);
});

test('the repository holds no picture files: machines are 3D models built from code, icons are inline SVG',()=>{
 assert.deepEqual(files.filter(name=>/\.(png|jpe?g|webp|gif|avif|bmp|tiff?|heic)$/i.test(name)),[]);
 const svgs=files.filter(name=>name.endsWith('.svg'));
 assert.deepEqual(svgs.sort(),['src/assets/favicon.svg','src/assets/icon.svg'],'only the app icon, drawn as vector shapes');
 for(const file of svgs)assert.doesNotMatch(text(file),/<image\b|data:image|href=/,`${file} embeds no picture`);
 for(const file of files.filter(name=>/^src\/(App|main)\.jsx$|^src\/views\/(components|layout|pages|screens)\/.*\.jsx$/.test(name)))assert.doesNotMatch(text(file),/<img\b|<picture\b|<video\b/,`${file} shows no picture or video`);
});

// WCAG contrast between two #rrggbb colours
const lum=hex=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);return 0.2126*r+0.7152*g+0.0722*b;};
const contrast=(a,b)=>{const [hi,lo]=[lum(a),lum(b)].sort((x,y)=>y-x);return (hi+0.05)/(lo+0.05);};
test('the theme is the Learning Academy teal: one set of tokens, and the text pairings meet AA contrast',()=>{
 const css=text('src/views/look/look.css'),token=name=>{const found=new RegExp(`--${name}:(#[0-9a-f]{6})\\b`).exec(css);assert.ok(found,`--${name} is a token`);return found[1];};
 const t=Object.fromEntries(['lv-bg','lv-surface','lv-ink','lv-muted','lv-primary','lv-primary-strong','lv-primary-soft','lv-amber','lk-text','lk-muted'].map(name=>[name,token(name)]));
 for(const [fore,back] of [['lv-ink','lv-bg'],['lv-ink','lv-surface'],['lv-muted','lv-surface'],['lv-primary','lv-surface'],['lv-primary-strong','lv-primary-soft'],['lk-text','lv-surface'],['lk-muted','lv-surface']]){const ratio=contrast(t[fore],t[back]);assert.ok(ratio>=4.5,`${fore} on ${back} is ${ratio.toFixed(2)}:1`);}
 assert.ok(contrast('#ffffff',t['lv-primary'])>=4.5,'white text on the primary colour');
 {const [r,g,b]=[1,3,5].map(i=>parseInt(t['lv-primary'].slice(i,i+2),16));assert.ok(g>r&&b>r,`lv-primary ${t['lv-primary']} is teal`);}
 {const [r,g,b]=[1,3,5].map(i=>parseInt(t['lv-amber'].slice(i,i+2),16));assert.ok(r>g&&g>b,`lv-amber ${t['lv-amber']} is amber`);}
 assert.match(text('build.mjs'),/THEME='#12504f'/,'the browser theme colour is the live site teal');
 assert.match(text('src/views/styles/style.css'),/\.sidebar\{[^}]*background:#12343e/,'the sidebar is the deep teal of the live site');
 assert.match(text('src/views/styles/react.css'),/#root\{display:contents\}/);
});

test('the 3D looks and the machine models carry no leftover indigo or purple from the earlier themes',()=>{
 const old=['#4f46e5','#8b7bff','#d0c7ff','#38297e','#36277e','#433486','#6455de'];
 for(const file of files.filter(name=>name.startsWith('src/')&&TEXT.has(extname(name)))){
  const body=text(file).toLowerCase();
  for(const colour of old){if(file.endsWith('viewer.jsx'))continue;assert.ok(!body.includes(colour),`${file} still has ${colour}`);}
 }
});

test('no private material: no figure, deck or photograph of a client or supplier is quoted, and nothing is left of the camera version',()=>{
 // the figures of the private business case, spelt in pieces so this file passes its own check
 const figures=[['46','111'],['46,','111'],['48','416'],['2,','185'],['1,864','.3'],['1864','.3'],['493,','665'],['493','665'],['260,','308'],['260','308'],['2766','.85'],['16,470','.4'],['16470','.4']].map(parts=>parts.join(''));
 const wording=new RegExp(['your '+'deck','product '+'deck','slide '+'deck','the deck'+"\\\\?'s",'The deck '+'writes','unit photo'+'graphed','Reference photo'+'graphs','as '+'asked;'].join('|'));
 const camera=new RegExp(['land'+'mark','s3-'+'privacy','s3-meter'+'-text','was'+'Pinching','pinch'+'Weight'].join('|'),'i');
 for(const file of files.filter(name=>TEXT.has(extname(name))&&!name.startsWith('package-lock'))){
  const body=text(file);
  for(const figure of figures)assert.ok(!body.includes(figure),`${file} quotes ${figure}`);
  assert.equal(wording.exec(body),null,`${file}: "${wording.exec(body)?.[0]}"`);
  if(file.startsWith('src/'))assert.equal(camera.exec(body),null,`${file}: "${camera.exec(body)?.[0]}"`);
 }
});

test('the guide card and the tap button follow the brand colours and carry no image',()=>{
 const css=readFileSync(join(fileURLToPath(new URL('..',import.meta.url)),'src/views/styles/style.css'),'utf8');
 const block=css.slice(css.indexOf('.tour-card{'));
 assert.match(block,/\.guide-tap\{[^}]*background:#087e83/);assert.doesNotMatch(block,/url\(/,'no raster image in the guide styles');
});
