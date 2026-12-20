import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PALETTE} from '../src/views/equipment/palette.jsx';
import {VIEWS} from '../src/views/equipment/views.jsx';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const hexes=text=>[...new Set((text.match(/#[0-9a-fA-F]{6}\b/g)||[]).map(h=>h.toLowerCase()))];
const palette=new Set(Object.values(PALETTE).flat().filter(v=>typeof v==='string').map(v=>v.toLowerCase()));
// Colours that carry a meaning of their own (named in the copy or a status) and so are not palette roles.
const MEANING=new Set(['#3f78b5','#2f8fd0','#d6a10a','#3d9a6b','#e09a2e','#efece6','#c6d2b3','#262e2a']);

test('Hard Services machines take every colour from the shared palette, apart from a few named meaning colours', () => {
 const source=read('src/views/equipment/hard-viewer.jsx');
 assert.match(source,/from '\.\/palette\.jsx'/);
 assert.doesNotMatch(source,/module\.color/,'the old per-module colours are gone');
 const stray=hexes(source).filter(h=>!palette.has(h)&&!MEANING.has(h));
 assert.deepEqual(stray,[]);
});

test('the copy that names a colour is still true of the 3D model', () => {
 const source=read('src/views/equipment/hard-viewer.jsx'),content=read('src/models/hard-content.jsx');
 assert.match(content,/yellow holster/);assert.match(source,/holster='#d6a10a'/);            // a yellow holster
 assert.match(source,/hot=P\.danger/);assert.match(source,/cold='#3f78b5'/);                // red flow, blue return
 assert.match(source,/\[redX,targetB,hot,-\.1\]/);                                          // the red lead is red
});

test('each Hard Services page offers the same viewing options', () => {
 const lab=read('src/views/equipment/hard-lab.jsx'),viewer=read('src/views/equipment/hard-viewer.jsx');
 assert.match(lab,/views:\['three-quarter','front','side','top','inside'\]/);
 for(const id of ['three-quarter','front','side','top','inside'])assert.ok(VIEWS.some(v=>v.id===id),id);
 assert.match(lab,/focusDim:Boolean\(state\.focusDim\)/);
 assert.match(viewer,/action\.startsWith\('view:'\)/);
 assert.match(viewer,/FOCUS_DIM/);
 assert.match(lab,/let autoRotate=false/,'the turntable starts off');
});

test('focus mode and X-ray are decided together so one never undoes the other', () => {
 const viewer=read('src/views/equipment/hard-viewer.jsx');
 assert.match(viewer,/function applyGhosts\(\)/);
 assert.match(viewer,/state\.xray&&shells\.includes\(id\)\?\.09:dim&&id!==state\.part\?FOCUS_DIM:null/);
 assert.doesNotMatch(viewer,/for\(const id of shells\)if\(groups\[id\]\)ghost/);
});

test('the maintenance practice panel uses the safety-orange accent and the warm stage', () => {
 const hud=read('src/views/equipment/maintenance3d.hud');
 assert.match(hud,/--amber:#ee8c45/);
 assert.match(hud,/background:#ebe8e3/);
 assert.equal(PALETTE.background,'#ebe8e3');
});

test('scrubber adapter offers the View group and focus part, and the selection glow is pale, not danger red',()=>{
 const scrub=readFileSync(new URL('../src/views/equipment/scrubber.jsx',import.meta.url),'utf8');
 assert.match(scrub,/views:\['three-quarter','front','side','top','inside'\]/);
 assert.match(scrub,/focusDim:Boolean\(state\.focusDim\)/);
 assert.match(scrub,/patch\(\{\[name\]:on\}\)/);
 const hv=readFileSync(new URL('../src/views/equipment/hard-viewer.jsx',import.meta.url),'utf8');
 const v=readFileSync(new URL('../src/views/equipment/viewer.jsx',import.meta.url),'utf8');
 assert.match(hv,/selected:0xffd0a0/);assert.match(v,/selected:0xffd0a0/);
 assert.doesNotMatch(hv+v,/selected:0xff6a2b/);
 assert.doesNotMatch(hv,/box\(recovery,\[1\.24,\.43,1\.47\],P\.dirtyWater/);
});
