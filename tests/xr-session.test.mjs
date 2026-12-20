import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {placementFor,xrAvailable,createXRSession,describeXRError,STANDING_EYE,STAND_AHEAD} from '../src/views/sim3d/xr/session.jsx';
import {createVRPanel,layoutPanel,PANEL_W} from '../src/views/sim3d/xr/panel.jsx';
import {createLifecycle} from '../src/views/sim3d/lifecycle.jsx';

const withXR=async(xr,fn)=>{const had=Object.getOwnPropertyDescriptor(globalThis,'navigator');Object.defineProperty(globalThis,'navigator',{value:{xr},configurable:true,writable:true});try{return await fn();}finally{if(had)Object.defineProperty(globalThis,'navigator',had);else delete globalThis.navigator;}};

const near=(a,b,m)=>assert.ok(Math.abs(a-b)<1e-9,(m||'')+` ${a} vs ${b}`);
const nearP=(a,b)=>{near(a.x,b.x,'x');near(a.y,b.y,'y');near(a.z,b.z,'z');};
test('placementFor moves the origin opposite to the learner: the floor point lands STAND_AHEAD behind standAt, eyes 0.45 m above it',()=>{
 nearP(placementFor([0,0,0],1.6),{x:0,y:1.15,z:-STAND_AHEAD});
 const t=placementFor([0.2,0.9,-0.3],1.6);
 // a point p in the offset space is p - T.position in the base space, so base (0,0,0) is stage point -T
 near(-t.x,0.2);near(-t.z,-0.3+STAND_AHEAD);          // STAND_AHEAD behind (+z of) standAt.z=-0.3
 near(1.6-t.y,0.9+0.45+(1.6-1.6),'eye height above standAt.y');
 nearP(placementFor([0,0,0],1.2),{x:0,y:0.75,z:-STAND_AHEAD});
 assert.ok(!Object.is(placementFor([0,0,0]).x,-0),'no negative zero');
});

test('xrAvailable is true, false or false on a throw',async()=>{
 assert.equal(await withXR({isSessionSupported:async m=>m==='immersive-vr'},xrAvailable),true);
 assert.equal(await withXR({isSessionSupported:async()=>false},xrAvailable),false);
 assert.equal(await withXR({isSessionSupported:async()=>{throw new Error('x');}},xrAvailable),false);
 assert.equal(await withXR({isSessionSupported(){throw new Error('x');}},xrAvailable),false);
 assert.equal(await withXR(undefined,xrAvailable),false);
});

// ---- fakes ----
const pos=(x,y,z)=>({transform:{position:{x,y,z},orientation:{x:0,y:0,z:0,w:1}},radius:0.01});
function fakeSession(inputSources=[]){
 const listeners={};let ended=0;
 return {inputSources,listeners,get endCalls(){return ended;},
  addEventListener(n,f){(listeners[n]??=[]).push(f);},removeEventListener(n,f){listeners[n]=(listeners[n]||[]).filter(x=>x!==f);},
  async end(){ended++;for(const f of listeners.end||[])f({});},fire(n){for(const f of listeners[n]||[])f({});}};
}
function fakeRenderer(){
 const r={loop:null,transforms:[],xr:{enabled:false,type:null,space:null,
  setReferenceSpaceType(t){r.xr.type=t;},async setSession(s){r.xr.session=s;r.xr.space=base;},getReferenceSpace(){return r.xr.space;},setReferenceSpace(s){r.xr.space=s;}},
  setAnimationLoop(f){r.loop=f;}};
 const base={getOffsetReferenceSpace(tr){r.transforms.push(tr.position);return {offset:tr.position,getOffsetReferenceSpace:base.getOffsetReferenceSpace};}};
 return r;
}
const tr=p=>({position:p});
const mk=(extra={})=>{const renderer=fakeRenderer(),life=createLifecycle(),log={ends:0,frames:[],renders:0},session=extra.session||fakeSession();
 const xr={async requestSession(mode,opts){xr.args=[mode,opts];if(extra.reject)throw extra.reject;return session;}};
 const api=createXRSession({renderer,life,standAt:[0,0.8,0],xr,createTransform:tr,onFrame:(dt,t,inputs)=>log.frames.push({dt,t,inputs:JSON.parse(JSON.stringify(inputs))}),render:()=>log.renders++,onEnd:()=>log.ends++});
 return {renderer,life,log,session,api,xr};};

