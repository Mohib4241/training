import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {openingFromPixels} from '../../models/machine-state.jsx';
import {createRig,finish,ghost} from '../look/rig.jsx';
import {partAbout} from '../../models/guide-content.jsx';
import {createScrubFloor,scrubPose,turnTo,SCRUB_PATH} from '../look/scrub-floor.jsx';
import {createLayerSprings,waveFactor,springEase,zigzagPose,pingPong} from '../look/motion.jsx';
import {layerOf} from '../look/layers.jsx';
import {PALETTE as P} from './palette.jsx';
import {FOCUS_DIM,viewDirection} from './views.jsx';

// Reused by the electrical/MEP labs and the Soft Services scrubber. Previous module GPU resources are released on load.
export function createHardViewer(canvas,{onSelect,onReveal,onHover=()=>{},onCallouts=()=>{},tooltip}){
 const studio=createRig({canvas,bounds:{l:-7,r:7,t:7,b:-5},onChange:()=>schedule()}),renderer=studio.renderer,scene=studio.scene;
 const camera=new THREE.PerspectiveCamera(37,1,.1,80),controls=new OrbitControls(camera,canvas);controls.enableZoom=false;controls.enablePan=false;controls.enableDamping=false;controls.touches.TWO=null;controls.minDistance=3;controls.maxDistance=18;controls.maxPolarAngle=Math.PI*.49;
 const root=new THREE.Group();scene.add(root);let groups={},pickables=[],spinners=[],flows=[],paths=[],shells=[],leds=[],field,display,displayContext,displayTexture,displayText='',module,state,model,active=false,visible=true,frame=0,previous=0,opening=0,framing=1,hover=null,hoverPoint=null,hoverMoved=false,shellApplied=null,leadKey='',faultMarker,markedPart=null,cameraTween=null,focusY=null,leadCurves=[];
 const springs=createLayerSprings(),meshesOf={},anchors=new Map();let lastPaint='',calloutsShown=false,guideLines=null,guidesDrawn=false;
 const abort=new AbortController(),signal=abort.signal,reduced=matchMedia('(prefers-reduced-motion: reduce)');
 // every colour is a named role from the one shared palette; the few literals below are meaning-bearing (cold pipe, flow blue, holster yellow, status green)
 const steel=P.steel,dark=P.rubber,copper=P.electrical,white=P.bodyLight,teal=P.cleanWater,graphite=P.body,ribs=P.bodyEdge,trim=P.trim,accent=P.wearPart,hot=P.danger,cold='#3f78b5',blueFlow='#2f8fd0',holster='#d6a10a',good='#3d9a6b',shellOf=()=>module.kind==='insulation-tester'?accent:graphite;
 const group=(id,pos=[0,0,0],offset=[0,0,0])=>{const g=new THREE.Group();g.position.set(...pos);g.userData={id,base:g.position.clone(),offset:new THREE.Vector3(...offset),layer:layerOf(module.id,id)};groups[id]=g;root.add(g);return g;};
 function owner(g){for(let p=g;p;p=p.parent)if(p.userData.id)return p.userData.id;return null;}
 function dress(color,kind){if(color==='glass')return finish('glass');if(kind==='rubber')return finish('rubber');if(color===steel)return finish('steel',steel);if(color===copper)return finish('steel',copper,{roughness:.3});return finish('lacquer',color);}
 function mesh(g,geometry,color,pos=[0,0,0],rot=[0,0,0],kind){const material=dress(color,kind||(g.userData.id==='wheels'&&color===dark?'rubber':undefined));const o=new THREE.Mesh(geometry,material);o.position.set(...pos);o.rotation.set(...rot);o.castShadow=true;o.receiveShadow=true;o.userData.part=owner(g);g.add(o);if(o.userData.part)pickables.push(o);return o;}
 const box=(g,size,color,pos=[0,0,0],radius=.035)=>mesh(g,new RoundedBoxGeometry(...size,2,radius),color,pos);
 const cyl=(g,r,length,color,pos=[0,0,0],axis='x')=>mesh(g,new THREE.CylinderGeometry(r,r,length,32),color,pos,axis==='x'?[0,0,Math.PI/2]:axis==='z'?[Math.PI/2,0,0]:[0,0,0]);
 const ring=(g,r,t,color,pos=[0,0,0],axis='x')=>mesh(g,new THREE.TorusGeometry(r,t,8,40),color,pos,axis==='x'?[0,Math.PI/2,0]:axis==='y'?[Math.PI/2,0,0]:[0,0,0]);
 function pipe(g,points,color,r=.035){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const o=mesh(g,new THREE.TubeGeometry(curve,40,r,8,false),color,[0,0,0],[0,0,0],color===dark?'rubber':undefined);return {o,curve};}
 function spin(g,axis='x',unit=null){const o=new THREE.Group();g.add(o);spinners.push({o,axis,unit});return o;}
 function fan(g,x,r=.5,axis='x',unit=null){const hub=spin(g,axis,unit);hub.position.set(...(Array.isArray(x)?x:[x,0,0]));cyl(hub,.13,.15,dark,[0,0,0],axis);for(let n=0;n<6;n++){const blade=box(hub,[.07,r*.5,r*.22],steel,[0,Math.sin(n*Math.PI/3)*r*.55,Math.cos(n*Math.PI/3)*r*.55],.02);blade.rotation.x=-n*Math.PI/3+.35;}if(axis==='z'){for(const child of hub.children){const {x:cx,y:cy,z:cz}=child.position;child.position.set(cz,cy,cx);}hub.children.slice(1).forEach(o=>o.rotation.y=Math.PI/2);}return hub;}
 function namePlate(g,text,pos){const c=document.createElement('canvas');c.width=512;c.height=160;const ctx=c.getContext('2d');ctx.fillStyle='#efece6';ctx.fillRect(0,0,512,160);ctx.fillStyle=P.body;ctx.font='bold 64px sans-serif';ctx.textAlign='center';ctx.fillText(text,256,102);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const o=new THREE.Mesh(new THREE.PlaneGeometry(.8,.25),new THREE.MeshBasicMaterial({map:texture}));o.position.set(...pos);g.add(o);}
 function motor(single){
  const housing=group('frame',[0,1.05,0],[0,1.8,0]);shells.push('frame','cowl','terminal-box');cyl(housing,.78,1.9,graphite);for(const x of [-.62,0,.62])ring(housing,.785,.014,dark,[x,0,0]);ring(housing,.14,.04,steel,[.45,.9,0],'z');for(let n=0;n<28;n++){const a=n/28*Math.PI*2;const fin=box(housing,[1.88,.08,.055],ribs,[0,Math.sin(a)*.79,Math.cos(a)*.79],.009);fin.rotation.x=-a;}namePlate(housing,module.short.toUpperCase(),[0,.13,.84]);
  const stator=group('stator',[0,1.05,0],[0,.6,0]);mesh(stator,new THREE.CylinderGeometry(.69,.69,1.76,48,1,true),steel,[0,0,0],[0,0,Math.PI/2]);for(const x of [-.88,.88])ring(stator,.58,.085,steel,[x,0,0]);
  const winding=group('windings',[0,1.05,0],[0,1.05,.1]);for(let n=0;n<6;n++){const a=n/6*Math.PI*2,y=Math.sin(a)*.54,z=Math.cos(a)*.54;pipe(winding,[[-1,y,z],[-.85,y*1.17,z*1.17],[.85,y*1.17,z*1.17],[1,y,z],[.85,y*.92,z*.92],[-.85,y*.92,z*.92],[-1,y,z]],single?copper:[hot,copper,cold][n%3],.055);}
  const rotor=group('rotor',[0,1.05,0],[0,0,1.35]),rotating=spin(rotor);cyl(rotating,.4,1.7,steel);for(let n=0;n<18;n++){const a=n/18*Math.PI*2;const bar=box(rotating,[1.62,.045,.055],dark,[0,Math.sin(a)*.405,Math.cos(a)*.405],.007);bar.rotation.x=-a+.08;}for(const x of [-.84,.84])ring(rotating,.37,.045,steel,[x,0,0]);
  const shaft=group('shaft',[0,1.05,0],[-.7,0,1.35]),shaftSpin=spin(shaft);cyl(shaftSpin,.13,3.45,steel);box(shaftSpin,[.48,.055,.065],dark,[-1.42,.13,0],.004);
  const bearings=[['de-bearing',-1.02,-1.2],['nde-bearing',1.02,1.4]];for(const [id,x,off] of bearings){const g=group(id,[x,1.05,0],[off,.2,0]);ring(g,.24,.085,steel);ring(g,.24,.028,dark);for(let n=0;n<8;n++)mesh(g,new THREE.SphereGeometry(.044,10,8),steel,[0,Math.sin(n*Math.PI/4)*.24,Math.cos(n*Math.PI/4)*.24]);}
  const end=group('endshields',[0,1.05,0],[0,0,0]);end.userData.spread=true;for(const x of [-1.1,1.1]){const g=new THREE.Group();g.position.x=x;g.userData.homeX=x;end.add(g);ring(g,.58,.13,trim);for(let n=0;n<4;n++){const a=n*Math.PI/2+.7;box(g,[.15,.15,.15],trim,[0,Math.sin(a)*.48,Math.cos(a)*.48],.02);}}
  const cooling=group('fan',[1.4,1.05,0],[2.05,0,0]);fan(cooling,0,.6);const cowl=group('cowl',[1.7,1.05,0],[2.7,0,0]);mesh(cowl,new THREE.CylinderGeometry(.7,.7,.38,32,1,true),graphite,[0,0,0],[0,0,Math.PI/2]);ring(cowl,.7,.03,accent,[.19,0,0]);for(let n=0;n<7;n++)box(cowl,[.04,.035,1.15-n%2*.1],dark,[.2,(n-3)*.15,0],.008);
  const terminal=group('terminal-box',[-.25,1.98,0],[-.45,1.65,-.2]);box(terminal,[.85,.38,.7],graphite,[0,0,0],.07);box(terminal,[.91,.06,.76],accent,[0,.22,0],.03);
  const board=group('terminal-board',[-.25,1.98,0],[.3,1.05,.9]);box(board,[.65,.07,.47],dark);for(let x=0;x<3;x++)for(const z of [-.13,.13])cyl(board,.045,.13,copper,[(x-1)*.21,.09,z],'y');
  const earth=group('earth',[-.6,1.78,.35],[-1,1,.8]);cyl(earth,.055,.07,good,[0,0,0],'z');
  const feet=group('feet',[0,.18,0],[0,0,0]);for(const z of [-.58,.58])box(feet,[1.9,.1,.14],dark,[0,-.04,z],.03);for(const x of [-.65,.65])for(const z of [-.58,.58]){box(feet,[.5,.18,.33],trim,[x,0,z],.05);cyl(feet,.045,.2,dark,[x,0,z],'y');}
  if(single){const aux=group('auxiliary',[0,1.05,0],[0,1.2,-.75]);for(const a of [Math.PI/2,Math.PI*1.5])pipe(aux,[[-.98,Math.sin(a)*.56,0],[-.8,Math.sin(a)*.68,.2],[.8,Math.sin(a)*.68,.2],[.98,Math.sin(a)*.56,0]],hot,.065);const caps=group('capacitors',[.1,1.15,-.85],[.3,1.4,-1.1]);for(const x of [-.25,.25])cyl(caps,.2,.5,white,[x,0,0],'y');const start=group('start-switch',[1.08,1.05,0],[1.8,.7,.6]);ring(start,.3,.03,copper);for(const y of [-.2,.2])box(start,[.1,.16,.08],steel,[0,y,0],.015);}
  field=new THREE.Group();field.position.set(0,1.05,0);root.add(field);ring(field,.95,.012,teal);const arrow=new THREE.ArrowHelper(new THREE.Vector3(0,1,0),new THREE.Vector3(0,-.65,0),1.3,P.cleanWater,.15,.12);field.add(arrow);
 }
 function alternator(){
  const f=group('frame',[0,1.12,0],[0,1.7,0]);shells.push('frame','cowl','terminal-box');cyl(f,.9,2.4,graphite);for(const x of [-.8,0,.8])ring(f,.905,.014,dark,[x,0,0]);ring(f,.16,.045,steel,[.5,1.02,0],'z');for(let n=0;n<16;n++){const a=n/16*Math.PI*2,fin=box(f,[2.35,.1,.06],ribs,[0,Math.sin(a)*.91,Math.cos(a)*.91],.01);fin.rotation.x=-a;}namePlate(f,'ALTERNATOR',[0,.13,.97]);
  const stator=group('stator',[0,1.12,0],[0,.7,0]);mesh(stator,new THREE.CylinderGeometry(.8,.8,2.1,48,1,true),steel,[0,0,0],[0,0,Math.PI/2]);
  const winding=group('windings',[0,1.12,0],[0,1.1,.2]);for(let n=0;n<8;n++){let a=n*Math.PI/4;pipe(winding,[[-1.1,Math.sin(a)*.67,Math.cos(a)*.67],[0,Math.sin(a)*.73,Math.cos(a)*.73],[1.1,Math.sin(a)*.67,Math.cos(a)*.67]],copper,.07);}
  const rotor=group('rotor',[0,1.12,0],[0,0,1.55]),turn=spin(rotor);cyl(turn,.29,1.8,steel);for(let n=0;n<4;n++){const a=n*Math.PI/2;box(turn,[1.8,.22,.33],copper,[0,Math.sin(a)*.35,Math.cos(a)*.35],.05);const pole=box(turn,[1.9,.12,.37],steel,[0,Math.sin(a)*.48,Math.cos(a)*.48],.05);pole.rotation.x=-a;}
  const shaft=group('shaft',[0,1.12,0],[-.6,0,1.55]);cyl(spin(shaft),.12,3.6,steel);
  const coupling=group('coupling',[-1.5,1.12,0],[-1.5,0,0]),disc=spin(coupling);cyl(disc,.65,.08,steel);for(let n=0;n<8;n++)cyl(disc,.05,.11,dark,[0,Math.sin(n*Math.PI/4)*.5,Math.cos(n*Math.PI/4)*.5]);
  const bearing=group('bearing',[1.4,1.12,0],[1.8,.2,0]);ring(bearing,.25,.09,steel);
  const exciter=group('exciter-stator',[1.1,1.12,0],[2,1.2,0]);ring(exciter,.48,.12,copper);const er=group('exciter-rotor',[1.12,1.12,0],[2,0,1]);cyl(spin(er),.32,.22,steel);
  const rectifier=group('rectifier',[1.45,1.12,0],[2.5,0,.8]),rr=spin(rectifier);cyl(rr,.34,.045,dark);for(let n=0;n<6;n++)box(rr,[.13,.08,.08],n%2?copper:steel,[0,Math.sin(n*Math.PI/3)*.25,Math.cos(n*Math.PI/3)*.25],.01);
  const avr=group('avr',[.25,2.2,0],[0,1.4,1]);box(avr,[.8,.09,.55],good,[0,0,0],.02);box(avr,[.25,.17,.25],dark,[.12,.12,0]);for(const x of [-.25,-.1,.05])cyl(avr,.045,.11,copper,[x,.09,.17],'y');
  const terminal=group('terminal-box',[0,2.22,0],[.1,1.9,-.4]);box(terminal,[1.25,.5,.9],graphite,[0,0,0],.08);box(terminal,[1.3,.05,.95],accent,[0,.28,0],.03);const cooling=group('fan',[-1.2,1.12,0],[-1.5,0,0]);fan(cooling,0,.75);const cowl=group('cowl',[1.58,1.12,0],[3,0,0]);cyl(cowl,.8,.17,trim);for(let n=0;n<7;n++)box(cowl,[.05,.035,1.2],dark,[.1,(n-3)*.15,0],.008);
  for(const x of [-.8,.8])box(f,[.55,.22,1.6],trim,[x,-.92,0],.06);
  field=new THREE.Group();field.position.set(0,1.12,0);root.add(field);ring(field,1.02,.012,teal);field.add(new THREE.ArrowHelper(new THREE.Vector3(0,1,0),new THREE.Vector3(0,-.7,0),1.4,P.cleanWater,.15,.12));
 }
 function instrument(){
  const meter=module.kind==='multimeter',body=group(meter?'body':'case',[0,1.43,0],[-.8,.2,0]);shells.push(meter?'body':'case','back');box(body,[1.45,2.58,.4],meter?graphite:shellOf(),[0,0,0],.14);
  if(meter){const holsterGroup=group('case',[0,1.43,-.05],[-1.45,0,0]);box(holsterGroup,[1.63,2.76,.44],holster,[0,0,0],.17);}
  const screen=group('screen',[0,2.08,.23],[0,1.1,.7]);box(screen,[1.16,.67,.07],'glass',[0,0,0],.025);display=document.createElement('canvas');display.width=512;display.height=224;displayContext=display.getContext('2d');displayTexture=new THREE.CanvasTexture(display);displayTexture.colorSpace=THREE.SRGBColorSpace;const lcd=new THREE.Mesh(new THREE.PlaneGeometry(1.03,.49),new THREE.MeshBasicMaterial({map:displayTexture}));lcd.position.z=.041;screen.add(lcd);
  const dial=group('dial',[0,1.28,.26],[0,.35,.9]);cyl(dial,.35,.1,dark,[0,0,0],'z');box(dial,[.065,.26,.05],white,[0,.16,.07],.008);for(let n=0;n<8;n++){const a=n/8*Math.PI*2;const mark=box(body,[.027,.075,.02],white,[Math.sin(a)*.45,-.15+Math.cos(a)*.45,.23],.002);mark.rotation.z=-a;}
  if(!meter){const key=group('test-key',[.4,.84,.25],[.8,.2,.6]);cyl(key,.13,.09,white,[0,0,0],'z');}
  const terminals=group('terminals',[0,.42,.26],[0,-.12,.75]);for(const x of meter?[-.48,-.16,.16,.48]:[-.34,.34]){ring(terminals,.083,.03,x<0?dark:hot,[x,0,0],'z');cyl(terminals,.056,.05,dark,[x,0,0],'z');}
  const pcb=group('pcb',[0,1.45,-.01],[1.05,.1,0]);box(pcb,[1.16,2.1,.055],good);for(let n=0;n<8;n++)box(pcb,[.16,.2,.07],dark,[(n%3-1)*.3,Math.floor(n/3)*.3-.5,.065],.008);const chip=box(pcb,[.4,.4,.08],dark,[0,.5,.075],.01);chip.rotation.z=.2;
  const block=group(meter?'fuses':'discharge',[0,1,-.03],[1.4,-.2,.25]);for(const x of [-.25,.25]){cyl(block,.07,.54,meter?white:copper,[x,0,0],'y');for(const y of [-.27,.27])cyl(block,.073,.09,steel,[x,y,0],'y');}
  const battery=group('battery',[0,.6,-.18],[0,-.1,-1]);box(battery,[.7,.62,.21],trim);for(const x of [-.2,.2])cyl(battery,.05,.07,copper,[x,.34,0],'y');
  const back=group('back',[0,1.43,-.24],[0,0,-1.4]);box(back,[1.45,2.58,.12],dark,[0,0,0],.13);box(back,[.55,.9,.07],dark,[0,-.5,-.08]);namePlate(body,meter?'MULTIMETER':'MΩ TESTER',[0,1.12,.235]);
  group('leads');const example=new THREE.Group();example.position.set(2,.23,.2);root.add(example);box(example,[1.5,.15,1.15],white);if(meter){box(example,[.7,.2,.25],copper,[0,.14,0]);for(const x of [-.55,.55])cyl(example,.07,.15,steel,[x,.12,0],'y');namePlate(example,'IDEAL DC',[0,.6,.5]);}else{box(example,[.6,.65,.45],trim,[0,.4,0]);for(const x of [-.45,.45])cyl(example,.07,.2,copper,[x,.15,0],'y');namePlate(example,'R + C',[0,1,.3]);}
 }
 function rebuildLeads(){
  const g=groups.leads;if(!g)return;paths=paths.filter(l=>!l.userData.lead);flows=flows.filter(f=>!f.lead);leadCurves=[];const marked=markedPart==='leads';if(marked)g.remove(faultMarker);const old=new Set();g.traverse(o=>{if(o.geometry)old.add(o.geometry);if(o.material)old.add(o.material);});g.clear();for(const resource of old)resource.dispose();pickables=pickables.filter(o=>o.userData.part!=='leads');
  const meter=module.kind==='multimeter',redX=meter?(state.inputs.jack==='A'?-.48:.48):.34,blackX=meter?-.16:-.34;
  const terminalY=.42;const targetA=state.connected?[1.45,.49,.2]:[.8,.12,1.1],targetB=state.connected?[2.55,.49,.2]:[1.2,.12,1.1];
  if(meter&&state.inputs.function==='A'&&state.connected)targetA[0]=2.0;
  for(const [x,target,color,bend] of [[blackX,targetA,dark,.3],[redX,targetB,hot,-.1]]){leadCurves.push(pipe(g,[[x,terminalY,.33],[x-.25,.12,1.1],[1.4+bend,.08,1.3],target],color,.025).curve);cyl(g,.052,.26,color,[target[0],target[1]+.08,target[2]],'y');}
  for(const curve of leadCurves){
   const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(60)),new THREE.LineDashedMaterial({color:teal,dashSize:.06,gapSize:.05,transparent:true,opacity:.9,depthTest:false}));line.computeLineDistances();line.userData.lead=true;line.visible=Boolean(state?.flow);line.renderOrder=3;g.add(line);paths.push(line);
   for(let n=0;n<6;n++){const o=new THREE.Mesh(new THREE.SphereGeometry(.04,8,6),new THREE.MeshBasicMaterial({color:teal}));o.visible=false;g.add(o);flows.push({o,curve,unit:null,phase:n/6,lead:true});}
  }
  if(marked){faultMarker.position.set(1.1,.15,1.2);g.add(faultMarker);}
 }
 function cascade(){
  const base=group('base',[0,.12,0]);box(base,[6,.22,2.5],steel,[0,0,0],.06);shells.push('unit-1','unit-2','unit-3');
  for(let n=0;n<3;n++){const x=(n-1)*1.75,g=group(`unit-${n+1}`,[x,1.12,-.45],[(n-1)*.35,.7,-1]);box(g,[1.45,1.8,.75],white,[0,0,0],.07);box(g,[1.25,1.22,.05],dark,[0,.18,.41]);for(let y=0;y<14;y++)box(g,[1.19,.025,.035],steel,[0,-.37+y*.08,.45],.002);fan(g,[0,.25,.49],.68,'z',n);ring(g,.55,.025,dark,[0,.25,.52],'z');const led=cyl(g,.05,.04,teal,[.52,-.64,.42],'z');leds.push(led);namePlate(g,`UNIT ${n+1}`,[0,-.66,.405]);}
  const headers=group('headers',[0,0,0],[0,0,1]);pipe(headers,[[-2.6,.65,.85],[2.8,.65,.85],[3.1,.65,.2]],hot,.065);pipe(headers,[[-2.6,.35,1.15],[2.8,.35,1.15],[3.1,.35,.2]],cold,.065);
  for(let n=0;n<3;n++){const x=(n-1)*1.75;pipe(headers,[[x-.22,.35,1.15],[x-.22,.35,-.15],[x-.22,.6,-.15]],cold);pipe(headers,[[x+.22,.65,-.15],[x+.22,.65,.85]],hot);const points=[[x-.22,.35,1.15],[x-.22,.35,-.15],[x,.65,-.15],[x+.22,.65,.85]];addFlow(points,teal,n);}
  const pumps=group('pumps',[-2.45,.62,.8],[-.8,.5,.9]);cyl(pumps,.22,.3,teal,[0,0,0],'y');const imp=spin(pumps,'y');box(imp,[.3,.03,.06],steel);box(pumps,[.18,.25,.2],dark,[0,.21,0]);
  const valves=group('valves',[0,0,0],[0,.3,.6]);for(let n=0;n<3;n++){const x=(n-1)*1.75;cyl(valves,.08,.15,copper,[x+.22,.65,.63],'z');box(valves,[.22,.04,.05],dark,[x+.22,.77,.63],.009);}
  const buffer=group('buffer',[3.0,.95,.2],[.65,.3,0]);cyl(buffer,.39,1.55,white,[0,0,0],'y');for(const y of [-.6,.6])ring(buffer,.38,.02,steel,[0,y,0],'y');
  const sensors=group('sensors',[1.8,.85,.83],[0,.9,.7]);for(const x of [0,.25]){cyl(sensors,.06,.18,steel,[x,0,0],'y');box(sensors,[.13,.12,.12],dark,[x,.1,0]);}
  const proof=group('flow-switch',[-1,.53,1],[0,.5,1]);box(proof,[.18,.18,.18],teal);const control=group('controls',[-3,.98,.1],[-.65,1,.5]);box(control,[.5,.8,.3],steel);box(control,[.34,.22,.035],dark,[0,.15,.18]);
  const load=group('load',[2.6,.12,1.85],[0,.4,1]);box(load,[1.7,.15,.5],white);for(let n=0;n<8;n++)cyl(load,.03,.8,steel,[(n-3.5)*.17,.17,0],'z');pipe(headers,[[3,.65,.2],[3.4,.65,1.85],[2.6,.32,1.85]],hot);pipe(headers,[[2.2,.32,1.85],[2.2,.35,1.15]],cold);addFlow([[-2.5,.65,.85],[2.8,.65,.85],[3,.65,.2],[3.4,.65,1.85],[2.6,.32,1.85]],accent,null);
 }
 function scrubber(){
  const body=group('body',[0,.44,0],[0,0,0]);box(body,[1.32,.23,2.0],graphite,[0,0,0],.09);for(const x of [-.52,.52])box(body,[.12,.35,.4],trim,[x,.08,-.65],.04);shells.push('body','solution','recovery');
  const solution=group('solution',[0,1,.06],[0,.4,.5]);box(solution,[1.23,.95,1.53],'glass',[0,0,0],.18);cyl(solution,.13,.07,dark,[-.39,.51,.28],'y');namePlate(solution,'SCRUBBER',[0,.1,.79]);
  const recovery=group('recovery',[0,1.67,-.05],[0,1.35,-.1]);box(recovery,[1.24,.43,1.47],graphite,[0,0,0],.15);box(recovery,[.97,.055,1.16],dark,[0,.245,0],.12);ring(recovery,.14,.025,steel,[.35,.287,-.3],'y');
  const handle=group('handle',[0,1.65,-1.01],[0,.5,-.6]);for(const x of [-.52,.52])pipe(handle,[[x,-.7,.25],[x,.55,-.15],[x,.69,-.3]],ribs,.045);pipe(handle,[[-.52,.69,-.3],[0,.69,-.3],[.52,.69,-.3]],accent,.063);
  const panel=group('controls',[0,1.99,-.95],[0,.9,-.55]);const face=box(panel,[.75,.22,.3],dark,[0,0,0],.045);face.rotation.x=-.25;for(const x of [-.22,0,.22])cyl(panel,.054,.018,x===0?good:accent,[x,.12,0],'y');
  const battery=group('battery',[0,.84,-.4],[-1.05,.55,-.2]);for(const x of [-.27,.27]){box(battery,[.46,.45,.62],dark,[x,0,0],.035);box(battery,[.49,.07,.65],trim,[x,.25,0]);for(const z of [-.16,.16])cyl(battery,.035,.045,z<0?hot:steel,[x,.31,z],'y');}pipe(battery,[[-.27,.33,.16],[0,.36,.1],[.27,.33,-.16]],hot,.018);
  const brush=group('brush',[0,.24,.7],[0,.06,1.05]),disc=spin(brush,'y','brush');cyl(disc,.56,.08,ribs,[0,0,0],'y');for(let n=0;n<32;n++){const a=n/32*Math.PI*2;box(disc,[.035,.09,.035],accent,[Math.sin(a)*.51,-.075,Math.cos(a)*.51],.004);}cyl(disc,.14,.13,steel,[0,.1,0],'y');
  const bm=group('brush-motor',[0,.53,.7],[0,.75,.9]);cyl(bm,.2,.38,steel,[0,0,0],'y');cyl(bm,.23,.07,dark,[0,.22,0],'y');
  const sf=group('solution-filter',[-.49,.54,.22],[-.8,.4,.5]);cyl(sf,.085,.19,P.cleanWater,[0,0,0],'y');ring(sf,.08,.015,dark,[0,.1,0],'y');pipe(sf,[[0,.1,0],[0,.22,-.1]],blueFlow,.025);
  const valve=group('valve',[-.33,.4,.55],[-.8,.25,.9]);box(valve,[.14,.17,.16],teal);pipe(valve,[[0,.1,-.1],[0,-.12,.1],[.33,-.12,.25]],blueFlow,.025);
  const squeegee=group('squeegee',[0,.19,-1.25],[0,.1,-.9]);pipe(squeegee,[[-.92,0,.16],[0,0,0],[.92,0,.16]],steel,.055);for(const z of [0,.08])pipe(squeegee,[[-.94,-.065,.16+z],[0,-.065,z],[.94,-.065,.16+z]],dark,.025);for(const x of [-.6,.6])cyl(squeegee,.075,.07,dark,[x,.02,.13],'x');
  const hose=group('recovery-hose',[0,0,0],[.8,.3,-.4]);pipe(hose,[[0,.22,-1.25],[.55,.45,-1.15],[.61,1.21,-.9],[.38,1.78,-.45]],dark,.065);
  const vacuum=group('vacuum',[.3,1.31,-.38],[1,.65,-.2]);cyl(vacuum,.18,.32,steel,[0,0,0],'y');fan(vacuum,[0,.17,0],.24,'x','suction');
  const filter=group('filter',[-.25,1.56,-.36],[-.7,1,-.1]);mesh(filter,new THREE.CylinderGeometry(.19,.19,.28,32,1,true),white,[0,0,0]);for(const y of [-.14,.14])ring(filter,.2,.025,dark,[0,y,0],'y');for(let n=0;n<8;n++){const a=n*Math.PI/4;box(filter,[.022,.3,.025],dark,[Math.sin(a)*.2,0,Math.cos(a)*.2],.003);}
  const drain=group('drain',[0,0,0],[-.6,.15,-.6]);pipe(drain,[[-.55,1.51,-.6],[-.69,1.1,-.98],[-.68,.63,-1.05]],dark,.042);cyl(drain,.06,.07,accent,[-.68,.6,-1.05],'y');
  const wheels=group('wheels',[0,.25,-.45],[0,0,0]);for(const x of [-.7,.7]){cyl(wheels,.25,.12,dark,[x,0,0],'x');cyl(wheels,.12,.13,steel,[x,0,0],'x');}for(const x of [-.45,.45])cyl(wheels,.1,.08,dark,[x,-.12,.93],'x');
  addFlow([[-.3,.62,.3],[-.49,.65,.22],[-.33,.4,.55],[0,.22,.8],[0,.03,.86]],blueFlow,'solution',{count:14,onTop:true});addFlow([[0,.02,-1.27],[0,.21,-1.2],[.55,.45,-1.15],[.6,1.21,-.9],[.38,1.78,-.45],[.15,1.6,-.1]],copper,'suction',{count:16,onTop:true});
  // the floor it cleans, and the water in each tank: clean solution goes down as it is used, dirty water comes up in the recovery tank
  scrubFloor=createScrubFloor(THREE);scene.add(scrubFloor.group);
  const level=(color,opacity)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color,roughness:.08,metalness:.05,transparent:true,opacity,depthWrite:false}));m.renderOrder=2;root.add(m);return m;};
  tanks={solution:level(P.cleanWater,.62),recovery:level(P.dirtyWater,.5)};
 }
 function addFlow(points,color,unit,{count=8,onTop=false}={}){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)),new THREE.LineDashedMaterial({color,dashSize:.07,gapSize:.05,transparent:true,opacity:.85,depthTest:false}));line.computeLineDistances();line.visible=false;line.renderOrder=3;root.add(line);paths.push(line);for(let n=0;n<count;n++){const o=new THREE.Mesh(new THREE.SphereGeometry(.045,8,6),new THREE.MeshBasicMaterial({color,depthTest:!onTop}));if(onTop)o.renderOrder=6;root.add(o);flows.push({o,curve,unit,phase:n/count});}}
 function disposeObject(object){const resources=new Set();object.traverse(o=>{if(o.geometry)resources.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){if(m.map)resources.add(m.map);resources.add(m);}});for(const r of resources)r.dispose();}
 function load(next){
  clearHover();disposeObject(root);root.clear();if(guideLines){scene.remove(guideLines);guideLines.geometry.dispose();guideLines.material.dispose();guideLines=null;}groups={};pickables=[];spinners=[];flows=[];paths=[];shells=[];shellApplied=null;leds=[];field=null;zigzag=0;roam=0;travel=0;wasTravelling=false;tanks=null;if(scrubFloor){scrubFloor.dispose();scrubFloor=null;}root.position.set(0,0,0);root.rotation.set(0,0,0);studio.moveContact(0,0);anchors.clear();for(const key of Object.keys(meshesOf))delete meshesOf[key];lastPaint='';for(const spring of springs)spring.reset(0);calloutsShown=false;guidesDrawn=false;leadCurves=[];display=null;displayContext=null;displayTexture=null;displayText='';leadKey='';opening=0;framing=1;module=next;
  if(['single','three'].includes(module.kind))motor(module.kind==='single');else if(module.kind==='alternator')alternator();else if(module.kind==='cascade')cascade();else if(module.kind==='scrubber')scrubber();else instrument();
  // the amber concern marker sits on whichever part the chosen checklist ends on (see placeMarker)
  faultMarker=new THREE.Mesh(new THREE.OctahedronGeometry(.095),new THREE.MeshBasicMaterial({color:'#e09a2e'}));faultMarker.visible=false;markedPart=null;
  studio.track(Object.values(groups),root);buildGuides();resizeScene();resetCamera();schedule();
 }
 // Put the marker above the top of its part, in that part's own space.
 function placeMarker(partId){
  if(faultMarker.parent)faultMarker.parent.remove(faultMarker);markedPart=null;
  const g=groups[partId];if(!g)return;
  if(partId==='leads')faultMarker.position.set(1.1,.15,1.2);
  else{const box=new THREE.Box3().setFromObject(g),middle=box.getCenter(new THREE.Vector3());faultMarker.position.set(middle.x-g.position.x,box.max.y-g.position.y+.14,middle.z-g.position.z);}
  g.add(faultMarker);markedPart=partId;
 }
 function resizeScene(){measuredAt=-1e9;const r=canvas.parentElement.getBoundingClientRect();if(r.width&&r.height){studio.resize(r.width,r.height);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();schedule();}}
 function resetCamera(){const wide=module?.kind==='cascade',instrumentModel=['insulation-tester','multimeter'].includes(module?.kind);camera.position.set(wide?7:instrumentModel?4.2:module?.kind==='scrubber'?-3.8:-4.8,wide?4.5:3.3,wide?9:module?.kind==='scrubber'?5.5:7);controls.target.set(instrumentModel?.7:0,1.15,0);
  // a tall, narrow stage sees less to the sides: stand back so the whole machine fits
  if(camera.aspect<1.25)camera.position.sub(controls.target).multiplyScalar(Math.min(2,1.25/camera.aspect)).add(controls.target);
  framing=1;controls.update();}
 function cameraAction(action,animate=false){const from=camera.position.clone(),fromTarget=controls.target.clone();cameraTween=null;if(action==='reset')resetCamera();else{const offset=camera.position.clone().sub(controls.target);if(action==='focus'&&groups[state?.part]){flyTo(state.part);return;}else if(action.startsWith('view:')){const d=viewDirection(action.slice(5));if(d)camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(...d).normalize(),offset.length());}else if(action.startsWith('rotate'))offset.applyAxisAngle(new THREE.Vector3(0,1,0),(action==='rotate-left'?-1:1)*(animate?.55:.3));else offset.setLength(THREE.MathUtils.clamp(offset.length()*(action==='zoom-in'?.83:1.17),controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(offset);}if(animate&&!reduced.matches){cameraTween={from,fromTarget,to:camera.position.clone(),toTarget:controls.target.clone(),progress:0};camera.position.copy(from);controls.target.copy(fromTarget);}controls.update();schedule();}

 // Fly to a part: aim at where it will be once the slider settles, keeping the current viewing direction.
 function anchorOf(id){let a=anchors.get(id);if(!a){const box=new THREE.Box3().setFromObject(groups[id]);a=box.getCenter(new THREE.Vector3()).sub(groups[id].position);anchors.set(id,a);}return a;}
 function flyTo(id){
  const g=groups[id];if(!g)return;
  const spot=g.userData.base.clone().addScaledVector(g.userData.offset,waveFactor(g.userData.layer,(state?.open||0)/100)).add(anchorOf(id)),radius=new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).length()/2;
  const from=camera.position.clone(),fromTarget=controls.target.clone(),direction=from.clone().sub(fromTarget).normalize(),to=spot.clone().addScaledVector(direction,THREE.MathUtils.clamp(2.6+radius*2.2,controls.minDistance,controls.maxDistance));
  if(reduced.matches){camera.position.copy(to);controls.target.copy(spot);cameraTween=null;}else cameraTween={from,fromTarget,to,toTarget:spot,progress:0};
  controls.update();schedule();
 }
 const ray=new THREE.Raycaster(),point=new THREE.Vector2(),projected=new THREE.Vector3();
 const reachable=object=>{for(let o=object;o;o=o.parent)if(!o.visible)return false;return true;};
 function hitAt(p){const r=canvas.getBoundingClientRect();if(!r.width||!r.height||p.x<0||p.y<0||p.x>r.width||p.y>r.height)return null;point.set(p.x/r.width*2-1,-p.y/r.height*2+1);ray.setFromCamera(point,camera);return ray.intersectObjects(pickables,false).find(hit=>{for(let o=hit.object;o;o=o.parent)if(!o.visible)return false;return hit.object.material.opacity>.25||hit.object.userData.dimmed;})?.object.userData.part;}
 const meshesFor=id=>meshesOf[id]??=(()=>{const list=[];groups[id].traverse(o=>{if(o.material?.emissive)list.push(o);});return list;})();
 function paintHighlights(time=0){
  if(!state)return;
  const glow=state.glow!==false,faults=state.glowParts||[],pulsing=faults.length>0&&!reduced.matches,key=`${hover}|${state.part}|${state.targetPart}|${glow}|${faults}|${studio.look}`;
  if(!pulsing&&key===lastPaint)return;lastPaint=key;
  const colours=studio.look==='hologram'?{hover:0x8b7bff,target:0x2fb7bf,selected:0xffd7ae}:{hover:0x6d63f0,target:0x1b9aa3,selected:0xffd0a0},wave=.5+.5*Math.sin(time*4.2);
  for(const id of Object.keys(groups)){
   const fault=faults.includes(id),target=id===state.targetPart,color=fault?0xd23a4b:id===hover?colours.hover:target?colours.target:id===state.part?colours.selected:0;
   const strength=fault?.3+.55*(pulsing?wave:1):(id===hover||target)?.45:id===state.part?.5:.25,intensity=glow?strength:strength*.3;
   for(const o of meshesFor(id)){o.material.emissive.set(color);o.material.emissiveIntensity=color?intensity:0;}
  }
 }
 const highlight=()=>paintHighlights(performance.now()/1000);
 // Leader-line callouts, spread by the shared UI so names never overlap.
 const shown=object=>{for(let o=object;o;o=o.parent)if(!o.visible)return false;return true;};
 function updateCallouts(progress){
  if(!state.labels){if(calloutsShown){calloutsShown=false;onCallouts([],0,0);}return;}
  const {width,height}=canvas.getBoundingClientRect(),headline=module.parts.filter((p,i,all)=>all.findIndex(q=>q.group===p.group)===i).slice(0,3).map(p=>p.id),ids=progress>.35?Object.keys(groups):[state.part,state.targetPart,...headline],items=[];
  for(const id of new Set(ids)){const g=groups[id];if(!g||!shown(g))continue;projected.copy(anchorOf(id));g.localToWorld(projected);projected.project(camera);if(projected.z>=1)continue;items.push({id,name:module.parts.find(p=>p.id===id)?.name||id,x:(projected.x*.5+.5)*width,y:(-projected.y*.5+.5)*height});}
  calloutsShown=true;onCallouts(items,width,height);
 }
 // Guides: dashed explode lines from each part's resting place to where it floats now.
 function buildGuides(){
  const ids=Object.keys(groups),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(ids.length*6),3));
  guideLines=new THREE.LineSegments(geometry,new THREE.LineDashedMaterial({color:0x4f46e5,dashSize:.07,gapSize:.05,transparent:true,opacity:.8,depthTest:false}));guideLines.frustumCulled=false;guideLines.renderOrder=4;guideLines.visible=false;guideLines.userData.ids=ids;scene.add(guideLines);
 }
 function updateGuides(){
  const on=state.guides&&state.open>0&&opening>.01;
  if(!guideLines||!on){if(guideLines&&guidesDrawn){guideLines.visible=false;guidesDrawn=false;}return;}
  const positions=guideLines.geometry.attributes.position;
  guideLines.userData.ids.forEach((id,i)=>{const g=groups[id],a=anchorOf(id);positions.array.set([g.userData.base.x+a.x,g.userData.base.y+a.y,g.userData.base.z+a.z,g.position.x+a.x,g.position.y+a.y,g.position.z+a.z],i*6);});
  positions.needsUpdate=true;guideLines.computeLineDistances();guideLines.material.color.set(studio.look==='hologram'?0x8b7bff:0x4f46e5);guideLines.visible=true;guidesDrawn=true;
 }
 function clearHover(){hoverPoint=null;if(hover)onHover(null);hover=null;tooltip.hidden=true;canvas.style.cursor='grab';if(state)highlight();schedule();}
 function updateHover(){const id=hoverPoint&&pointers.size===0?hitAt(hoverPoint):null;if(id!==hover){hover=id;onHover(id,hoverMoved);highlight();}hoverMoved=false;const part=module.parts.find(p=>p.id===id);tooltip.hidden=!part||!hoverPoint;canvas.style.cursor=pointers.size?'grabbing':part?'pointer':'grab';if(!part||!hoverPoint)return;tooltip.firstElementChild.textContent=part.name;tooltip.lastElementChild.textContent=partAbout(part);const r=canvas.getBoundingClientRect();tooltip.style.left=`${Math.max(8,Math.min(hoverPoint.x+13,r.width-tooltip.offsetWidth-8))}px`;tooltip.style.top=`${Math.max(8,Math.min(hoverPoint.y+14,r.height-tooltip.offsetHeight-8))}px`;}
 let zigzag=0,roam=0,scrubFloor=null,tanks=null,travel=0,wasTravelling=false;
 // Layout is measured a few times a second, not every frame (reading sizes during an animation forces layout).
 let bottomBar=null,measuredAt=-1e9,measured=[1,1,0];
 const measure=time=>{if(time-measuredAt>300){measuredAt=time;measured=[canvas.clientWidth,canvas.clientHeight,(bottomBar??=canvas.parentElement.querySelector('.lk-bottom'))?.offsetHeight||0];}return measured;};
 // X-ray ghosts the outer shells; focus-dim ghosts every part except the selected one. Both are decided together so they never undo each other.
 function applyGhosts(){const key=`${Boolean(state.xray)}|${Boolean(state.focusDim)}|${state.part}`;if(key===shellApplied)return;shellApplied=key;const dim=Boolean(state.focusDim)&&state.part&&state.part!=='overview'&&groups[state.part];for(const [id,g] of Object.entries(groups)){const veil=state.xray&&shells.includes(id)?.09:dim&&id!==state.part?FOCUS_DIM:null;ghost(g,veil!==null,veil??.09);g.traverse(o=>{if(o.isMesh)o.userData.dimmed=veil===FOCUS_DIM;});}}
 function render(time){
  frame=0;if(!module||!state||!active||!visible||document.hidden)return;const dt=Math.min(previous?(time-previous)/1000:.016,.05);previous=time;
  // Each layer chases its own wave of the slider with a spring of its own weight.
  const goal=state.open/100;let springing=false;springs.forEach((spring,layer)=>{if(spring.step(dt,waveFactor(layer,goal),reduced.matches))springing=true;});
  opening=(springs[0].value+springs[1].value+springs[2].value+springs[3].value)/4;
  for(const g of Object.values(groups)){const f=springs[g.userData.layer].value;g.position.copy(g.userData.base).addScaledVector(g.userData.offset,f);if(g.userData.spread)for(const c of g.children)c.position.x=c.userData.homeX*(1+f);}
  if(module.kind==='scrubber'){const goalZoom=state.running&&opening<.05?1:0;roam+=(goalZoom-roam)*(1-Math.exp(-dt*1.5));if(Math.abs(goalZoom-roam)>.002)springing=true;}
  const nextFraming=1+opening*.45+roam*.3;camera.position.sub(controls.target).multiplyScalar(nextFraming/framing).add(controls.target);framing=nextFraming;
  if(cameraTween){const t=cameraTween;t.progress=Math.min(1,t.progress+dt/.9);const mix=springEase(t.progress);camera.position.lerpVectors(t.from,t.to,mix);controls.target.lerpVectors(t.fromTarget,t.toTarget,mix);if(t.progress===1)cameraTween=null;}
  const turning=state.running&&!reduced.matches;
  // Only the scrubber travels: forward, brush first, in overlapping lanes across a dirty floor, cleaning it as it goes.
  // Each run starts on a fresh dirty floor; when it stops it drives back to its parking place.
  if(module.kind==='scrubber'){
   const travelling=turning&&opening<.05,uses=new Set(model.requested||[]);
   if(travelling&&!wasTravelling){travel=0;scrubFloor?.reset();}wasTravelling=travelling;
   if(travelling){const lap=Math.floor(travel/SCRUB_PATH.total);travel+=dt*.32;if(Math.floor(travel/SCRUB_PATH.total)>lap)scrubFloor?.relay();}
   const goal=travelling?scrubPose(travel):{x:0,z:0,yaw:0},ease=1-Math.exp(-dt*(travelling?6:2.5));
   root.position.x+=(goal.x-root.position.x)*ease;root.position.z+=(goal.z-root.position.z)*ease;root.rotation.y+=(turnTo(root.rotation.y,goal.yaw)-root.rotation.y)*ease;studio.moveContact(root.position.x,root.position.z);
   if(scrubFloor){
    scrubFloor.group.visible=opening<.05;if(scrubFloor.step(dt))springing=true;
    if(travelling){const yaw=root.rotation.y,sin=Math.sin(yaw),cos=Math.cos(yaw);
     scrubFloor.clean({x:root.position.x+sin*.7,z:root.position.z+cos*.7,r:.54},{x:root.position.x-sin*1.25,z:root.position.z-cos*1.25,yaw,half:.94},{scrub:uses.has('brush'),wetting:uses.has('solution'),drying:uses.has('suction')});}
   }
   if(tanks){const used=Math.min(1,travel/SCRUB_PATH.total),show=opening<.05;
    const fresh=.78*(1-.65*used),dirty=.05+.2*used*(uses.has('suction')?1:0);
    tanks.solution.visible=show;tanks.solution.scale.set(1.08,fresh,1.38);tanks.solution.position.set(0,1-.44+fresh/2,.06);
    tanks.recovery.visible=show&&dirty>.06;tanks.recovery.scale.set(1.05,dirty,1.25);tanks.recovery.position.set(0,1.67-.18+dirty/2,-.05);}
  }
  if(state.autoRotate&&!hoverPoint&&!pointers.size&&!reduced.matches){const offset=camera.position.clone().sub(controls.target);offset.applyAxisAngle(new THREE.Vector3(0,1,0),dt*.025);camera.position.copy(controls.target).add(offset);}
  for(const {o,axis,unit} of spinners){const enabled=unit===null?turning:turning&&model.requested?.includes(unit);if(enabled)o.rotation[axis]+=dt*(module.kind==='cascade'?3.2:(model.speed||1200)/60*Math.PI*2*.025)*(model.direction||1);}
  if(field){field.visible=Boolean(state.flow)||(state.xray&&state.running);if(turning)field.rotation.x+=dt*(model.synchronous||1500)/60*Math.PI*2*.025;}
  applyGhosts();
  for(let n=0;n<leds.length;n++)leds[n].material.color.set(state.inputs.unavailable===n+1?P.electrical:state.running&&model.requested.includes(n)?good:trim);
  for(const line of paths)line.visible=Boolean(state.flow);
  for(const f of flows){f.o.visible=f.lead?Boolean(state.flow&&state.connected):state.running&&model.delivered>0&&(f.unit===null||model.requested.includes(f.unit))&&opening<.05;if(f.o.visible){if(!reduced.matches)f.phase=(f.phase+dt*.18)%1;f.o.position.copy(f.curve.getPointAt(f.phase));}}
  if(groups['start-switch'])groups['start-switch'].children.slice(1).forEach((arm,n)=>{arm.position.y=(n===0?-1:1)*(state.running?.32:.2);arm.rotation.z=(n===0?-1:1)*(state.running?.3:0);});
  if(displayTexture){const text=model.display;if(text!==displayText){displayText=text;displayContext.fillStyle='#c6d2b3';displayContext.fillRect(0,0,512,224);displayContext.fillStyle='#262e2a';displayContext.font='bold 55px monospace';displayContext.textAlign='center';displayContext.fillText(text,256,133);displayTexture.needsUpdate=true;}}
  if(groups.dial)groups.dial.rotation.z=module.kind==='multimeter'?({V:-.65,A:.65,'Ω':1.4})[state.inputs.function]:Math.log2(state.inputs.testVoltage/50)*.4;
  if(state.faultPart&&state.faultPart!==markedPart)placeMarker(state.faultPart);
  faultMarker.visible=Boolean(state.inspectionFault);
  const [width,height,bottom]=measure(time);studio.fit(camera,width,height,camera.aspect<0.8?Math.max(bottom,Math.round(height*.3)):bottom);camera.lookAt(controls.target);scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);updateCallouts(opening);
  updateHover();paintHighlights(time/1000);updateGuides();
  const moving=Boolean(cameraTween)||turning||springing||(module.kind==='scrubber'&&(Math.abs(root.position.x)>.002||Math.abs(root.position.z)>.002))||(state.autoRotate&&!hoverPoint&&!pointers.size&&!reduced.matches)||(state.glowParts?.length>0&&!reduced.matches);
  studio.render(camera,time,moving);if(moving)schedule();
 }
 function schedule(){if(!frame&&active&&visible&&!document.hidden)frame=requestAnimationFrame(render);}
 const pointers=new Map();let down=null,multiple=false,span=null;
 function cancelGesture(){pointers.clear();down=null;multiple=false;span=null;clearHover();}
 const local=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
 // The machine opens only from "View inside": scrolling scrolls the page and a pinch does not open it.
 canvas.addEventListener('pointerdown',e=>{cameraTween=null;pointers.set(e.pointerId,local(e));down={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};clearHover();if(pointers.size>1){multiple=true;down=null;span=pointers.size===2?distance():null;}},{signal});
 canvas.addEventListener('pointermove',e=>{if(down?.id===e.pointerId&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)down.moved=true;if(pointers.has(e.pointerId)){pointers.set(e.pointerId,local(e));if(pointers.size===2)span=distance();}if(e.pointerType!=='touch'&&!e.buttons&&!pointers.size){hoverPoint=local(e);hoverMoved=true;schedule();}},{signal});
 canvas.addEventListener('pointerup',e=>{const click=!multiple&&down?.id===e.pointerId&&!down.moved&&e.button===0;pointers.delete(e.pointerId);if(!pointers.size){multiple=false;down=null;span=null;}if(click){camera.lookAt(controls.target);scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);const id=hitAt(local(e));if(id)onSelect(id);}if(e.pointerType!=='touch'){hoverPoint=local(e);hoverMoved=true;schedule();}},{signal});
 canvas.addEventListener('pointerenter',e=>{hoverPoint=local(e);hoverMoved=true;schedule();},{signal});canvas.addEventListener('pointerleave',clearHover,{signal});canvas.addEventListener('pointercancel',cancelGesture,{signal});window.addEventListener('blur',cancelGesture,{signal});
 canvas.addEventListener('keydown',e=>{if(e.key==='Escape')clearHover();if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();cameraTween=null;onReveal(e.key==='Home'?0:e.key==='End'?100:openingFromPixels(state.open,e.key==='ArrowUp'?100:-100));}},{signal});
 document.addEventListener('visibilitychange',()=>{previous=0;if(document.hidden)cancelGesture();else{clearHover();schedule();}},{signal});reduced.addEventListener('change',schedule,{signal});controls.addEventListener('start',()=>{cameraTween=null;});controls.addEventListener('change',schedule);
 const resize=new ResizeObserver(resizeScene);resize.observe(canvas.parentElement);const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;previous=0;if(visible)schedule();else clearHover();});observer.observe(canvas);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();canvas.dispatchEvent(new CustomEvent('viewer-unavailable'));},{signal});
 const invalidate=()=>{measuredAt=-1e9;schedule();};
 return {load,flyTo,invalidate,setState(next,result){state=next;model=result;const key=`${state.connected}:${state.inputs.function}:${state.inputs.jack}`;if(groups.leads&&key!==leadKey){leadKey=key;rebuildLeads();}highlight();schedule();},cameraAction,clearHover,setActive(value){active=value;previous=0;cancelGesture();if(!active&&frame){cancelAnimationFrame(frame);frame=0;}if(active){resizeScene();schedule();}},destroy(){active=false;if(frame)cancelAnimationFrame(frame);abort.abort();scrubFloor?.dispose();scrubFloor=null;resize.disconnect();observer.disconnect();controls.dispose();onCallouts([],0,0);disposeObject(root);if(guideLines){scene.remove(guideLines);guideLines.geometry.dispose();guideLines.material.dispose();}studio.dispose();}};
}
