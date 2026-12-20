// The same practice rules as the screen interaction (interaction.jsx), but judged in metres in front of a headset: your own
// hands pinch to pick things up and touch to press, or a controller's trigger/squeeze grabs. The task's rules and the shared
// reducer decide what a drop or press means; nothing here knows about a particular task.
//
// inputs (every frame, stage world coordinates, metres): [{id, kind:'hand'|'controller', tracked, point, tip, thumb, index, squeeze, trigger}]
// world: anchorWorld(part); optional reach(part) -> metres, a grab radius for a big part -> [x,y,z]; zoneBox(zone) -> {min,max}|null; hold(part, [x,y,z] | null)
// report: {hover:{[inputId]:part|null}, held:[{part,hands}], pinching:{[inputId]:boolean}}
// rules.partDepth is deliberately ignored: it lifts a part to a screen depth so it reads well under a flat pointer, but here the
// hand itself sets the depth and a part that jumped away from the fingers would feel broken.
import {LOST_GRACE,COOLDOWN} from '../interaction.jsx';
export const GRAB_RADIUS_XR=0.07,PRESS_RADIUS_XR=0.03,PINCH_ON=0.022,PINCH_OFF=0.04,ZONE_MARGIN=0.03,HINT_GAP=1.2,DWELL_S=0.25,DWELL_SPEED=0.3;   // a touch presses only after the tip stays on the part this long, slower than this (m/s)
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