test('start requests immersive-vr, enables the renderer, places the learner and runs the loop; end is idempotent and onEnd fires once',async()=>{
 const {renderer,api,log,session,xr}=mk();
 assert.equal(api.active,false);
 await api.start();await api.start();
 assert.equal(api.active,true);assert.equal(xr.args[0],'immersive-vr');assert.deepEqual(xr.args[1].optionalFeatures,['local-floor','hand-tracking']);
 assert.equal(renderer.xr.enabled,true);assert.equal(renderer.xr.type,'local-floor');assert.equal(typeof renderer.loop,'function');
 nearP(renderer.transforms.at(-1),placementFor([0,0.8,0],STANDING_EYE));
 await api.end();await api.end();
 assert.equal(api.active,false);assert.equal(renderer.xr.enabled,false);assert.equal(renderer.loop,null);assert.equal(log.ends,1);assert.equal(session.endCalls,1);
});

test('the headset ending the session itself still fires onEnd once',async()=>{
 const {renderer,api,log,session}=mk();await api.start();session.fire('end');session.fire('end');
 assert.equal(log.ends,1);assert.equal(api.active,false);assert.equal(renderer.loop,null);
 await api.end();assert.equal(log.ends,1);
});

test('errors become plain sentences and leave nothing running',async()=>{
 for(const [name,re] of [['NotSupportedError',/cannot start/],['SecurityError',/secure/],['NotAllowedError',/not allowed/]]){
  const {api,renderer}=mk({reject:Object.assign(new Error('raw'),{name})});
  await assert.rejects(api.start(),e=>e instanceof Error&&re.test(e.message)&&!/raw|undefined/.test(e.message));
  assert.equal(api.active,false);assert.equal(renderer.xr.enabled,false);
 }
 assert.match(describeXRError(new Error('boom')),/boom/);
 const api=createXRSession({renderer:fakeRenderer(),life:createLifecycle(),standAt:[0,0,0],xr:null});
 await withXR(undefined,()=>assert.rejects(api.start(),/not available/));
});

test('frames turn hand joints and controller poses into inputs in stage coordinates',async()=>{
 const joints=new Map([['thumb-tip',pos(0,1,0)],['index-finger-tip',pos(0.04,1,0.02)],['wrist',pos(0,0.9,0.1)]]);
 const hand={get:n=>joints.get(n)||null};
 const right={handedness:'right',hand};
 const left={handedness:'left',gripSpace:{},gamepad:{buttons:[{pressed:true},{pressed:false}]}};
 const session=fakeSession([right,left]);
 const {renderer,api,log}=mk({session});await api.start();
 const space=renderer.xr.getReferenceSpace();
 const frame={getJointPose:(j)=>j,getPose:()=>pos(0.1,1.2,0.3),getViewerPose:()=>pos(0,1.6+0.8+0.45-1.6,0)};
 renderer.loop(1000,frame);renderer.loop(1016,frame);
 assert.equal(log.frames.length,2);assert.equal(log.renders,2);assert.ok(log.frames[1].dt>0&&log.frames[1].dt<0.1);
 const [l,r]=log.frames[1].inputs;
 assert.equal(l.id,'left');assert.equal(r.id,'right');
 assert.equal(r.kind,'hand');assert.equal(r.tracked,true);assert.deepEqual(r.thumb,[0,1,0]);assert.deepEqual(r.index,[0.04,1,0.02]);assert.deepEqual(r.tip,r.index);
 assert.ok(Math.abs(r.point[0]-0.02)<1e-9&&Math.abs(r.point[2]-0.01)<1e-9);
 assert.equal(l.kind,'controller');assert.equal(l.tracked,true);assert.equal(l.trigger,true);assert.equal(l.squeeze,false);assert.equal(l.thumb,null);
 assert.ok(Math.abs(l.tip[0]-0.1)<1e-9&&l.tip[2]<0.3,'controller point nudged forward (-z)');
 // hand loses tracking
 joints.clear();renderer.loop(1032,frame);
 assert.equal(log.frames[2].inputs[1].tracked,false);
 // a source that disappears is untracked too
 session.inputSources.length=0;renderer.loop(1048,frame);
 assert.deepEqual(log.frames[3].inputs.map(i=>i.tracked),[false,false]);
 assert.ok(space);
});

