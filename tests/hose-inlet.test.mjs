import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {INLET,alongInlet,inletMouth,hosePoints,airInletPoints} from '../src/models/hose-inlet.jsx';

const v=p=>new THREE.Vector3(...p);
const curve=()=>new THREE.CatmullRomCurve3(hosePoints().map(v));
const axis=()=>v(INLET.axis).normalize();

test('the hose starts on the inlet axis, inside the cuff, which begins at the inlet mouth',()=>{
 const start=v(hosePoints()[0]),mouth=v(inletMouth()),a=axis();
 const along=start.clone().sub(mouth).dot(a);
 assert.ok(along>0&&along<INLET.cuffTo-INLET.stubTo,`hose start is ${along.toFixed(3)} past the mouth, inside the cuff`);
 assert.ok(start.clone().sub(mouth).addScaledVector(a,-along).length()<1e-6,'hose start is on the axis');
 assert.ok(Math.abs(start.y-INLET.height)<1e-9);
});
test('the hose leaves the cuff along the stub axis, with no sharp bend',()=>{
 const c=curve(),a=axis();
 assert.ok(c.getTangentAt(0).dot(a)>.999,'tangent at the inlet follows the axis');
 const cuffEnd=v(alongInlet(INLET.cuffTo));let worst=1;
 for(let t=0;t<=.2;t+=.01)worst=Math.min(worst,c.getTangentAt(t).dot(c.getTangentAt(Math.min(1,t+.01))));
 assert.ok(worst>.97,`smoothest turn in the first fifth of the hose: ${worst.toFixed(3)}`);
 assert.ok(c.getPointAt(.05).distanceTo(cuffEnd)<.6);
});
test('stub, cuff and hose fit together with no gap and no step in size',()=>{
 assert.ok(INLET.cuffEndRadius<=INLET.radius&&INLET.cuffEndRadius>.093+.013-1e-9,'cuff end covers the hose ribs (rib outer radius .106)');
 assert.ok(INLET.stubTo<INLET.cuffTo&&INLET.stubFrom<INLET.stubTo);
 assert.ok(INLET.radius<.7,'stub is smaller than the tank');
 assert.ok(INLET.stubFrom<.7,'stub starts inside the tank wall (radius .7)');
});
test('the air path enters the machine through the same mouth as the hose',()=>{
 const air=airInletPoints(),mouth=inletMouth();
 assert.ok(air.some(p=>v(p).distanceTo(v(mouth))<1e-9));
 assert.deepEqual(air.at(-1),alongInlet(INLET.stubFrom));
});
test('the viewer builds the stub, cuff, hose and air paths from that one module (dry and wet share it)',()=>{
 const s=readFileSync(new URL('../src/views/equipment/viewer.jsx',import.meta.url),'utf8');
 assert.match(s,/hose-inlet\.jsx/);assert.match(s,/inletCentre\(\)/);assert.match(s,/inletHosePoints\(\)/);
 assert.equal((s.match(/\.\.\.airInletPoints\(\)/g)||[]).length,2,'flow and dust curves both start at the inlet');
 assert.doesNotMatch(s,/\[\.55,1\.02,\.56\]/,'no old hand-typed inlet point is left');
});
