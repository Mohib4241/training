import * as THREE from 'three';
// Opt-in immersive session (WebXR 'immersive-vr', built for the Quest browsers). Lazy: import() it on the Enter VR click only.
// The headset follows the learner's hands itself and gives this page joint poses; the page never opens a video stream.
import {STAND_AHEAD,EYE_ABOVE} from './stand.jsx';   // metres between the learner and the stage point; eye height above that point
export {STAND_AHEAD,EYE_ABOVE};
export const STANDING_EYE=1.6;     // assumed floor-to-eye height until the first real head pose arrives
const JOINTS=['wrist','thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip','index-finger-metacarpal','index-finger-phalanx-proximal','index-finger-phalanx-intermediate','index-finger-phalanx-distal','index-finger-tip','middle-finger-metacarpal','middle-finger-phalanx-proximal','middle-finger-phalanx-intermediate','middle-finger-phalanx-distal','middle-finger-tip','ring-finger-metacarpal','ring-finger-phalanx-proximal','ring-finger-phalanx-intermediate','ring-finger-phalanx-distal','ring-finger-tip','pinky-finger-metacarpal','pinky-finger-phalanx-proximal','pinky-finger-phalanx-intermediate','pinky-finger-phalanx-distal','pinky-finger-tip'];
const THUMB_TIP=JOINTS.indexOf('thumb-tip'),INDEX_TIP=JOINTS.indexOf('index-finger-tip');
const GRAB_AHEAD=0.06;   // metres from the controller's ray origin to its grab point
const SKIN='#d8a486',SKIN_TIP='#d99a82',RAY='#46e3e8';   // same skin family as hand-rig.jsx

// An XR reference-space offset moves the ORIGIN, not the user: a point p in the offset space is p - T.position in the base space,
// so to have the learner's floor point (0,0,0) appear at stage point W the transform position must be -W. W puts the learner
// STAND_AHEAD metres behind standAt (+z) so they face -z (the XR default) with the point ahead, and the eyes EYE_ABOVE above it.
// eyeHeight is the real head height above the floor once known. `|| 0` removes -0 so results compare cleanly.
export function placementFor(standAt,eyeHeight=STANDING_EYE){
 const [x,y,z]=standAt;return {x:-x||0,y:-(y+EYE_ABOVE-eyeHeight)||0,z:-(z+STAND_AHEAD)||0};
}
export async function xrAvailable(){
 try{return Boolean(await navigator.xr?.isSessionSupported?.('immersive-vr'));}catch{return false;}
}
// Plain sentences for the on-screen status line.
export function describeXRError(error){
 const name=error?.name;
 if(name==='NotSupportedError')return 'This headset or browser cannot start immersive mode.';
 if(name==='SecurityError')return 'Immersive mode needs a secure (https) page and a tap on the button.';
 if(name==='NotAllowedError')return 'Immersive mode was not allowed. Accept the headset prompt and try again.';
 if(name==='InvalidStateError')return 'Another immersive session is already open. Close it and try again.';
 return 'Could not start immersive mode'+(error?.message?': '+error.message:'.');
}

