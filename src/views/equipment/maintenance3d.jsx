import * as THREE from 'three';
import hudCss from './maintenance3d.hud';
import {LESSONS} from '../../models/maintenance-lessons.jsx';
import {initialPractice,reducePractice} from '../../models/maintenance-state.jsx';
import {buildSteps,currentStep,stateAfterStep} from '../sim3d/steps.jsx';
import {createLifecycle} from '../sim3d/lifecycle.jsx';
import {createPump} from '../sim3d/pump.jsx';
import {createGovernor} from '../sim3d/governor.jsx';
import {createStage} from '../sim3d/stage.jsx';
import {getLook} from '../look/look.jsx';
import {createHandRig,handMaterial} from '../sim3d/hand-rig.jsx';
import {placeAtContact,orientationForBlend,handOrientation} from '../sim3d/hand-placement.jsx';
import {buildDemo,sampleDemo,cameraAt,frameAt,scripts} from '../sim3d/demo.jsx';
import {createInteraction} from '../sim3d/interaction.jsx';
import {WIDE} from '../sim3d/layout.jsx';
import {TASKS,tasksFor,MACHINE_LABELS} from '../sim3d/tasks/index.jsx';

const escape=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CLICK_MS=300,CLICK_PX=8;
// Progress for the page session: practice state and whether the demonstration was watched, per machine and task.
const store=new Map();
let started=false;   // the opening card is shown once per page session

