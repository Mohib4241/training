// The house rules every file has to keep: the product is "Training Academy", it is generic (no client, provider or site names),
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

test('the product is called Training Academy everywhere the name is shown',()=>{
 for(const file of ['build.mjs','server.mjs','src/views/layout/Sidebar.jsx','src/views/layout/AppShell.jsx','src/controllers/shell.controller.jsx','README.md'])assert.match(text(file),/Training Academy|TRAINING ACADEMY/,file);
 const old=new RegExp(['Learning '+'Vision','Learning '+'Academy','Learning '+'Hub','learning'+'-vision'].join('|'),'i');
 for(const file of files.filter(name=>TEXT.has(extname(name))&&!name.startsWith('package-lock')))assert.equal(old.exec(text(file)),null,`${file} still uses an old name`);
 // the product has no robots, finance or backend: nothing in the shipped code or the readme may speak of them
 const gone=new RegExp(['Rob'+'ots?\\b','Supa'+'base','Sau'+'di','autom'+'ation'].join('|'),'i');
 for(const file of files.filter(name=>/^(src\/|README|build\.mjs|server\.mjs|render\.yaml|package\.json)/.test(name)&&TEXT.has(extname(name))))assert.equal(gone.exec(text(file)),null,`${file} speaks of a removed part`);
 const pkg=JSON.parse(text('package.json'));assert.equal(pkg.name,'training-academy');assert.match(pkg.description,/Training Academy/);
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
test('the theme is one set of tokens: navy, green and gold, and every text pairing meets AA contrast',()=>{
 const css=text('src/views/look/look.css'),token=name=>{const found=new RegExp(`--${name}:(#[0-9a-f]{6})\\b`).exec(css);assert.ok(found,`--${name} is a token`);return found[1];};
 const t=Object.fromEntries(['lv-bg','lv-surface','lv-surface-2','lv-ink','lv-muted','lv-primary','lv-primary-strong','lv-primary-soft','lv-violet','lv-amber','lv-amber-ink','lv-ok','lv-danger','lv-side','lv-side-2','lv-side-3','lv-green','lv-green-deep','lv-green-2','lv-green-3','lv-green-ink','lv-green-muted','lv-side-ink','lv-side-muted','lk-accent','lk-text','lk-muted','lk-amber','lk-ok','lv-focus','lv-focus-dark'].map(name=>[name,token(name)]));
 const pairs=[['lv-ink','lv-bg'],['lv-ink','lv-surface'],['lv-muted','lv-surface'],['lv-muted','lv-bg'],['lv-muted','lv-surface-2'],['lv-primary','lv-surface'],['lv-primary','lv-bg'],['lv-primary-strong','lv-primary-soft'],['lv-amber-ink','lv-surface'],['lv-ok','lv-surface'],['lv-danger','lv-surface'],
  ['lv-green-ink','lv-green'],['lv-green-ink','lv-green-deep'],['lv-green-ink','lv-green-2'],['lv-green-ink','lv-green-3'],['lv-green-muted','lv-green'],['lv-green-muted','lv-green-deep'],['lv-green-muted','lv-green-2'],['lv-amber','lv-green'],
  ['lv-side-ink','lv-side'],['lv-side-ink','lv-side-2'],['lv-side-ink','lv-side-3'],['lv-side-muted','lv-side'],['lv-side-muted','lv-side-2'],['lv-violet','lv-side'],['lv-amber','lv-side'],['lk-accent','lv-surface'],['lk-text','lv-surface'],['lk-muted','lv-surface'],['lk-amber','lv-surface'],['lk-ok','lv-surface']];
 for(const [fore,back] of pairs){const ratio=contrast(t[fore],t[back]);assert.ok(ratio>=4.5,`${fore} on ${back} is ${ratio.toFixed(2)}:1`);}
 assert.ok(contrast('#ffffff',t['lv-primary'])>=4.5,'white text on the primary colour');assert.ok(contrast('#231500',t['lv-amber'])>=4.5,'dark text on the amber button');
 // the keyboard focus ring stands out from what is behind it (3:1 for a non-text mark)
 for(const [ring,back] of [['lv-focus','lv-surface'],['lv-focus','lv-bg'],['lv-focus','lv-primary-soft'],['lv-focus-dark','lv-side'],['lv-focus-dark','lv-side-3']])assert.ok(contrast(t[ring],t[back])>=3,`${ring} on ${back} is ${contrast(t[ring],t[back]).toFixed(2)}:1`);
 // corporate palette: green primary, navy sidebar, gold accent; the equipment pages' accent (lk-accent) follows the green primary
 const rgb=name=>[1,3,5].map(i=>parseInt(t[name].slice(i,i+2),16));
 // the sidebar is a deep brand green: every green token is green, darker than the primary, and white text on the active item reads
 {for(const name of ['lv-green','lv-green-deep','lv-green-2','lv-green-3']){const [r,g,b]=rgb(name);assert.ok(g>r&&g>b,`${name} ${t[name]} is green`);}assert.ok(lum(t['lv-green'])<lum(t['lv-primary']),'the sidebar green is deeper than the primary');assert.ok(contrast('#ffffff',t['lv-green-3'])>=4.5,'white on the active item');assert.ok(contrast(t['lv-amber'],t['lv-green-2'])>=3,'the gold rule on the user block is a mark, 3:1');}
 {const [r,g,b]=rgb('lv-primary');assert.ok(g>r&&g>b,`lv-primary ${t['lv-primary']} is green`);}
 {const [r,g,b]=rgb('lv-side');assert.ok(b>r&&b>g&&b<0x60,`lv-side ${t['lv-side']} is navy`);}
 {const [r,g,b]=rgb('lv-amber');assert.ok(r>g&&g>b,`lv-amber ${t['lv-amber']} is gold`);}
 {const [r,g,b]=rgb('lk-accent');assert.ok(g>r&&g>b,`lk-accent ${t['lk-accent']} is green`);}
 // gold is an accent line or a mark on navy, never body text on a light surface
 assert.ok(contrast(t['lv-amber'],t['lv-surface'])<3,'gold on white fails 3:1, so no text token may use it on light surfaces');
 assert.ok(contrast(t['lv-amber'],t['lv-side'])>=4.5,'gold on navy is readable');
 assert.doesNotMatch(css,/--lv-[a-z0-9-]+:#(?:4f46e5|14172b|ffb547)/i,'the earlier indigo, graphite and amber tokens are gone');
 const all=['src/views/styles/style.css','src/views/styles/hard-lab.css','src/views/look/look.css','src/views/styles/react.css','src/views/equipment/maintenance3d.hud'].map(text).join('\n');
 for(const teal of ['#0a8f9c','#087e83','#12504f','#12343e','#173d45','#46e3e8'])assert.ok(!all.includes(teal),`${teal} (the earlier teal theme) is gone`);
 assert.match(text('build.mjs'),new RegExp(`THEME='${t['lv-side']}'`),'the browser theme colour is the sidebar colour');
 // the frame and the home page are coloured from the tokens
 const frame=text('src/views/styles/react.css');for(const name of ['lv-green','lv-green-3','lv-primary','lv-amber','lv-ink','lv-muted','lv-line','lv-focus','lv-focus-dark'])assert.ok(frame.includes(`var(--${name})`),`the frame uses --${name}`);
 assert.match(frame,/:focus-visible\{outline:3px solid var\(--lv-focus\)/,'keyboard focus is always visible');
});

test('the earlier teal and cyan are gone from the 3D looks and the machine models too, not only from the page styles',()=>{
 const old=['#0a8f9c','#087e83','#12504f','#12343e','#173d45','#46e3e8','#3de0ff','#0b6f7a','#5fd8ea','#8fd8ff','#3b6c88'];
 for(const file of files.filter(name=>name.startsWith('src/')&&TEXT.has(extname(name)))){
  const body=text(file).toLowerCase();
  for(const colour of old){assert.ok(!body.includes(colour),`${file} still has ${colour}`);assert.ok(!body.includes(`0x${colour.slice(1)}`),`${file} still has 0x${colour.slice(1)}`);}
 }
 // the practice HUD and the lab no longer carry the purple and orange they were first drawn in
 const hud=text('src/views/equipment/maintenance3d.hud');for(const colour of ['#261960','#271c58','#322768','#f4a74e','#eb8e23','rgba(29,19,75','rgba(26,16,75'])assert.ok(!hud.includes(colour),`the HUD still has ${colour}`);
 for(const colour of ['#756ebc','#6c68bf','#6258bc','#6055c1','#5e50c5'])assert.ok(!text('src/views/styles/hard-lab.css').includes(colour),`the lab still has ${colour}`);
 assert.doesNotMatch(text('src/views/styles/style.css'),/--teal\b/,'no token is still named after the old colour');
 // the shared 3D accent is the theme's indigo, and the dark look's is its violet
 assert.match(text('src/views/look/rig.jsx'),/accent:'#4f46e5'/);assert.match(text('src/views/look/rig.jsx'),/accent:'#8b7bff'/);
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

test('the equipment pages follow the corporate tokens: no leftover indigo, and the 3D chart tones stay distinguishable',()=>{
 const indigo=/#(?:5546e0|5e47f4|584bc0|302174|3d37a6|14172b|1e2342|2a2f6b|b9b1ff)\b/i;
 // the hologram look and the 3D viewer's own dark palette (--rv-*) are the 3D scene's: deliberately not recoloured
 for(const file of ['src/views/look/look.css','src/views/styles/style.css','src/views/styles/hard-lab.css'])assert.ok(!indigo.test(text(file).replace(/:root\[data-look="hologram"\][^}]*}/g,'').replace(/--rv-[a-z-]+:[^;}]*/g,'')),`${file} still holds an indigo hex`);
 // the step number badge: the accent on its own soft fill over a white panel reaches 4.5:1
 const look=text('src/views/look/look.css'),accent=/--lk-accent:(#[0-9a-f]{6});--lk-accent-soft:rgba\((\d+),(\d+),(\d+),\.(\d+)\)/.exec(look);assert.ok(accent,'light accent and soft fill');
 const alpha=Number('0.'+accent[5]),over=[2,3,4].map(i=>Math.round(Number(accent[i])*alpha+255*(1-alpha))),fill='#'+over.map(v=>v.toString(16).padStart(2,'0')).join('');
 assert.ok(contrast(accent[1],fill)>=4.5,`step badge ${accent[1]} on ${fill} is ${contrast(accent[1],fill).toFixed(2)}:1`);
 const lv=name=>new RegExp(`--${name}:(#[0-9a-f]{6})`).exec(look)[1];void lv;
});

test('the practice tabs: the step numbers read at 4.5:1 on both the idle and the pressed tab, and the pressed tab is the sidebar navy',()=>{
 const hud=text('src/views/equipment/maintenance3d.hud');
 const idle=/\.s3 \.s3-tabs button span\{[^}]*color:(#[0-9a-f]{6})\}/.exec(hud),pressed=/\.s3 \.s3-tabs button\[aria-pressed=true\] span\{color:(#[0-9a-f]{6})\}/.exec(hud),pressedBg=/button\[aria-pressed=true\]:hover:not\(:disabled\)\{background:(#[0-9a-f]{6})/.exec(hud);
 assert.ok(idle&&pressed&&pressedBg,'the three tab rules exist');
 // idle tab sits on the page background (#f3f6fa) tinted a few percent darker: test on the tint
 assert.ok(contrast(idle[1],'#e8eef6')>=4.5,`idle step number ${idle[1]} is ${contrast(idle[1],'#e8eef6').toFixed(2)}:1`);
 assert.ok(contrast(pressed[1],pressedBg[1])>=4.5,`pressed step number ${pressed[1]} on ${pressedBg[1]} is ${contrast(pressed[1],pressedBg[1]).toFixed(2)}:1`);
 assert.equal(pressedBg[1],'#0b1f3a','the pressed tab is the sidebar navy');
});

test('the guide card and the tap button follow the brand colours and carry no image',()=>{
 const css=readFileSync(join(fileURLToPath(new URL('..',import.meta.url)),'src/views/styles/style.css'),'utf8');
 const block=css.slice(css.indexOf('.tour-card{'));
 assert.match(block,/\.guide-tap\{[^}]*#6455de/);assert.doesNotMatch(block,/url\(/,'no raster image in the guide styles');
});