// options: renderer, life, standAt, onFrame(dt,timeSeconds,inputs) updates state, render(dt,timeSeconds) draws the scene,
// onEnd() fires once. Extras for tests: xr (defaults to navigator.xr), createTransform(pos) (defaults to XRRigidTransform).
// session.group holds the drawn hands/controllers: call session.attach(scene) once so the renderer draws it.
export function createXRSession({renderer,life,standAt:initialStandAt,onFrame=()=>{},render=()=>{},onEnd=()=>{},xr,createTransform}){
 let standAt=initialStandAt,eyeHeight=STANDING_EYE,placedY=initialStandAt[1],attachedTo=null;
 const group=new THREE.Group();group.name='xr-inputs';group.visible=false;
 const own=r=>life?life.own(r):r;
 // ---- drawn hands: one InstancedMesh of 25 spheres per hand, a box with a ray for a controller ----
 const ball=own(new THREE.SphereGeometry(1,10,8)),skin=own(new THREE.MeshStandardMaterial({color:SKIN,roughness:0.6,metalness:0}));
 const tipMat=own(new THREE.MeshStandardMaterial({color:SKIN_TIP,roughness:0.6,metalness:0}));
 const body=own(new THREE.BoxGeometry(0.04,0.04,0.11)),bodyMat=own(new THREE.MeshStandardMaterial({color:'#2b3a40',roughness:0.5})),dotGeo=own(new THREE.SphereGeometry(0.012,10,8)),dotMat=own(new THREE.MeshBasicMaterial({color:RAY}));
 const makeSide=id=>{
  const joints=new THREE.InstancedMesh(ball,skin,JOINTS.length);joints.frustumCulled=false;joints.visible=false;
  const pad=new THREE.Mesh(ball,tipMat),pad2=new THREE.Mesh(ball,tipMat);pad.visible=pad2.visible=false;      // the two pinching fingertips, a touch warmer
  const pad0=new THREE.Group(),box=new THREE.Mesh(body,bodyMat),dot=new THREE.Mesh(dotGeo,dotMat);pad0.add(box);dot.visible=pad0.visible=false;   // dot: the real grab point, drawn where the rules look, not as a pointer
  group.add(joints,pad,pad2,pad0,dot);life?.onCleanup(()=>joints.dispose());return {id,joints,thumb:pad,index:pad2,ctl:pad0,dot};   // an InstancedMesh keeps a GPU matrix buffer: free it with the session
 };
 const sides={left:makeSide('left'),right:makeSide('right')};
 const inputs=['left','right'].map(id=>({id,kind:'hand',tracked:false,point:[0,0,0],tip:[0,0,0],thumb:null,index:null,squeeze:false,trigger:false}));
 const byId={left:inputs[0],right:inputs[1]};
 const thumbV=[0,0,0],indexV=[0,0,0];
 const tip=new THREE.Vector3(),tq=new THREE.Quaternion(),m=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),sc=new THREE.Vector3();

 let session=null,base=null,starting=null,active=false,ended=false,silent=false,calibrated=false,lastTime=0,loopOn=false;
 const T=pos=>createTransform?createTransform(pos):new XRRigidTransform({x:pos.x,y:pos.y,z:pos.z,w:1});
 const place=eye=>{eyeHeight=eye;placedY=standAt[1];const space=base.getOffsetReferenceSpace(T(placementFor(standAt,eye)));renderer.xr.setReferenceSpace?.(space);return space;};

 // Raw inputSources + getJointPose rather than renderer.xr.getHand()/getControllerGrip(): those objects only get joints once three
 // has built its model-factory children, they are indexed by slot (which swaps when a hand turns into a controller) and
 // they are awkward to fake. Handedness is the stable key, and one frame yields every pose from one reference space.
 function readHand(frame,source,space,input,side){
  const hand=source.hand;let any=false,gotThumb=false,gotIndex=false;
  for(let i=0;i<JOINTS.length;i++){
   const joint=hand.get?.(JOINTS[i]),pose=joint&&frame.getJointPose?.(joint,space);
   if(!pose){side.joints.setMatrixAt(i,ZERO);continue;}
   any=true;const t=pose.transform.position,r=Math.max(0.004,pose.radius||0.008);
   p.set(t.x,t.y,t.z);sc.setScalar(r*(i===THUMB_TIP||i===INDEX_TIP?0:1));   // the two pinch tips are drawn by their own pads
   m.compose(p,q.identity(),sc);side.joints.setMatrixAt(i,m);
   if(i===THUMB_TIP){thumbV[0]=t.x;thumbV[1]=t.y;thumbV[2]=t.z;gotThumb=true;}else if(i===INDEX_TIP){indexV[0]=t.x;indexV[1]=t.y;indexV[2]=t.z;gotIndex=true;}
  }
  const hasTips=gotThumb&&gotIndex;
  side.joints.instanceMatrix.needsUpdate=true;side.joints.visible=any;side.ctl.visible=side.dot.visible=false;
  input.kind='hand';input.tracked=Boolean(hasTips);input.squeeze=false;input.trigger=false;
  side.thumb.visible=side.index.visible=Boolean(hasTips);
  if(hasTips){
   input.thumb=input.thumb||[0,0,0];input.index=input.index||[0,0,0];
   for(let k=0;k<3;k++){input.thumb[k]=thumbV[k];input.index[k]=indexV[k];input.tip[k]=indexV[k];input.point[k]=(thumbV[k]+indexV[k])/2;}
   side.thumb.position.fromArray(input.thumb);side.thumb.scale.setScalar(0.009);
   side.index.position.fromArray(input.index);side.index.scale.setScalar(0.009);
  }
 }
 function readController(frame,source,space,input,side){
  side.joints.visible=side.thumb.visible=side.index.visible=false;
  const pose=source.gripSpace&&frame.getPose?.(source.gripSpace,space);
  input.kind='controller';input.thumb=null;input.index=null;
  const buttons=source.gamepad?.buttons;input.trigger=Boolean(buttons?.[0]?.pressed);input.squeeze=Boolean(buttons?.[1]?.pressed);
  if(!pose){input.tracked=false;side.ctl.visible=side.dot.visible=false;return;}
  const t=pose.transform.position,o=pose.transform.orientation;
  q.set(o.x,o.y,o.z,o.w);
  // The grab point sits GRAB_AHEAD along the pointing ray (targetRaySpace), which is how Quest controllers are aimed, not along
  // the grip's own -z (the grip axis is not the pointing axis in every pose). Without a ray pose, fall back to the grip.
  const ray=source.targetRaySpace&&frame.getPose?.(source.targetRaySpace,space);
  if(ray){const rp=ray.transform.position,ro=ray.transform.orientation;tq.set(ro.x,ro.y,ro.z,ro.w);p.set(0,0,-GRAB_AHEAD).applyQuaternion(tq);tip.set(rp.x+p.x,rp.y+p.y,rp.z+p.z);}
  else{p.set(0,0,-GRAB_AHEAD).applyQuaternion(q);tip.set(t.x+p.x,t.y+p.y,t.z+p.z);}
  input.tracked=true;input.tip[0]=input.point[0]=tip.x;input.tip[1]=input.point[1]=tip.y;input.tip[2]=input.point[2]=tip.z;
  side.dot.position.copy(tip);side.dot.visible=true;
  side.ctl.position.set(t.x,t.y,t.z);side.ctl.quaternion.copy(q);side.ctl.visible=true;
 }
 function readInputs(frame,space){
  const seen={left:false,right:false};
  for(const source of session.inputSources||[]){
   const id=source.handedness;if(id!=='left'&&id!=='right')continue;
   if(seen[id]&&!source.hand)continue;     // a tracked hand wins over a controller that is lying about
   seen[id]=true;(source.hand?readHand:readController)(frame,source,space,byId[id],sides[id]);
  }
  for(const id of ['left','right'])if(!seen[id]){const i=byId[id];i.tracked=false;i.squeeze=i.trigger=false;const s=sides[id];s.joints.visible=s.thumb.visible=s.index.visible=s.ctl.visible=s.dot.visible=false;}
  return inputs;
 }
 // The standing eye height is a guess; the first head pose tells the truth (seated learners, children), so re-place once.
 function calibrate(frame,space){
  const pose=frame.getViewerPose?.(space);if(!pose)return space;
  calibrated=true;
  // viewer y in the placed space = floorToEye + (standAt.y + EYE_ABOVE - STANDING_EYE), so undo that to get the real eye height
  const floorEye=pose.transform.position.y-(placedY+EYE_ABOVE-eyeHeight);
  return floorEye>0.5&&floorEye<2.4&&Math.abs(floorEye-STANDING_EYE)>0.05?place(floorEye):space;
 }
 function loop(time,frame){
  if(!frame||!active)return;
  let space=renderer.xr.getReferenceSpace();if(!space)return;
  if(!calibrated)space=calibrate(frame,space);
  const t=time/1000,dt=lastTime?Math.min(0.1,t-lastTime):0.016;lastTime=t;
  const list=readInputs(frame,space);group.visible=true;
  onFrame(dt,t,list);render(dt,t);
 }
 function finish(){
  if(ended)return;ended=true;active=false;
  try{if(loopOn)renderer.setAnimationLoop(null);}catch{}loopOn=false;
  try{renderer.xr.enabled=false;}catch{}
  group.visible=false;
  const s=session;session=null;base=null;
  try{s?.removeEventListener?.('end',onSessionEnd);}catch{}
  if(!silent)try{onEnd();}catch(error){console.warn('XR end handler failed:',error.message);}
 }
 function onSessionEnd(){finish();}
 const api={
  group,
  attach(scene){if(attachedTo&&attachedTo!==scene)attachedTo.remove(group);attachedTo=scene;scene.add(group);},   // one cleanup for the session, however many tasks it sees
  // Stand the learner in front of another stage point (each step has its own work place). Takes effect on the next frame.
  moveTo(next){standAt=next;if(base)place(eyeHeight);},
  get active(){return active;},
  async start(){
   if(active)return;if(starting)return starting;
   starting=(async()=>{
    const x=xr||(typeof navigator!=='undefined'?navigator.xr:null);
    if(!x?.requestSession)throw new Error('Immersive mode is not available in this browser.');
    let s;
    try{s=await x.requestSession('immersive-vr',{requiredFeatures:[],optionalFeatures:['local-floor','hand-tracking']});}catch(error){throw new Error(describeXRError(error));}
    session=s;ended=false;calibrated=false;lastTime=0;s.addEventListener('end',onSessionEnd);
    try{
     renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');
     await renderer.xr.setSession(s);
     base=renderer.xr.getReferenceSpace();place(STANDING_EYE);
     active=true;renderer.setAnimationLoop(loop);loopOn=true;
    }catch(error){
     try{renderer.xr.enabled=false;}catch{}
     try{await s.end();}catch{}
     s.removeEventListener?.('end',onSessionEnd);session=null;base=null;active=false;ended=true;
     throw new Error(describeXRError(error));
    }
   })();
   try{await starting;}finally{starting=null;}
  },
  async end(){
   if(!session||ended)return;
   try{await session.end();}catch{}
   finish();                      // some browsers never fire 'end' after a script-side end(); finish() is idempotent
  }
 };
 life?.onCleanup(()=>{attachedTo?.remove(group);attachedTo=null;});
 life?.onCleanup(()=>{silent=true;if(session){const s=session;finish();Promise.resolve(s.end?.()).catch(()=>{});}});
 return api;
}
const ZERO=new THREE.Matrix4().makeScale(0,0,0);