test('the first real head pose corrects the eye height once',async()=>{
 const {renderer,api}=mk();await api.start();
 const before=renderer.transforms.length;
 const frame={getJointPose:()=>null,getPose:()=>null,getViewerPose:()=>pos(0,1.2+0.8+0.45-1.6,0)};   // a seated learner, 1.2 m eyes
 renderer.loop(0,frame);renderer.loop(16,frame);
 assert.equal(renderer.transforms.length,before+1);
 nearP(renderer.transforms.at(-1),placementFor([0,0.8,0],1.2));
});

test('disposing the lifecycle ends an open session without calling onEnd',async()=>{
 const {api,life,log,session}=mk();await api.start();life.dispose();
 assert.equal(session.endCalls,1);assert.equal(log.ends,0);assert.equal(api.active,false);
});

// ---- panel ----
const fakeCanvasFactory=()=>{const calls={clear:0,fillText:[]};const ctx=new Proxy({},{get(t,k){if(k==='measureText')return s=>({width:String(s).length*14});if(k==='clearRect')return()=>{calls.clear++;};if(k==='fillText')return s=>calls.fillText.push(s);return t[k]??(()=>{});},set(t,k,v){t[k]=v;return true;}});
 return {calls,create:()=>({width:0,height:0,getContext:()=>ctx})};};
const model={eyebrow:'Step',title:'Pull the plug',body:'Switch off and pull the plug out of the wall socket before anything else, then wait.',progress:'Step 2 of 3',buttons:[{id:'back',label:'Back',enabled:true},{id:'next',label:'Next',enabled:true},{id:'off',label:'Off',enabled:false}],choices:[{id:'a',label:'Plug',hint:'Wall socket'},{id:'b',label:'Clip',hint:'Lid'}]};
const touchAt=(panel,item,dz=0.0,id='right')=>{const it=layoutPanel(model).items.find(i=>i.id===item),x=(it.local.x0+it.local.x1)/2,y=(it.local.y0+it.local.y1)/2;return {id,kind:'hand',tracked:true,tip:[x,y,dz]};};

test('panel redraws only when the model changes',()=>{
 const f=fakeCanvasFactory(),panel=createVRPanel({life:createLifecycle(),createCanvas:f.create,now:()=>0});
 const base=f.calls.clear;panel.update(model);const afterFirst=f.calls.clear;assert.equal(afterFirst,base+1);
 panel.update({...model});panel.update(JSON.parse(JSON.stringify(model)));assert.equal(f.calls.clear,afterFirst,'same content, no redraw');
 panel.update({...model,progress:'Step 3 of 3'});assert.equal(f.calls.clear,afterFirst+1);
 assert.ok(f.calls.fillText.includes('Pull the plug'));
 assert.equal(PANEL_W,0.5);
});

test('fingertip touches fire once, are debounced, need the tip to leave, and ignore disabled buttons',()=>{
 let t=0;const f=fakeCanvasFactory(),panel=createVRPanel({life:createLifecycle(),createCanvas:f.create,now:()=>t});
 panel.update(model);panel.setPose([0,1,0],[0,1,1]);   // panel centre at (0,1,0), front facing +z
 const at=(id,dz=0)=>{const i=touchAt(panel,id,dz);return {...i,tip:[i.tip[0],i.tip[1]+1,i.tip[2]]};};
 const away={id:'right',kind:'hand',tracked:true,tip:[5,5,5]};
 assert.equal(panel.hit([at('next',0.2)]),null,'too far in front');
 assert.equal(panel.hit([{...at('next',0.01),tracked:false}]),null,'untracked inputs are ignored');
 t=1000;assert.equal(panel.hit([at('next',0.01)]),'next');
 t=1100;assert.equal(panel.hit([at('next',0.01)]),null,'still touching: no repeat');
 t=3000;assert.equal(panel.hit([at('next',-0.02)]),null,'still touching after the debounce: needs to leave first');
 t=3100;assert.equal(panel.hit([away]),null);
 t=3200;assert.equal(panel.hit([at('next',0.01)]),'next','after leaving and the debounce it fires again');
 t=3300;panel.hit([away]);t=3400;assert.equal(panel.hit([at('back',0.01)]),null,'a different button inside the 0.6 s debounce waits');
 t=4000;assert.equal(panel.hit([at('back',0.01)]),'back','and fires once the debounce has passed');
 t=5000;panel.hit([away]);t=6000;assert.equal(panel.hit([at('off',0.01)]),null,'disabled buttons never fire');
 t=7000;panel.hit([away]);t=8000;assert.equal(panel.hit([at('b',0.01)]),'b','choices fire too');
 assert.equal(panel.hit([away,at('a',0.01)]),null,'a second input is read as well, but the debounce holds');
 t=9000;panel.hit([away]);assert.equal(panel.hit([away,at('a',0.01)]),'a');
});