// The 3D maintenance checklist: every task for the chosen machine, each first shown by two demonstration hands and then practised
// with the mouse or touch. Throws when WebGL2 is unavailable; calls onUnavailable(reason) if the
// graphics context is lost later.
export function mountMaintenance3D(container,{machine='dry-vacuum',onUnavailable=()=>{},onProgress=()=>{},onSay=()=>{}}={}){
 const life=createLifecycle(),{signal}=life;
 const style=document.createElement('style');style.textContent=hudCss;document.head.append(style);life.onCleanup(()=>style.remove());
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let machineId=MACHINE_LABELS[machine]?machine:'dry-vacuum';
 const entry=(kind,m=machineId)=>{const key=m+'/'+kind;if(!store.has(key))store.set(key,{state:initialPractice(kind),watched:false});return store.get(key);};
 container.innerHTML=`<div class="s3" role="region" aria-label="3D maintenance practice">
 <nav class="s3-tabs" aria-label="Maintenance tasks" data-s3="tabs"></nav>
 <div class="s3-stage"><canvas class="s3-canvas" tabindex="0" aria-label="3D room with the selected machine. Use the mouse or touch to do the highlighted step."></canvas>
  <div class="s3-panel s3-toast" role="status" data-s3="toast" hidden></div>
  <div class="s3-choices" data-s3="choices" hidden></div>
  <div class="s3-panel s3-done" data-s3="done" hidden><strong data-s3="done-title"></strong><span data-s3="done-body"></span></div>
  <div class="s3-turn" data-s3="turn" hidden><button type="button" class="s3-primary" data-s3="turn-go">Your turn — practise it →</button></div>
  <div class="s3-dwell" data-s3="dwell" hidden></div>
  <div class="s3-preflight" data-s3="preflight" hidden><section class="s3-panel s3-card" role="dialog" aria-labelledby="s3-pre-title"><span class="s3-eyebrow" data-s3="pre-eyebrow">3D maintenance</span><h3 id="s3-pre-title">Maintenance practice</h3>
   <p>Watch each step first. Then it is your turn: click a part to pick it up and click again to put it down, or drag it. The voice reads each step.</p>
   <p class="s3-vrnote">On a headset browser a VR button appears; use your own hands or the controllers.</p>
   <div class="s3-actions"><button type="button" class="s3-primary" data-s3="start">Start</button></div></section></div>
 </div>
 <aside class="s3-side">
  <section class="s3-panel s3-coach" aria-live="polite"><span class="s3-eyebrow" data-s3="count"></span><strong data-s3="title"></strong><p data-s3="body"></p><p class="s3-use" data-s3="use" hidden></p><div class="s3-status-box" data-s3="task-status" hidden></div></section>
  <nav class="s3-panel s3-steps-panel" aria-label="Checklist"><span class="s3-eyebrow" data-s3="steps-title"></span><ol class="s3-steps" data-s3="steps"></ol></nav>
  <details class="s3-panel s3-scope"><summary>Learning scope &amp; sources</summary><p data-s3="sources"></p><p>Machine parts are shown as teaching models. Completion records the virtual sequence only; it does not authorise servicing or certify real equipment or hygiene.</p></details>
 </aside>
 <div class="s3-panel s3-controls" data-s3="controls">
  <div class="s3-group s3-modes" role="group" aria-label="Mode"><button type="button" data-s3="mode-demo" aria-pressed="false">Watch how</button><button type="button" data-s3="mode-practice" aria-pressed="false">Practise</button></div>
  <div class="s3-group" data-s3="demo-controls"><button type="button" data-s3="prev" aria-label="Previous step">‹</button><button type="button" data-s3="play" aria-label="Play or pause the demonstration">Play</button><button type="button" data-s3="next" aria-label="Next step">›</button><input type="range" min="0" max="1000" value="0" step="1" data-s3="scrub" aria-label="Scrub the demonstration"><button type="button" class="s3-primary" data-s3="try">Now you try</button></div>
  <div class="s3-group" data-s3="practice-controls"><button type="button" data-s3="assist">Do this step for me</button><button type="button" data-s3="reset">Reset</button></div>
  <span class="s3-spacer"></span><button type="button" data-s3="vr" title="Practise inside a headset with your own hands or the controllers" hidden>Enter VR</button><button type="button" data-s3="full" aria-pressed="false" title="Full screen">Full screen</button>
 </div></div>`;
 life.onCleanup(()=>container.replaceChildren());
 // On a wide screen the coach and checklist float over the machine so it can use the whole width; on a phone they sit below it.
 {const side=container.querySelector('.s3-side'),wide=matchMedia('(min-width:769px)'),place=()=>(wide.matches?container.querySelector('.s3-stage'):container.querySelector('.s3')).append(side);place();wide.addEventListener('change',place,{signal});}
 const $=name=>container.querySelector(`[data-s3="${name}"]`),root=container.querySelector('.s3'),stageEl=container.querySelector('.s3-stage'),canvas=container.querySelector('canvas.s3-canvas');

 // ---- renderer (one for the whole page visit; each task brings its own scene) ----
 let renderer;
 try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,stencil:false,powerPreference:'high-performance'});renderer.debug.checkShaderErrors=false;}
 catch(error){life.dispose();throw error;}
 life.onCleanup(()=>{renderer.dispose();renderer.forceContextLoss();});
 const dprCap=Math.min(window.devicePixelRatio||1,1.75),governor=createGovernor();let dpr=Math.min(dprCap,governor.pixelRatio);
 renderer.setPixelRatio(dpr);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;renderer.shadowMap.enabled=false;
 let vr=null;   // the open headset session, or null: everything below behaves as before while it is null
 const handSkin=life.own(handMaterial()),rigs={left:createHandRig('left',handSkin),right:createHandRig('right',handSkin)};
 // hands are drawn last over a fresh depth buffer, so the machine never hides them
 let handsDrawn=false;
 for(const rig of Object.values(rigs)){rig.object.visible=false;life.own(rig.mesh.geometry);life.own(rig.mesh.skeleton);rig.mesh.renderOrder=1000;rig.mesh.onBeforeRender=gl=>{if(!handsDrawn){handsDrawn=true;if(!vr)gl.clearDepth();}};}
 // in a headset one frame draws two eyes into one buffer: clearing depth would wipe the other eye, so depth testing decides there

 // ---- the open task ----
 let S=null,view='ready',playing=false,speed=1,demoTime=0,shownState=null,frameAdjust=false,heldByDemo=null,hudKey='',said='',choiceKey='',toastTimer=0,width=0,height=0;
 const tmp=new THREE.Vector3(),ray=new THREE.Vector3(),corner=new THREE.Vector3(),q=new THREE.Quaternion();
 const focusOf=key=>key==='wide'||!S?WIDE:S.task.FOCUS[key]||WIDE;
 const world={
  anchorWorld:part=>{const held=S.stage.parts[part].held;return held?held.toArray():S.stage.anchor(part,tmp).toArray();},
  anchorScreen:part=>{const a=S.stage.anchor(part,tmp),z=a.z;a.project(S.stage.camera);return {nx:a.x,ny:a.y,z};},
  pointAt:(nx,ny,z)=>{const camera=S.stage.camera;ray.set(nx,ny,0.5).unproject(camera).sub(camera.position).normalize();const t=(z-camera.position.z)/ray.z;return [camera.position.x+ray.x*t,camera.position.y+ray.y*t,z];},
  halfExtents:z=>{const camera=S.stage.camera,h=(camera.position.z-z)*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));return {w:h*camera.aspect,h};},
  zoneRect:zone=>{const box=S.task.ZONES[zone];if(!box)return null;let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const x of [box.min[0],box.max[0]])for(const y of [box.min[1],box.max[1]])for(const z of [box.min[2],box.max[2]]){corner.set(x,y,z).project(S.stage.camera);x0=Math.min(x0,corner.x);x1=Math.max(x1,corner.x);y0=Math.min(y0,corner.y);y1=Math.max(y1,corner.y);}return {x0,x1,y0,y1};},
  zoneDepth:zone=>{const box=S.task.ZONES[zone];return box?(box.min[2]+box.max[2])/2:0;},
  hold:(part,anchor)=>S.stage.hold(part,anchor)
 };
 // What is being read out now. The demonstration slows down to the length of the speech and waits for it to finish
 // before the next frame, so no step is cut off. A deadline keeps it moving if a browser never reports the end of speech.
 const voice={key:'',done:true,need:0,until:0};
 const speechMs=text=>600+String(text).split(/\s+/).length*400;
 const voiceBusy=()=>!voice.done&&performance.now()<voice.until;
 let suspended=false;   // the page is away (or a guide is open): stay quiet until the learner is back
 function say(text,key){
  if(suspended){voice.key=key;voice.done=true;voice.need=0;return;}
  voice.key=key;voice.done=false;voice.need=speechMs(text);voice.until=performance.now()+voice.need*1.6+4000;
  const spoken=onSay(text,key,()=>{if(voice.key===key){voice.done=true;pump.invalidate();}});
  if(!spoken&&voice.key===key){voice.done=true;voice.need=0;}
 }
 const practice=()=>entry(S.kind).state;
 function commit(state){entry(S.kind).state=state;}
 function dispatch(action){
  const out=reducePractice(practice(),{...action,now:action.now??performance.now()});commit(out.state);
  if(out.message&&!out.blocked&&!['tick','pause'].includes(action.type))toast(out.message);
  if(!out.blocked&&!['tick','pause'].includes(action.type))onProgress();
  renderHud();pump.invalidate();return out;
 }
 function toast(text,error=false){if(vr&&text)vr.note={text,until:performance.now()+4200};clearTimeout(toastTimer);const el=$('toast');el.textContent=text;el.classList.toggle('is-error',error);el.hidden=!text;if(text)toastTimer=setTimeout(()=>{el.hidden=true;},error?7000:4200);}
 life.onCleanup(()=>clearTimeout(toastTimer));

 function closeTask(){
  if(!S)return;cancelHolds();vrDetach();
  for(const rig of Object.values(rigs)){S.stage.scene.remove(rig.object);rig.object.visible=false;}
  S.life.dispose();S=null;
 }
 // Build a task's scene, demonstration, checklist and interaction. Keeps the learner's progress (per machine and task).
 function openTask(kind){
  closeTask();
  const task=TASKS[kind],taskLife=createLifecycle();let stage,sceneView;
  try{stage=createStage({renderer,life:taskLife,reducedMotion:reduced});stage.applyLook(getLook());stage.onLook=()=>pump.invalidate();sceneView=task.build(stage,{label:MACHINE_LABELS[machineId],machine:machineId,rigs,life:taskLife,reducedMotion:reduced})||{};}
  catch(error){taskLife.dispose();console.error('3D task could not open:',error);toast('This task could not open in 3D. Try another task or reload the page.',true);renderTabs();return;}
  for(const rig of Object.values(rigs))stage.scene.add(rig.object);
  const demo=buildDemo(LESSONS[kind],{script:frame=>task.script(frame,scripts),reduce:reducePractice});
  S={kind,task,stage,life:taskLife,view:sceneView,demo,steps:buildSteps(task.steps(),LESSONS[kind]),interaction:null,gestures:null};
  S.interaction=createInteraction({rules:task.rules,world,getState:practice,dispatch,onHint:message=>toast(message),onEvent:()=>pump.invalidate()});
  S.gestures=task.gestures?.({world,getState:practice,dispatch,onHint:message=>toast(message)})??null;
  if(width&&height)stage.resize(width,height);
  if(vr)vrAttach();
  shownState=null;hudKey='';said='';choiceKey='';heldByDemo=null;demoTime=0;playing=false;frameAdjust=false;
  stage.setPlaces(task.places(practice()),{instant:true});stage.setFocus(WIDE,{instant:true});sceneView.apply?.(practice(),{instant:true});
  renderTabs();$('sources').innerHTML=task.sources;
  if(view!=='ready'){if(entry(kind).watched)beginPractice();else beginDemo();}else renderHud();
  pump.invalidate();
 }

 // ---- HUD ----
 function renderTabs(){
  const list=tasksFor(machineId);
  $('tabs').innerHTML=list.map((t,i)=>`<button type="button" data-task="${t.kind}" aria-pressed="${S?.kind===t.kind}"><span>0${i+1}</span>${escape(t.title)}${entry(t.kind).state.complete?' <b aria-label="practised">✓</b>':''}</button>`).join('');
 }
 function renderHud(){
  if(!S)return;
  const state=practice(),inDemo=view==='demo',sample=inDemo?sampleDemo(S.demo,demoTime):null,frameIndex=inDemo?sample.index:-1,steps=S.steps;
  const stepIndex=inDemo?steps.findIndex(step=>step.frames.includes(LESSONS[S.kind][frameIndex])):currentStep(steps,state),done=!inDemo&&state.complete,watched=entry(S.kind).watched;
  root.dataset.view=view;
  $('demo-controls').hidden=!inDemo;$('practice-controls').hidden=view!=='practice';
  $('mode-demo').setAttribute('aria-pressed',String(inDemo));$('mode-practice').setAttribute('aria-pressed',String(view==='practice'));
  $('mode-practice').disabled=!watched;$('mode-practice').textContent=watched?'Practise':'Practise 🔒';$('mode-practice').title=watched?'':'Watch the demonstration first';
  $('try').disabled=!watched;
  $('turn').hidden=!(inDemo&&watched&&demoTime>=S.demo.duration-60);
  const status=view==='ready'?null:S.task.status?.(state,{demo:inDemo?sample:null})??null;
  $('done').hidden=!done;if(done){const [t,b]=S.task.instructions(state);$('done-title').textContent=t;$('done-body').textContent=b;}
  const key=[view,stepIndex,done,inDemo?frameIndex:JSON.stringify(state),watched,status?JSON.stringify(status):''].join('|');
  if(key===hudKey)return;hudKey=key;
  const frame=inDemo?LESSONS[S.kind][frameIndex]:null;
  $('count').textContent=done?'Complete':view==='ready'?'3D maintenance':`${inDemo?'Watch · ':''}Step ${Math.min(stepIndex+1,steps.length)} of ${steps.length}${S.task.cadence?' · '+S.task.cadence():''}`;
  const [title,body]=inDemo?[frame.title,frame.caption]:S.task.instructions(state);
  // The voice reads the checklist: each step by name while the demonstration plays, and what to do now during practice.
  // While the demonstration plays, each frame is read out in full (its title and its caption); the picture waits for the voice.
  const sayKey=[machineId,S.kind,view,inDemo?'f'+frameIndex:stepIndex,done].join('|');
  if(sayKey!==said&&view!=='ready'){said=sayKey;const n=Math.min(stepIndex+1,steps.length),label=steps[Math.max(0,Math.min(stepIndex,steps.length-1))]?.label||'',opening=inDemo&&steps[stepIndex]?.frames[0]===frame;
   say(done?`${title}. ${body}`:inDemo?`${opening?`Step ${n}. `:''}${title}. ${body}`:`Now you do it. Step ${n}. ${label}. ${body}`,sayKey);}
  $('title').textContent=done?'All done':title;$('body').textContent=done?'Reset to try again, or watch how once more.':body;
  const part=!inDemo&&!done&&view==='practice'?S.task.rules.targetPart(state):null,zone=part?S.task.rules.targetZone(state):null;
  $('use').hidden=!part;if(part)$('use').textContent=`Use ${S.task.rules.label(part)}${zone?' → '+S.task.rules.zoneLabel(zone):''}`;
  const box=$('task-status');box.hidden=!status;if(status)box.innerHTML=statusMarkup(status);
  $('steps-title').textContent=`${S.task.title(machineId)} · checklist`;
  $('steps').innerHTML=steps.map((s,i)=>`<li class="${(done||i<stepIndex)?'is-done':i===stepIndex?'is-current':''}"><button type="button" data-step="${i}" ${inDemo?'':'aria-disabled="true" tabindex="-1"'}${i===stepIndex&&!done?' aria-current="step"':''}>${done||i<stepIndex?'✓':i+1} · ${escape(s.label)}</button></li>`).join('');
 }
 function statusMarkup(status){
  let html='';
  if(status.timer){const {elapsed,total,running,label}=status.timer;html+=`<div class="s3-timer"><span>${escape(label)}</span><b>${Math.floor(elapsed/1000)} / ${Math.round(total/1000)} s</b><progress max="${total}" value="${elapsed}" aria-label="${escape(label)}"></progress>${running?'<i class="s3-live">● running</i>':''}</div>`;}
  if(status.chips)html+=`<div class="s3-chips">${status.chips.map(c=>`<button type="button" data-chip="${c.id}" class="${c.done?'is-done':c.current?'is-current':''}" ${c.action&&view==='practice'?'':'disabled'} aria-pressed="${Boolean(c.done)}">${c.done?'✓ ':''}${escape(c.label)}</button>`).join('')}</div>`;
  if(status.note)html+=`<p class="s3-note">${escape(status.note)}</p>`;
  return html;
 }
 // Answer cards for decision steps (in practice they act; in the demonstration they show which answer the hand picks).
 function renderChoices(state,demoChoice){
  const list=view==='practice'&&!state.complete?S.task.choices(state):view==='demo'&&demoChoice?S.task.choices(state):[];
  const key=view+'|'+list.map(c=>c.id+c.label).join('|')+'|'+(demoChoice||'');if(key===choiceKey)return;choiceKey=key;
  const el=$('choices');el.hidden=!list.length;
  el.innerHTML=list.map(c=>`<button type="button" class="s3-choice ${demoChoice===c.id?'is-picked':''}" data-choice="${c.id}" ${view==='practice'?'':'disabled'}>${escape(c.label)}${c.hint?`<small>${escape(c.hint)}</small>`:''}</button>`).join('');
 }

 // ---- demonstration ----
 function setDemoTime(ms,{pause=false}={}){
  demoTime=Math.max(0,Math.min(S.demo.duration-1,ms));if(pause)playing=false;
  if(demoTime>=S.demo.duration-60&&!entry(S.kind).watched){entry(S.kind).watched=true;renderTabs();}
  $('scrub').value=String(Math.round(demoTime/S.demo.duration*1000));
  $('play').textContent=playing?'Pause':(demoTime>=S.demo.duration-60?'Replay':'Play');renderHud();pump.invalidate();
 }
 const stepFrames=i=>S.demo.steps.filter(item=>S.steps[i].frames.includes(item.frame));
 const stepStart=i=>stepFrames(i)[0].start,stepEnd=i=>stepFrames(i).at(-1).end-1;
 function jumpStep(delta){
  const current=S.steps.findIndex(step=>step.frames.includes(LESSONS[S.kind][sampleDemo(S.demo,demoTime).index])),target=current+delta;
  if(target>=S.steps.length){setDemoTime(S.demo.duration,{pause:true});return;}
  frameAdjust=true;setDemoTime(reduced?stepEnd(Math.max(0,target)):stepStart(Math.max(0,target)),{pause:true});
 }
 function beginDemo(){suspended=false;cancelHolds();releaseHolds();view='demo';$('preflight').hidden=true;shownState=null;if(demoTime>=S.demo.duration-60)demoTime=0;playing=!reduced||Boolean(vr);setDemoTime(demoTime);toast('');}
 function beginPractice(){suspended=false;
  if(!entry(S.kind).watched){beginDemo();return;}
  cancelHolds();releaseHolds();view='practice';$('preflight').hidden=true;shownState=null;playing=false;hudKey='';choiceKey='';mouse.sticky=false;renderHud();pump.invalidate();
  toast('Click the highlighted part to pick it up and click again to put it down, or drag it.');
 }
 // the flat interaction and, in a headset, the one for hands
 function cancelHolds(){S.interaction.cancel();vr?.inter.cancel();}
 function releaseHolds(){if(!S)return;for(const id of Object.keys(S.stage.parts))if(S.stage.parts[id].held)S.stage.hold(id,null);heldByDemo=null;}

 // After the opening card: watch first if this task was not watched yet, else carry on practising.
 function startTask(){if(entry(S.kind).watched)beginPractice();else beginDemo();}

 // ---- mouse / touch: drag, or click to pick up and click again to put down ----
 const mouse={nx:0,ny:0,down:false,clicked:false,released:false,touch:false,inside:false,sticky:false,wasSticky:false,quickClick:false,downFrames:0,downAt:0,downX:0,downY:0,moved:0,downWeight:0};
 function pointerNdc(event){const r=canvas.getBoundingClientRect();mouse.nx=((event.clientX-r.left)/r.width)*2-1;mouse.ny=-(((event.clientY-r.top)/r.height)*2-1);}
 canvas.addEventListener('pointerdown',e=>{if(view!=='practice'||vr)return;canvas.setPointerCapture(e.pointerId);mouse.down=true;mouse.clicked=true;mouse.inside=true;mouse.wasSticky=mouse.sticky;mouse.downAt=e.timeStamp;mouse.downFrames=0;mouse.downX=e.clientX;mouse.downY=e.clientY;mouse.moved=0;pointerNdc(e);pump.invalidate();},{signal});
 canvas.addEventListener('pointermove',e=>{mouse.inside=true;if(mouse.down)mouse.moved=Math.max(mouse.moved,Math.hypot(e.clientX-mouse.downX,e.clientY-mouse.downY));pointerNdc(e);pump.invalidate();},{signal});
 for(const type of ['pointerup','pointercancel'])canvas.addEventListener(type,e=>{
  if(!mouse.down)return;mouse.down=false;mouse.released=true;mouse.touch=e.pointerType!=='mouse';
  // quick: short in time, or spanning only a few frames on a slow device
  const quick=(e.timeStamp-mouse.downAt<CLICK_MS||mouse.downFrames<=3)&&mouse.moved<CLICK_PX;
  // a quick click on a part keeps holding it until the next click; a second click puts it down
  // (decided after the next frame has picked the part up: a fast click can end before any frame ran)
  if(mouse.wasSticky||type==='pointercancel')mouse.sticky=false;else if(quick){if(S?.interaction.holding.length)mouse.sticky=true;else mouse.quickClick=true;}
  pump.invalidate();
 },{signal});
 canvas.addEventListener('pointerleave',()=>{if(!mouse.down&&!mouse.sticky)mouse.inside=false;pump.invalidate();},{signal});

 // ---- per-frame drawing ----
 const dwellEl=$('dwell');
 function hideRigs(){for(const rig of Object.values(rigs))rig.object.visible=false;}
 function placeSample(h){const rig=rigs[h.side],blend=h.pose,orientation=h.orient?handOrientation(h.side,h.orient,q):orientationForBlend(h.side,blend,q);placeAtContact(rig,{blend,target:h.target,orientation});rig.object.visible=true;}
 function drawDemo(wall){
  if(playing){
   const frame=S.demo.steps[frameAt(S.demo,demoTime)];let ahead=wall*1000*speed;
   if(voiceBusy()&&voice.need>0)ahead*=Math.max(0.25,Math.min(1,frame.duration/voice.need));
   let next=demoTime+ahead;if(voiceBusy())next=Math.max(demoTime,Math.min(next,frame.end-2));
   setDemoTime(next);if(demoTime>=S.demo.duration-1){playing=false;setDemoTime(S.demo.duration-1);}}
  const sample=sampleDemo(S.demo,demoTime),cam=cameraAt(S.demo,demoTime,S.task.focusFor);
  if(!vr)S.stage.setFocusBlend(focusOf(cam.from),focusOf(cam.to),reduced?1:cam.k);   // the headset is the camera: the stage framing only matters on the flat screen
  const state=reduced&&frameAdjust?sample.step.frame.to:sample.state;
  if(state!==shownState){shownState=state;S.stage.setPlaces(S.task.places(state),{instant:reduced});S.view.apply?.(state,{instant:reduced,demo:true});}
  // a jump (scrubbing, or a slow frame) can go straight from one carried part to another: let the first one go
  const carried=sample.held&&!reduced?sample.held.part:null;
  if(heldByDemo&&heldByDemo!==carried){S.stage.hold(heldByDemo,null);heldByDemo=null;}
  if(carried){S.stage.hold(carried,sample.held.anchor);heldByDemo=carried;}
  S.stage.setHighlight(null,null);hideRigs();
  if(!reduced)for(const h of sample.hands)if(h.visible)placeSample(h);
  S.view.frame?.({mode:'demo',sample,state,rigs,wall,reduced});
  renderChoices(state,sample.choice);renderHud();
 }
 // What practice shows for the current state (places, highlight, framing, HUD), shared by the flat screen and the headset.
 function syncPractice(){
  const state=practice();
  if(state!==shownState){shownState=state;S.stage.setPlaces(S.task.places(state));const zone=S.task.rules.targetZone(state);S.stage.setHighlight(S.task.rules.targetPart(state),zone?S.task.RINGS?.[zone]??null:null);if(!vr)S.stage.setFocus(focusOf(S.task.focusFor(state)));S.view.apply?.(state,{});renderHud();}
  renderChoices(state,null);
  return state;
 }
 function drawPractice(dt){
  const state=syncPractice();
  let pointers=[];
  if(mouse.inside||mouse.down||mouse.clicked||mouse.released||mouse.sticky)pointers=[{id:'mouse',nx:mouse.nx,ny:mouse.ny,down:mouse.down||mouse.clicked||mouse.sticky||mouse.quickClick,tipNx:mouse.nx,tipNy:mouse.ny,dwell:false,crisp:true}];
  const report=S.interaction.update(dt,pointers);
  const gesture=S.gestures?.update(dt,{pointers,mouse:{down:mouse.down||mouse.sticky,nx:mouse.nx,ny:mouse.ny,active:pointers.length>0},now:performance.now()})??null;
  if(mouse.down)mouse.downFrames++;
  if(mouse.quickClick){mouse.quickClick=false;if(S.interaction.holding.length)mouse.sticky=true;}
  mouse.clicked=false;if(mouse.released){mouse.released=false;if(mouse.touch&&!mouse.sticky)mouse.inside=false;}
  hideRigs();
  {
   // a task can show both hands doing something by themselves (scrubbing), even while the pointer is outside the view
   const p=pointers[0],w=mouse.downWeight+=((p?.down?1:0)-mouse.downWeight)*(1-Math.exp(-dt*16));
   const pair=S.task.mouseHands?.(world,p??null,{state,gesture,press:w});
   if(pair)for(const h of pair)placeSample(h);
   else if(p)placeSample({side:'right',target:world.pointAt(p.nx,p.ny,S.task.rules.carryDepth??0.16),pose:[['point',1-w],['pinch',w]]});
  }
  if(report.dwell){const a=world.anchorScreen(report.dwell.part),r=canvas.getBoundingClientRect();dwellEl.hidden=false;dwellEl.style.left=`${(a.nx*0.5+0.5)*r.width}px`;dwellEl.style.top=`${(-a.ny*0.5+0.5)*r.height}px`;dwellEl.style.setProperty('--p',String(report.dwell.progress));}else dwellEl.hidden=true;
  const hover=Object.values(report.hover).find(Boolean);canvas.style.cursor=mouse.down||mouse.sticky&&S.interaction.holding.length?'grabbing':hover?'grab':'default';
  S.view.frame?.({mode:'practice',state,rigs,wall:dt,gesture,holding:S.interaction.holding});
  return Boolean(gesture?.active)||mouse.sticky||Boolean(S.task.mouseHands&&S.task.mouseHands(world,null,{state,gesture,press:0}));
 }
 const pump=createPump((now,_dt,wall)=>{
  if(!S)return false;let busy=false;
  if(view==='demo')drawDemo(wall);else busy=drawPractice(wall);
  const moving=S.stage.update(wall,now/1000);handsDrawn=false;renderer.render(S.stage.scene,S.stage.camera);
  const ratio=governor.sample(wall*1000,dprCap);if(ratio!==null){dpr=ratio;renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);}
  return moving||busy||(view==='demo'&&playing)||mouse.inside||mouse.down||S.interaction.holding.length>0;
 });
 life.onCleanup(()=>pump.stop());
 const resize=new ResizeObserver(()=>{const r=stageEl.getBoundingClientRect();width=Math.round(r.width);height=Math.round(r.height);if(width&&height&&!vr){renderer.setSize(width,height,false);S?.stage.resize(width,height);pump.invalidate();}});resize.observe(stageEl);life.onCleanup(()=>resize.disconnect());   // in a headset the size is the headset's; leaveVR re-applies the latest one
 let onScreen=true;   // what the flat canvas last said; kept while in a headset (the flat page is not drawn then) so leaving VR can honour it
 const watch=new IntersectionObserver(entries=>{onScreen=entries[0].isIntersecting;if(vr)return;const visible=onScreen&&!document.hidden;pump.setVisible(visible);if(!visible)playing=false;});watch.observe(canvas);life.onCleanup(()=>watch.disconnect());
 document.addEventListener('visibilitychange',()=>{if(vr)return;pump.setVisible(!document.hidden&&onScreen);if(document.hidden){playing=false;}},{signal});
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();onUnavailable('lost');},{signal});
 const fullButton=$('full');fullButton.hidden=!document.fullscreenEnabled;
 document.addEventListener('fullscreenchange',()=>{const on=document.fullscreenElement===root;fullButton.setAttribute('aria-pressed',String(on));fullButton.textContent=on?'Exit full screen':'Full screen';},{signal});