export function createXRInteraction({rules,world,getState,dispatch,onHint=()=>{},onEvent=()=>{}}){
 const CARRY=rules.carry,PRESS=rules.press;
 const grabbed=new Map();        // part -> {start: anchor when first taken, hands: Map(input id -> {offset, last})}
 const handOf=new Map();         // input id -> part it holds
 const lost=new Map();           // input id -> seconds without tracking while holding
 const pinch=new Map();          // input id -> pinching now (kept across a tracking gap so the pinch is not re-detected)
 const visit=new Map();          // input id -> the part its fingertip already pressed on this visit (re-arms when it leaves)
 let cooldown=0,clock=0,hintAt=-9;
 const usable=(parts)=>parts.filter(part=>rules.canGrab(getState(),part));
 const dwell=new Map();          // input id -> {part, t, at}: how long a fingertip has rested on a pressable part
 // radius may be a number or a function of the part: world.reach(part) can give a big part (the lid, 0.4 m wide, with one anchor) a bigger one
 const nearest=(from,parts,radius)=>{let best=null,bestD=Infinity;for(const part of parts){const r=typeof radius==='function'?radius(part):radius,d=dist(from,world.anchorWorld(part));if(d<r&&d<bestD){best=part;bestD=d;}}return best;};
 const reachOf=part=>Math.max(GRAB_RADIUS_XR,world.reach?.(part)||0);
 function hint(message){if(message&&clock-hintAt>HINT_GAP){hintAt=clock;onHint(message);}}
 function pinching(input){
  if(input.kind!=='hand')return Boolean(input.trigger||input.squeeze);
  if(!input.thumb||!input.index)return false;
  const d=dist(input.thumb,input.index),was=pinch.get(input.id)||false;
  return was?d<PINCH_OFF:d<PINCH_ON;   // two thresholds: a hand hovering around one value must not flicker
 }
 function position(rec){
  const p=[0,0,0];for(const h of rec.hands.values()){p[0]+=h.last[0]+h.offset[0];p[1]+=h.last[1]+h.offset[1];p[2]+=h.last[2]+h.offset[2];}
  const n=rec.hands.size;return [p[0]/n,p[1]/n,p[2]/n];
 }
 // The part moves with the fingers by the amount they move (not snapped to them), so it does not jump at the grab and the
 // distance pulled is the distance the hand really travelled.
 function take(input,part){
  const here=world.anchorWorld(part);let rec=grabbed.get(part);
  if(!rec){rec={start:[...here],hands:new Map()};grabbed.set(part,rec);}
  rec.hands.set(input.id,{offset:[here[0]-input.point[0],here[1]-input.point[1],here[2]-input.point[2]],last:[...input.point]});
  handOf.set(input.id,part);onEvent({type:'grab',part});
 }
 function release(id){
  const part=handOf.get(id);if(part===undefined)return;
  const rec=grabbed.get(part),here=position(rec);handOf.delete(id);lost.delete(id);
  rec.hands.delete(id);
  if(rec.hands.size){const now=position(rec);for(const h of rec.hands.values())for(let i=0;i<3;i++)h.offset[i]+=here[i]-now[i];return;}   // another hand still has it: it stays put
  grabbed.delete(part);
  const state=getState(),box=zone=>world.zoneBox(zone);
  const ctx={pulled:dist(here,rec.start),inZone:zone=>{const b=box(zone);return Boolean(b)&&here.every((v,i)=>v>=b.min[i]-ZONE_MARGIN&&v<=b.max[i]+ZONE_MARGIN);}};
  const action=rules.release(state,part,ctx);
  world.hold(part,null);
  if(action){const out=dispatch(action);onEvent({type:'action',part,action,blocked:out.blocked});if(out.blocked)hint(out.message);}
  else{
   onEvent({type:'dropped',part});const zone=rules.targetZone(state);
   hint(rules.missHint?.(state,part,ctx)??(zone&&rules.targetPart(state)===part?`Not quite — put ${rules.label(part)} ${rules.zoneLabel(zone)}.`:'Not needed now. See the checklist for the next step.'));
  }
 }
 function press(part){cooldown=COOLDOWN;const state=getState(),action=rules.pressAction(state,part);if(!action)return;const out=dispatch(action);onEvent({type:'action',part,action,blocked:out.blocked});if(out.blocked)hint(out.message);}
 // pinch (or trigger) just closed: pick something up, or squeeze a latch, or say why not
 function begin(input){
  const candidate=nearest(input.point,usable(CARRY),reachOf);
  const target=nearest(input.point,usable(PRESS),PRESS_RADIUS_XR)??nearest(input.tip,usable(PRESS),PRESS_RADIUS_XR);
  // both in reach: a latch is small and exact, a carried part is big and forgiving, so the nearer one wins and a tie goes to the latch
  if(candidate&&!(target&&dist(input.point,world.anchorWorld(target))<=dist(input.point,world.anchorWorld(candidate))))return take(input,candidate);
  if(target){if(cooldown===0){press(target);visit.set(input.id,target);}return;}
  const state=getState(),wrong=nearest(input.point,[...CARRY,...PRESS].filter(part=>!rules.canGrab(state,part)),reachOf);
  if(wrong){const next=rules.targetPart(state);hint(next?`See the checklist: next is ${rules.label(next)}.`:'The sequence is complete.');}
 }
 return {
  update(dt,inputs){
   clock+=dt;cooldown=Math.max(0,cooldown-dt);
   const live=new Map(inputs.filter(i=>i&&i.tracked).map(i=>[i.id,i])),report={hover:{},held:[],pinching:{}};
   // a hand that is not seen keeps its grip for a moment, then lets go where it was last seen
   for(const id of [...handOf.keys()])if(!live.has(id)){const t=(lost.get(id)||0)+dt;lost.set(id,t);if(t>LOST_GRACE)release(id);}else lost.delete(id);
   for(const input of live.values()){
    const was=pinch.get(input.id)||false,now=pinching(input);pinch.set(input.id,now);
    if(now&&!was)begin(input);
    if(!now&&handOf.has(input.id))release(input.id);
    if(now||handOf.has(input.id))dwell.delete(input.id);
    if(!now&&!handOf.has(input.id)){
     // touch to press: the tip must rest on the part (slowly, for DWELL_S) so a hand sweeping past or reaching for something else
     // presses nothing; once per visit, and only after the cooldown
     const target=nearest(input.tip,usable(PRESS),PRESS_RADIUS_XR),d=dwell.get(input.id),moved=d?dist(d.at,input.tip)/Math.max(dt,1e-3):0;
     if(!target){visit.delete(input.id);dwell.delete(input.id);}
     else{
      const rec=d&&d.part===target?d:{part:target,t:0,at:[...input.tip]};
      rec.t=moved>DWELL_SPEED&&d?0:rec.t+dt;rec.at=[...input.tip];dwell.set(input.id,rec);
      if(rec.t>=DWELL_S&&visit.get(input.id)!==target&&cooldown===0){press(target);visit.set(input.id,target);}
     }
    }
    const held=handOf.get(input.id);if(held!==undefined)grabbed.get(held).hands.get(input.id).last=[...input.point];
    report.pinching[input.id]=now;
    report.hover[input.id]=nearest(input.point,usable(CARRY),reachOf)??nearest(input.tip,usable(PRESS),PRESS_RADIUS_XR);
   }
   for(const [part,rec] of grabbed){world.hold(part,position(rec));report.held.push({part,hands:rec.hands.size});}
   return report;
  },
  // Forget everything (leaving VR, reset): parts return to their resting places. The pinch state is kept on purpose: a hand that is
  // still closed must open first, or the next frame would read it as a fresh pinch and grab whatever now lies under it.
  cancel(){for(const part of grabbed.keys())world.hold(part,null);grabbed.clear();handOf.clear();lost.clear();visit.clear();dwell.clear();},
  get holding(){return [...handOf.values()];}
 };
}
