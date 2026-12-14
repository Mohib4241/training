import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {VIEWS,FOCUS_DIM,viewDirection,viewOf,CAMERA_PREFIX} from '../src/views/equipment/views.jsx';
import {PALETTE,MACHINE_TINT} from '../src/views/equipment/palette.jsx';

const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const viewer=read('../src/views/equipment/viewer.jsx'),screen=read('../src/views/equipment/screens/vacuum-screen.jsx'),ui=read('../src/views/look/ui.jsx'),css=read('../src/views/look/look.css'),guidance=read('../src/controllers/guidance.jsx');

test('view presets: unique ids, unit directions, the top view is not degenerate',()=>{
 const ids=VIEWS.map(v=>v.id);assert.equal(new Set(ids).size,ids.length);
 for(const id of ['three-quarter','front','side','top','inside'])assert.ok(ids.includes(id),id);
 for(const v of VIEWS.filter(v=>v.dir)){const d=viewDirection(v.id);assert.ok(Math.abs(Math.hypot(...d)-1)<1e-9,v.id);}
 assert.equal(viewDirection('inside'),null);assert.equal(viewDirection('nope'),null);
 const top=viewDirection('top');assert.ok(top[1]>.999&&Math.abs(top[2])>0,'a tiny z keeps the camera up vector defined');
 assert.equal(viewOf(CAMERA_PREFIX+'front'),'front');assert.equal(viewOf('reset'),null);assert.equal(viewOf(undefined),null);
 assert.ok(FOCUS_DIM>0&&FOCUS_DIM<.5);
});
test('the vacuum viewer takes its colours from the shared palette, not from the old teal, navy and orange lacquers',()=>{
 assert.match(viewer,/from '\.\/palette\.jsx'/);assert.doesNotMatch(viewer,/LACQUER/);
 for(const old of ['#103f47','#2f6870','#148e91','#f67a25','#1d3862','#46618f','#2b7fb8','#e7e1c8','#c9d3d6'])assert.ok(!viewer.toLowerCase().includes(old),old);
 assert.equal(MACHINE_TINT['dry-vacuum'].shell,PALETTE.body);assert.notEqual(MACHINE_TINT['dry-vacuum'].accent,MACHINE_TINT['wet-vacuum'].accent);
 assert.match(viewer,/selected:0xffd0a0/i,'the selected glow is a pale rim, distinct from the danger red');
});
test('the hose still comes from the one inlet module (geometry untouched by the redesign)',()=>{
 assert.match(viewer,/INLET\.cuffEndRadius,INLET\.radius,cuffLength/);assert.match(viewer,/inletHosePoints\(\)/);assert.match(viewer,/\.\.\.airInletPoints\(\)/);
});
test('Focus part fades the other parts but keeps them pickable; the camera presets are handled by the viewer',()=>{
 assert.match(viewer,/state\.focusDim/);assert.match(viewer,/FOCUS_DIM/);assert.match(viewer,/dimmed\.get\(hit\.object\.userData\.part\)===FOCUS_DIM/);
 assert.match(viewer,/viewOf\(action\)/);assert.match(viewer,/viewDirection\(/);
 assert.match(screen,/'xray','callouts','guides','glow','focusDim'/);assert.match(screen,/views:\['three-quarter','front','side','top','inside'\]/);assert.match(screen,/focusDim:Boolean\(state\.focusDim\)/);
});
test('the View group is a collapsed details with real buttons and aria-pressed, opt-in per page',()=>{
 assert.match(ui,/adapter\.views\?\.length\?element\('details','lk-view'\)/);assert.doesNotMatch(ui,/lk-view[^`]*\bopen\b/);
 assert.match(ui,/data-view-id="\$\{v\.id\}" aria-pressed="false"/);assert.match(ui,/data-view-flag="orbit" aria-pressed="false"/);assert.match(ui,/role="group"/);
 assert.match(ui,/b\.disabled=reduceMotion\.matches/,'the turntable is unavailable under reduced motion');
 assert.match(css,/\.lk-view\[open\]/);assert.match(css,/\.lk-view button:focus-visible/);
});
test('the turntable starts on, unless the visitor asks for reduced motion, and the guide wording says so',async()=>{
 // Restored on purpose (item 16): the guide's recorded clip says the machine "keeps turning", so the default must turn.
 assert.match(guidance,/autoRotate=!reduced\.matches,/);assert.doesNotMatch(guidance,/autoRotate=false,/);
 assert.match(guidance,/reduced\.addEventListener\('change',\(\)=>\{if\(reduced\.matches\)\{autoRotate=false;/,'reduced motion switches it off');
 assert.match(guidance,/setAutoRotate\(value\)\{autoRotate=Boolean\(value\)&&!reduced\.matches/,'it can never be switched on under reduced motion');
 const {guideFrames}=await import('../src/models/guide-content.jsx');
 const text=guideFrames('guide',{id:'dry-vacuum'}).map(f=>f.caption).join(' ');
 if(/keeps turning/.test(text))assert.match(guidance,/autoRotate=!reduced\.matches,/,'a caption that says the machine keeps turning needs a default that turns');
});