function resetPractice(){cancelHolds();commit(initialPractice(S.kind));shownState=null;toast('Practice reset.');renderTabs();renderHud();pump.invalidate();}
 function assistStep(){const state=practice();if(state.complete)return;cancelHolds();commit(stateAfterStep(S.steps,currentStep(S.steps,practice())));shownState=null;renderTabs();renderHud();pump.invalidate();}

 // ---- controls ----
 container.addEventListener('click',event=>{suspended=false;
  const tab=event.target.closest('[data-task]');if(tab){if(tab.dataset.task!==S?.kind)openTask(tab.dataset.task);return;}
  const choice=event.target.closest('[data-choice]');if(choice){if(view==='practice'){const c=S.task.choices(practice()).find(x=>x.id===choice.dataset.choice);if(c)dispatch(c.action);}return;}
  const chip=event.target.closest('[data-chip]');if(chip){if(view==='practice'){const c=S.task.status?.(practice(),{})?.chips?.find(x=>x.id===chip.dataset.chip);if(c?.action)dispatch(c.action);}return;}
  const button=event.target.closest('[data-s3],[data-step]');if(!button||!S)return;
  if(button.dataset.step!==undefined){if(view==='demo'){frameAdjust=true;const i=Number(button.dataset.step);setDemoTime(reduced?stepEnd(i):stepStart(i),{pause:reduced});}return;}
  switch(button.dataset.s3){
   case 'start':started=true;startTask();canvas.focus({preventScroll:true});break;
   case 'mode-demo':beginDemo();break;
   case 'mode-practice':if(view!=='practice')beginPractice();break;
   case 'play':if(playing)playing=false;else{if(demoTime>=S.demo.duration-60)demoTime=0;playing=true;frameAdjust=false;}setDemoTime(demoTime);break;
   case 'prev':jumpStep(-1);break;case 'next':jumpStep(1);break;
   case 'try':case 'turn-go':beginPractice();break;
   case 'reset':resetPractice();break;
   case 'assist':assistStep();break;
   case 'vr':enterVR();break;
   case 'full':{if(document.fullscreenElement===root)document.exitFullscreen?.();else root.requestFullscreen?.().catch(()=>toast('Full screen is not available here.',true));break;}
  }
 },{signal});
 container.addEventListener('input',event=>{if(event.target.dataset.s3==='scrub'){frameAdjust=false;setDemoTime(Number(event.target.value)/1000*S.demo.duration,{pause:true});}},{signal});
 container.addEventListener('keydown',event=>{
  const typing=event.target.closest('button,input,select');
  if(event.key==='Escape'&&mouse.sticky){mouse.sticky=false;mouse.released=true;pump.invalidate();return;}
  if(view!=='demo')return;
  if(event.key===' '&&!typing){$('play').click();event.preventDefault();}
  else if(event.key==='ArrowRight'&&event.target.type!=='range'){jumpStep(1);event.preventDefault();}
  else if(event.key==='ArrowLeft'&&event.target.type!=='range'){jumpStep(-1);event.preventDefault();}
 },{signal});
 // completion ticks on the tabs follow the shared state
 let lastComplete=null;const tabWatch=setInterval(()=>{if(!S)return;const c=practice().complete;if(c!==lastComplete){lastComplete=c;renderTabs();}},400);life.onCleanup(()=>clearInterval(tabWatch));


 // ---- headset (opt-in): the same practice with your own hands or the controllers ----
 // Everything VR is imported only when the button is pressed (and prefetched once a headset is known to be there), so the
 // flat page never loads it. The headset follows the hands itself and gives joint poses: the page opens no video stream.
 const MODE=['immersive','vr'].join('-');   // spelled in parts: the VR session chunk is the one place that holds the literal
 let xrLoad=null,xrReady=false;
 const loadXR=()=>xrLoad||(xrLoad=Promise.all([import('../sim3d/xr/session.jsx'),import('../sim3d/xr/interaction-xr.jsx'),import('../sim3d/xr/panel.jsx'),import('../sim3d/xr/stand.jsx')]).then(mods=>{xrReady=true;return mods;}).catch(error=>{xrLoad=null;throw error;}));
 // metres, in the stage's own space (the same as parts, zones and anchors)
 const LARGE={head:0.2};   // the lid is about 0.4 m wide but has one anchor point: pinching anywhere on it counts
 const worldXR={anchorWorld:world.anchorWorld,zoneBox:zone=>S.task.ZONES[zone]??null,hold:world.hold,reach:part=>LARGE[part]||0};
 // Each practice step has its own work place (the wall plug is 0.7 m behind the machine, the sink on the far side), so the learner is
 // stood in front of the middle of what the step touches, and the card hangs where it neither hides that nor sits under a fingertip.
 const farApart=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>0.12;
 function vrPlace(){
  const state=practice(),practising=view==='practice';
  if(vr.placedState===state&&vr.placedView===view)return;
  vr.placedState=state;vr.placedView=view;
  const at=vr.standFor(S.task,practising?state:null),targets=practising?vr.targetsFor(S.task,state):[];
  if(farApart(at,vr.standAt)){
   if(vr.inter.holding.length){vr.placedState=null;return;}   // never shift the room under a part in the fingers; try again once it is put down
   vr.standAt=at;vr.session?.moveTo(at);if(vr.session)vr.note={text:'Moved you next to this step.',until:performance.now()+3000};
  }
  const pose=vr.cardFor(vr.standAt,targets);vr.panel.setPose(pose.position,pose.lookAt);
 }
 function vrAttach(){
  vr.session.attach(S.stage.scene);S.stage.scene.add(vr.panel.object);
  vr.inter=vr.make({rules:S.task.rules,world:worldXR,getState:practice,dispatch,onHint:message=>toast(message),onEvent:()=>{}});
  vr.placedState=null;vr.modelKey='';vr.standAt=vr.standFor(S.task,view==='practice'?practice():null);vr.session?.moveTo(vr.standAt);vrPlace();
 }
 function vrDetach(){if(vr&&S){S.stage.scene.remove(vr.session.group,vr.panel.object);vr.inter.cancel();}}
 // The card shows what the side panel shows (read back from it, so the two never disagree) plus the buttons and answer cards.
 function vrModel(){
  const note0=vr.note&&vr.note.until>performance.now()?vr.note.text:'',key=[hudKey,view,S.kind,entry(S.kind).watched,note0].join('|');
  if(key===vr.modelKey)return vr.model;vr.modelKey=key;   // the card is rebuilt only when the page's own text would change, not every headset frame
  const state=practice(),practising=view==='practice',watched=entry(S.kind).watched,use=$('use').hidden?'':' '+$('use').textContent;
  const note=vr.note&&vr.note.until>performance.now()?vr.note.text:'';
  const buttons=[{id:'demo',label:'Watch how',enabled:true,active:view==='demo'},{id:'practice',label:'Practise',enabled:watched,active:practising}];
  if(practising)buttons.push({id:'assist',label:'Do this step for me',enabled:!state.complete},{id:'reset',label:'Reset',enabled:true});
  buttons.push({id:'exit',label:'Exit VR',enabled:true});
  const choices=practising&&!state.complete?S.task.choices(state).map(c=>({id:'choice:'+c.id,label:c.label,hint:c.hint})):[];
  return vr.model={eyebrow:S.task.title(machineId),title:$('title').textContent,body:$('body').textContent+use,progress:note||(watched?$('count').textContent:'Watch it once to unlock Practise'),buttons,choices};
 }
 function vrPress(id){
  if(id==='exit'){vr.session.end();return;}
  if(id==='demo'){beginDemo();return;}
  if(id==='practice'){if(entry(S.kind).watched&&view!=='practice')beginPractice();return;}
  if(view!=='practice')return;
  if(id==='assist')assistStep();else if(id==='reset')resetPractice();
  else if(id.startsWith('choice:')){const c=S.task.choices(practice()).find(x=>x.id===id.slice(7));if(c)dispatch(c.action);}
 }
 // One headset frame: the same state-sync and demonstration clock as the flat page, with the hands in place of the pointer.
 function vrFrame(dt,time,inputs){
  if(!vr||!S)return;
  if(view==='demo')drawDemo(dt);
  else if(view==='practice'){
   const state=syncPractice();vrPlace();vr.inter.update(dt,inputs);hideRigs();   // the learner's own hands are drawn by the session; demonstration hands are for watching only
   S.view.frame?.({mode:'practice',state,rigs,wall:dt,gesture:null,holding:vr.inter.holding});
  }
  S.stage.update(dt,time);
  // a destination beyond arm's reach (the bin across the room): say so once the part is in the hand
  if(view==='practice'&&vr.inter.holding.length){if(!vr.walkSaid){const st=practice(),zone=S.task.rules.targetZone(st);if(zone&&vr.walkNeeded(S.task,st,vr.standAt)){vr.walkSaid=true;vr.note={text:`Walk with it, then put it ${S.task.rules.zoneLabel(zone)}.`,until:performance.now()+5000};}}}else vr.walkSaid=false;
  // the card steps aside while a hand holds something, so nothing the learner is carrying can touch a button
  const free=!vr.inter||!vr.inter.holding.length;vr.panel.object.visible=free;
  const id=free?vr.panel.hit(inputs):null,model=vrModel();if(model!==vr.shown){vr.shown=model;vr.panel.update(model);}if(id)vrPress(id);
 }
 function vrRender(){if(!vr||!S)return;handsDrawn=false;renderer.render(S.stage.scene,S.stage.camera);}
 function leaveVR(error){
  const was=vr;if(!was)return;
  vrDetach();vr=null;was.life.dispose();
  // the headset changed the drawing size and the camera: put the flat screen back
  // three still reports presenting while the session's own end handlers run and refuses a resize then (it warns), so wait for its 'sessionend'
  const restore=()=>{renderer.xr.removeEventListener('sessionend',restore);if(vr)return;renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);if(S){S.stage.resize(width,height);S.stage.setFocus(S.stage.focus,{instant:true});}pump.invalidate();};
  if(renderer.xr.isPresenting)renderer.xr.addEventListener('sessionend',restore);else restore();
  if(S){S.interaction.cancel();releaseHolds();shownState=null;hudKey='';choiceKey='';said='';}
  $('vr').disabled=false;pump.setVisible(onScreen&&!document.hidden);
  if(S)renderHud();pump.invalidate();
  toast(error?error.message||'Could not start immersive mode.':'Back on the flat screen.',Boolean(error));
 }
 async function enterVR(){
  if(vr||!S)return;const button=$('vr');
  // requestSession needs a fresh tap; waiting on a first download could outlive it, so the first tap only finishes the download
  if(!xrReady){button.disabled=true;toast('Loading immersive mode. Tap the button again in a moment.');try{await loadXR();}catch(error){toast(error.message||'Could not load immersive mode.',true);}button.disabled=false;return;}
  button.disabled=true;
  try{
   const [{createXRSession},{createXRInteraction},{createVRPanel},{standAtFor,targetsFor,cardPoseFor,walkNeeded}]=await loadXR();
   if(life.disposed||!S)return;
   const vrLife=createLifecycle(),standAt=standAtFor(S.task,view==='practice'?practice():null);
   vr={life:vrLife,make:createXRInteraction,standFor:standAtFor,targetsFor,walkNeeded,walkSaid:false,cardFor:cardPoseFor,standAt,note:null,placedState:null,placedView:'',modelKey:'',model:null,shown:null,inter:null,panel:createVRPanel({life:vrLife}),session:null};
   vr.session=createXRSession({renderer,life:vrLife,standAt,onFrame:vrFrame,render:vrRender,onEnd:()=>leaveVR()});
   vrAttach();pump.setVisible(false);playing=false;suspended=false;
   if(view==='ready'){started=true;startTask();}
   else if(view==='demo')playing=true;
   await vr.session.start();
   button.disabled=false;
  }catch(error){button.disabled=false;if(vr)leaveVR(error);else toast(error.message||'Could not start immersive mode.',true);}
 }
 life.onCleanup(()=>{if(vr){const v=vr;vr=null;v.life.dispose();}});
 (async()=>{try{if(await navigator.xr?.isSessionSupported?.(MODE)&&!life.disposed){$('vr').hidden=false;loadXR().catch(()=>{});}}catch{}})();

 // ---- start ----
 const r0=stageEl.getBoundingClientRect();width=Math.round(r0.width)||800;height=Math.round(r0.height)||600;renderer.setSize(width,height,false);
 openTask(tasksFor(machineId)[0].kind);
 $('pre-eyebrow').textContent=`3D · ${MACHINE_LABELS[machineId]} · maintenance`;
 if(started)startTask();
 else{$('preflight').hidden=false;$('start').focus({preventScroll:true});}
 pump.invalidate();
 return {
  setMachine(id){if(!MACHINE_LABELS[id]||id===machineId)return;const kind=S?.kind;machineId=id;const list=tasksFor(id).map(t=>t.kind);openTask(list.includes(kind)?kind:kind==='filter'||kind==='wet-filter'?list[0]:list[0]);$('pre-eyebrow').textContent=`3D · ${MACHINE_LABELS[machineId]} · maintenance`;},
  pause(){suspended=true;playing=false;if(S)renderHud();},
  // coming back to the checklist: say the current step again and carry on with the demonstration
  resume(){if(!S)return;suspended=false;said='';hudKey='';if(view==='demo'&&!reduced)playing=true;renderHud();pump.invalidate();},
  destroy:()=>{closeTask();life.dispose();}
 };
}
