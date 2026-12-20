// Where the learner stands for a task, and where the instruction card hangs. Pure, so it is tested without a headset.
// Stage metres; the learner faces -z and the stage point they are given is STAND_AHEAD in front of them (see session.jsx).
// session.jsx takes these two from here: this file must stay importable without three.
export const STAND_AHEAD=0.45,EYE_ABOVE=0.45,REACH=0.75,COMFORT=0.65,CARD_W=0.5,CARD_H=0.35,CARD_CLEAR=0.3,CARD_MIN_EYE=0.7;
// Without a state: the middle of the places a task frames (task.FOCUS: centres on the z = 0 plane), at the height of that middle.
// A task without framings gets the bench in front of the machine.
export const BENCH=[0,0.3,0];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const round=v=>Math.round(v*1000)/1000;
function focusMean(task){
 const list=Object.values(task?.FOCUS||{}).filter(f=>Array.isArray(f?.c)&&Number.isFinite(f.c[0])&&Number.isFinite(f.c[1]));
 if(!list.length)return [...BENCH];
 const mean=i=>list.reduce((sum,f)=>sum+f.c[i],0)/list.length;
 return [round(mean(0)),round(mean(1)),0];
}
// What the learner has to touch in a state: the part the rules are waiting on and the place it goes, as stage points.
// Parts the rules could press (inspect markers) are all included so a card never hides the second marker either.
export function zoneCentre(task,state){
 const zone=task&&state&&task.rules.targetZone(state),box=zone&&task.ZONES?.[zone];
 return box?box.min.map((v,i)=>(v+box.max[i])/2):null;
}
// withZone=false leaves the destination out: the parts to pick up or press only.
export function targetsFor(task,state,withZone=true){
 const out=[];if(!task||!state)return out;
 const r=task.rules,places=task.places(state),at=part=>{try{return task.anchorAt(part,places[part]);}catch{return null;}};
 const part=r.targetPart(state),centre=withZone&&zoneCentre(task,state);
 if(part){const p=at(part);if(p)out.push(p);}
 for(const id of r.press||[])if(id!==part&&r.canGrab(state,id)){const p=at(id);if(p)out.push(p);}
 if(centre)out.push(centre);
 return out;
}
// The point the learner stands in front of. With a state it is the middle of what must be touched in that step (a wall plug 0.7 m
// behind the machine is out of reach from a fixed spot, so the learner is moved to each step); with none, the old fixed place.
export function standAtFor(task,state){
 const all=targetsFor(task,state);
 if(!all.length){
  const key=state&&task?.focusFor?.(state),c=key&&task?.FOCUS?.[key]?.c;
  if(Array.isArray(c)&&Number.isFinite(c[0])&&Number.isFinite(c[1]))return [round(c[0]),round(c[1]),0];
  return focusMean(task);
 }
 // Targets spread along z (a filter at the tray and the sink 1 m behind it) are not all within reach of an eye that is STAND_AHEAD
 // in front of their middle, so slide the learner forward (stand point further back) just until everything is comfortably near.
 const fit=list=>{
  const m=i=>list.reduce((sum,p)=>sum+p[i],0)/list.length,x=m(0),y=m(1),z=m(2);let best=null;
  for(let dz=0;dz<=STAND_AHEAD+1e-9;dz+=0.05){
   const eye=[x,y+EYE_ABOVE,z-dz+STAND_AHEAD],far=Math.max(...list.map(p=>dist(eye,p)));
   if(!best||far<best.far-1e-9)best={dz,far};
   if(far<=COMFORT){best={dz,far};break;}
  }
  return {at:[round(x),round(y),round(z-best.dz)],far:best.far};
 };
 const both=fit(all);if(both.far<=REACH)return both.at;
 // a destination that cannot be reached from the pickup place (the bin on the far side) is walked to: stand for what is picked up
 const things=targetsFor(task,state,false);return (things.length?fit(things):both).at;
}
// Is the place the held part must go beyond arm's reach from where the learner stands? Then the learner is told to walk with it.
export const walkNeeded=(task,state,standAt)=>{const c=zoneCentre(task,state);return Boolean(c)&&dist(eyeOf(standAt),c)>REACH;};
export const eyeOf=standAt=>[standAt[0],standAt[1]+EYE_ABOVE,standAt[2]+STAND_AHEAD];
// Does the segment eye->target pass through the card? The card is a vertical-ish quad turned to the eye; test the segment against
// its plane, then the hit point against the card rectangle widened by a margin.
export function cardBlocks(eye,centre,target,margin=0.04){
 const n=[eye[0]-centre[0],eye[1]-centre[1],eye[2]-centre[2]],len=Math.hypot(...n);if(!len)return true;
 n[0]/=len;n[1]/=len;n[2]/=len;
 const side=[n[2],0,-n[0]],sl=Math.hypot(side[0],side[2])||1;side[0]/=sl;side[2]/=sl;       // horizontal axis across the card
 const up=[n[1]*side[2]-n[2]*side[1],n[2]*side[0]-n[0]*side[2],n[0]*side[1]-n[1]*side[0]];
 const dE=(eye[0]-centre[0])*n[0]+(eye[1]-centre[1])*n[1]+(eye[2]-centre[2])*n[2],dT=(target[0]-centre[0])*n[0]+(target[1]-centre[1])*n[1]+(target[2]-centre[2])*n[2];
 if(dE*dT>0)return false;                                    // both ends on the same side: the segment never crosses the plane
 const u=dE/(dE-dT),h=[eye[0]+(target[0]-eye[0])*u-centre[0],eye[1]+(target[1]-eye[1])*u-centre[1],eye[2]+(target[2]-eye[2])*u-centre[2]];
 const a=h[0]*side[0]+h[1]*side[1]+h[2]*side[2],b=h[0]*up[0]+h[1]*up[1]+h[2]*up[2];
 return Math.abs(a)<=CARD_W/2+margin&&Math.abs(b)<=CARD_H/2+margin;
}
// Candidate places for the card, relative to the stand point: beside the learner (right, left), further out, then high. The first one
// that is far enough from the eyes, away from every target and not in front of one wins; if none is clean, the most open one.
const SPOTS=[[0.6,0.25,0],[-0.6,0.25,0],[0.75,0.45,-0.1],[-0.75,0.45,-0.1],[0,0.95,0.05],[0.9,0.1,0.1],[-0.9,0.1,0.1]];
export function cardPoseFor(standAt,targets=[]){
 const eye=eyeOf(standAt);let best=null;
 for(const s of SPOTS){
  const centre=[standAt[0]+s[0],standAt[1]+s[1],standAt[2]+s[2]];
  const near=targets.length?Math.min(...targets.map(t=>dist(centre,t))):9,blocked=targets.some(t=>cardBlocks(eye,centre,t));
  const far=dist(centre,eye)>=CARD_MIN_EYE,clean=!blocked&&near>=CARD_CLEAR&&far;
  const score=(clean?100:0)+(blocked?0:10)+Math.min(near,1)+(far?1:0);
  if(!best||score>best.score)best={centre,score,clean};
  if(clean)break;
 }
 return {position:best.centre,lookAt:eye,clean:best.clean};
}