test('hovering a button redraws it highlighted, once per change',()=>{
 let t=0;const f=fakeCanvasFactory(),panel=createVRPanel({life:createLifecycle(),createCanvas:f.create,now:()=>t});
 panel.update(model);panel.setPose([0,1,0],[0,1,1]);
 const before=f.calls.clear,i=touchAt(panel,'next',0.05);i.tip[1]+=1;
 panel.hit([i]);panel.hit([i]);assert.equal(f.calls.clear,before+1);
});

test('the new modules draw no pictures, open no camera and name no models or hosts',()=>{
 for(const file of ['session','panel']){
  const text=readFileSync(new URL(`../src/views/sim3d/xr/${file}.jsx`,import.meta.url),'utf8');
  assert.doesNotMatch(text,/getUserMedia|<video|XRHandModelFactory|XRControllerModelFactory|new Worker|WebAssembly|https?:\/\/|new Image|TextureLoader|user[- ]friendly|webcam|camera/i,file);
 }
});

test('a controller grabs at its pointing ray (targetRaySpace) plus a few centimetres, not at the grip',async()=>{
 const gripSpace={n:'grip'},rayish={n:'ray'};
 const left={handedness:'left',gripSpace,targetRaySpace:rayish,gamepad:{buttons:[{pressed:false},{pressed:false}]}};
 const {renderer,api,log}=mk({session:fakeSession([left])});await api.start();
 const frame={getJointPose:()=>null,getViewerPose:()=>null,getPose:space=>space===rayish?pos(0.5,1,-0.2):pos(0.1,1.2,0.3)};
 renderer.loop(1000,frame);renderer.loop(1016,frame);
 const l=log.frames[1].inputs[0];
 near(l.tip[0],0.5,'ray x');near(l.tip[1],1,'ray y');near(l.tip[2],-0.2-0.06,'0.06 m along the ray (-z)');
 assert.deepEqual(l.point,l.tip);
});

test('moveTo stands the learner somewhere else and keeps the measured eye height',async()=>{
 const {renderer,api}=mk();await api.start();
 const frame={getJointPose:()=>null,getPose:()=>null,getViewerPose:()=>pos(0,1.2+0.8+0.45-1.6,0)};
 renderer.loop(0,frame);renderer.loop(16,frame);
 const before=renderer.transforms.length;
 api.moveTo([-0.5,0.5,-0.6]);
 assert.equal(renderer.transforms.length,before+1);
 nearP(renderer.transforms.at(-1),placementFor([-0.5,0.5,-0.6],1.2));
});

test('attach moves the drawn hands to the new scene without piling up cleanups, and the InstancedMeshes are freed with the session',async()=>{
 const {api,life}=mk();const a=new THREE.Scene(),b=new THREE.Scene();
 api.attach(a);api.attach(b);assert.equal(a.children.includes(api.group),false);assert.equal(b.children.includes(api.group),true);
 let freed=0;for(const side of api.group.children)if(side.isInstancedMesh)side.addEventListener('dispose',()=>freed++);
 life.dispose();assert.equal(freed,2,'one instance buffer per hand');assert.equal(b.children.includes(api.group),false);
});
