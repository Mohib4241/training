import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {standAtFor,BENCH} from '../src/views/sim3d/xr/stand.jsx';
import {TASKS} from '../src/views/sim3d/tasks/index.jsx';

const src=readFileSync(new URL('../src/views/equipment/maintenance3d.jsx',import.meta.url),'utf8');
const hud=readFileSync(new URL('../src/views/equipment/maintenance3d.hud',import.meta.url),'utf8');

test('the checklist page reaches the VR code only through dynamic import()',()=>{
 assert.doesNotMatch(src,/^\s*import[^\n]*sim3d\/xr/m,'no static import of sim3d/xr');
 assert.doesNotMatch(src,/from\s*['"][^'"]*sim3d\/xr/,'no static import of sim3d/xr');
 for(const file of ['session','interaction-xr','panel','stand'])assert.match(src,new RegExp(`import\\('\\.\\./sim3d/xr/${file}\\.jsx'\\)`),`${file} is imported on demand`);
 assert.doesNotMatch(src,/['"]immersive-vr['"]/,'the session literal lives in the VR chunk only');
});

test('Enter VR is a hidden button that only shows when the headset says it can start a session',()=>{
 assert.match(src,/<button[^>]*data-s3="vr"[^>]*\shidden>/,'hidden by default');
 assert.match(src,/isSessionSupported\?\.\(MODE\)/);assert.match(src,/\$\('vr'\)\.hidden=false/);
 assert.match(src,/On a headset browser a VR button appears; use your own hands or the controllers\./);
 assert.doesNotMatch(src+hud,/camera panel|webcam|hand tracking/i,'no camera words in visible copy');
});

test('no camera or video code and no dedicated model loaders on the page',()=>{
 assert.doesNotMatch(src,/getUserMedia|mediaDevices|<video|XRHandModelFactory|XRControllerModelFactory/);
});

test('the flat screen is left alone in a headset and restored after it',()=>{
 assert.match(src,/if\(!vr\)S\.stage\.setFocusBlend/,'demo framing does not move the VR camera');
 assert.match(src,/if\(!vr\)S\.stage\.setFocus\(/,'practice framing does not move the VR camera');
 assert.match(src,/pointerdown',e=>\{if\(view!=='practice'\|\|vr\)return;/,'the mouse is ignored in a headset');
 assert.match(src,/Back on the flat screen\./);
 assert.match(src,/renderer\.setPixelRatio\(dpr\);renderer\.setSize\(width,height,false\)/,'size and pixel ratio come back');
 assert.match(src,/life\.onCleanup\(\(\)=>\{if\(vr\)/,'leaving the page ends an open session');
});

test('standAtFor stands in the middle of the framed places, at their height, on the stage plane',()=>{
 assert.deepEqual(standAtFor({FOCUS:{a:{c:[0,0.2]},b:{c:[0.4,0.6]}}}),[0.2,0.4,0]);
 assert.deepEqual(standAtFor({}),BENCH);assert.deepEqual(standAtFor(null),BENCH);
 assert.deepEqual(standAtFor({FOCUS:{a:{c:[NaN,1]}}}),BENCH);
 for(const [kind,task] of Object.entries(TASKS)){const [x,y,z]=standAtFor(task);assert.ok(Math.abs(x)<1&&y>0&&y<1&&z===0,`${kind} gets a point near the work: ${x},${y},${z}`);}
});

test('the headset keeps playing the demonstration: the observers and visibility handler leave it alone while in VR',()=>{
 assert.match(src,/onScreen=entries\[0\]\.isIntersecting;if\(vr\)return;/);
 assert.match(src,/addEventListener\('visibilitychange',\(\)=>\{if\(vr\)return;/);
 assert.doesNotMatch(src,/isIntersecting&&!document\.hidden&&!vr/);
});

test('the flat canvas size is restored after three has left presenting, and not touched while in a headset',()=>{
 assert.match(src,/xr\.addEventListener\('sessionend',restore\)/);
 assert.match(src,/if\(width&&height&&!vr\)\{renderer\.setSize/);
 assert.match(src,/pump\.setVisible\(onScreen&&!document\.hidden\)/);
});

test('each practice step re-places the learner and the card; the card is rebuilt only when the page text changes and hides while a hand holds a part',()=>{
 assert.match(src,/function vrPlace\(\)/);assert.match(src,/vr\.session\?\.moveTo\(at\)/);
 assert.match(src,/if\(key===vr\.modelKey\)return vr\.model/);
 assert.match(src,/vr\.panel\.object\.visible=free/);
 assert.match(src,/Walk with it, then put it/);
 assert.match(src,/if\(!xrReady\)/,'a first tap before the download ends only finishes the download');
});
