import test from 'node:test';
import assert from 'node:assert/strict';
import {task as bag} from '../src/views/sim3d/tasks/bag.jsx';
import {task as terminals} from '../src/views/sim3d/tasks/terminals.jsx';
import {TASKS} from '../src/views/sim3d/tasks/index.jsx';
import {UNPLUG_DISTANCE} from '../src/views/sim3d/tasks/vacuum.jsx';
import {initialPractice,reducePractice} from '../src/models/maintenance-state.jsx';
import {createXRInteraction,GRAB_RADIUS_XR,PRESS_RADIUS_XR,PINCH_ON,PINCH_OFF} from '../src/views/sim3d/xr/interaction-xr.jsx';

// A WebGL-free 3D world: parts rest where the state says, zones are the task's boxes, a held part sits where the hand put it.
// Fake hands follow simple paths; everything goes through the real task rules and the real reducer.
const DT=1/30;
function sim(task){
 let state=initialPractice(task.kind);const held=new Map(),messages=[],events=[];
 const world={
  anchorWorld:part=>held.get(part)??task.anchorAt(part,task.places(state)[part]),
  zoneBox:zone=>task.ZONES[zone]??null,
  hold:(part,at)=>at?held.set(part,at):held.delete(part),
  reach:part=>part==='head'?0.2:0
 };
 const dispatch=action=>{const out=reducePractice(state,{...action,now:0});state=out.state;if(out.message)messages.push(out.message);return out;};
 const ix=createXRInteraction({rules:task.rules,world,getState:()=>state,dispatch,onHint:m=>messages.push(m),onEvent:e=>events.push(e)});
 const s={task,world,ix,messages,events,held,dispatch,get state(){return state;},report:null};
 const hand=(id,point,gap,extra={})=>{const index=[point[0]+gap/2,point[1],point[2]],thumb=[point[0]-gap/2,point[1],point[2]];return {id,kind:'hand',tracked:true,point,tip:index,thumb,index,squeeze:false,trigger:false,...extra};};
 s.hand=hand;
 // an open hand whose index fingertip (not the pinch midpoint) is at the point
 const tipAt=(id,p)=>hand(id,[p[0]-0.04,p[1],p[2]],0.08);s.tipAt=tipAt;
 s.step=(inputs,seconds=DT)=>{for(let t=0;t<seconds-1e-9;t+=DT)s.report=ix.update(DT,inputs);};
 const OPEN=0.08,CLOSED=0.01;
 const lerp=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
 s.at=part=>world.anchorWorld(part);
 // move an open or closed hand from one point to another
 s.move=(id,from,to,gap,seconds=0.6)=>{const n=Math.max(1,Math.round(seconds/DT));for(let i=1;i<=n;i++)s.step([hand(id,lerp(from,to,i/n),gap)]);};
 // pinch a part, carry it along the waypoints, open the hand
 s.carry=(id,part,points)=>{
  const start=s.at(part);s.step([hand(id,start,OPEN)],0.1);s.step([hand(id,start,CLOSED)],0.2);
  let at=start;for(const p of points){s.move(id,at,p,CLOSED);at=p;}
  s.step([hand(id,at,CLOSED)],0.2);s.step([hand(id,at,OPEN)],0.2);s.step([],0.1);return at;
 };
 // rest a fingertip on a part, then take it away
 s.touch=(id,part,seconds=0.3)=>{const a=s.at(part),far=[a[0],a[1]+0.2,a[2]];const n=9;s.step([tipAt(id,far)],0.1);for(let i=1;i<=n;i++)s.step([tipAt(id,lerp(far,a,i/n))]);s.step([tipAt(id,a)],seconds);for(let i=1;i<=n;i++)s.step([tipAt(id,lerp(a,far,i/n))]);s.step([],0.8);};
 s.center=zone=>{const b=task.ZONES[zone];return b.min.map((v,i)=>(v+b.max[i])/2);};
 s.pull=(part,metres)=>{const a=s.at(part);return s.carry('r',part,[[a[0],a[1],a[2]+metres]]);};
 // do the current step the way a learner would
 s.doStep=()=>{
  const st=state,choices=task.choices?.(st,'english')??[];
  if(choices.length){dispatch((choices.find(c=>c.correct)??choices[0]).action);return 'choice';}
  const part=task.rules.targetPart(st);if(!part)throw new Error('no part for '+st.phase);
  if(task.rules.press.includes(part)){s.touch('r',part);return 'press';}
  const zone=task.rules.targetZone(st);
  if(zone){s.carry('r',part,[s.center(zone)]);return 'carry';}
  s.pull(part,UNPLUG_DISTANCE+0.12);return 'pull';
 };
 s.finish=(max=40)=>{for(let i=0;i<max&&!state.complete;i++)s.doStep();return state.complete;};
 return s;
}

test('terminals: pinch the plug, pull it onto the mat, open the hand: the machine is isolated',()=>{
 const s=sim(terminals);
 const plug=s.at('plug'),mat=s.center('mat');
 s.carry('r','plug',[[plug[0],plug[1],plug[2]+0.3],mat]);
 assert.equal(s.state.isolated,true,s.messages.join(' | '));assert.equal(s.state.phase,'inspect');
 assert.equal(s.ix.holding.length,0);assert.equal(s.held.size,0,'the plug is released back to the state place');
});

test('a pull that is too short is rejected with a hint',()=>{
 const s=sim(bag);s.pull('plug',0.05);
 assert.equal(s.state.isolated,false);assert.ok(s.messages.some(m=>/further out/i.test(m)),s.messages.join(' | '));
 const t=sim(terminals);t.pull('plug',0.05);
 assert.equal(t.state.isolated,false);assert.ok(t.messages.some(m=>/inspection mat/i.test(m)),t.messages.join(' | '));
 const u=sim(bag);u.pull('plug',UNPLUG_DISTANCE+0.02);assert.equal(u.state.isolated,true,'a real pull works');
});

test('pinch hysteresis: a gap between the two thresholds neither grabs nor lets go',()=>{
 assert.ok(PINCH_ON<PINCH_OFF);const mid=(PINCH_ON+PINCH_OFF)/2;
 const s=sim(bag),a=s.at('plug');
 s.step([s.hand('r',a,mid)],0.3);assert.equal(s.ix.holding.length,0,'an open-ish hand does not grab');
 s.step([s.hand('r',a,0.01)],0.2);assert.deepEqual(s.ix.holding,['plug']);
 s.step([s.hand('r',a,mid)],0.5);assert.deepEqual(s.ix.holding,['plug'],'no flicker release at 0.03 m');assert.equal(s.report.pinching.r,true);
 s.step([s.hand('r',a,PINCH_OFF+0.005)],0.1);assert.equal(s.ix.holding.length,0,'wide open lets go');assert.equal(s.report.pinching.r,false);
});

test('tracking lost for 0.1 s keeps the hold; for 0.5 s releases it',()=>{
 const s=sim(bag),a=s.at('plug'),b=[a[0],a[1],a[2]+0.1];
 s.step([s.hand('r',a,0.01)],0.2);s.move('r',a,b,0.01,0.3);
 s.step([],0.1);assert.deepEqual(s.ix.holding,['plug'],'a brief dropout keeps the grip');
 s.step([s.hand('r',b,0.01,{tracked:false})],0.1);assert.deepEqual(s.ix.holding,['plug'],'untracked reading counts as lost too');
 s.step([s.hand('r',b,0.01)],DT);assert.deepEqual(s.ix.holding,['plug'],'and it carries on once seen again');
 s.step([],0.5);assert.equal(s.ix.holding.length,0,'a long dropout releases');
 assert.ok(s.messages.some(m=>/further out/i.test(m)),'judged where the hand was last seen');
});

test('touching the inspect markers with a fingertip presses each once and respects the cooldown',()=>{
 const s=sim(terminals);s.dispatch({type:'isolate'});
 const pins=s.at('pins'),up=p=>[p[0],p[1]+0.2,p[2]];
 s.step([s.tipAt('r',up(pins))],0.1);
 s.step([s.tipAt('r',pins)],1.5);                                  // resting on it: one press only
 assert.deepEqual(s.state.checks,['pins']);assert.equal(s.events.filter(e=>e.type==='action').length,1);
 s.step([s.tipAt('r',up(pins))],0.2);
 const again=sim(terminals);again.dispatch({type:'isolate'});
 again.step([again.tipAt('r',again.at('pins'))],0.3);
 // straight on to the next marker: inside the cooldown it waits, then presses once it is over
 const cable=again.at('cable');again.step([again.tipAt('r',cable)],0.3);assert.deepEqual(again.state.checks,['pins'],'cooldown holds the next press back');
 again.step([again.tipAt('r',cable)],0.8);assert.deepEqual(again.state.checks,['pins','cable']);
 s.step([s.tipAt('r',s.at('cable'))],1.0);
 s.touch('r','heat');assert.equal(s.state.phase,'decide');
 const far=sim(terminals);far.dispatch({type:'isolate'});const p=far.at('pins');
 far.step([far.tipAt('r',[p[0]+PRESS_RADIUS_XR+0.02,p[1],p[2]])],1);assert.equal(far.state.checks.length,0,'a fingertip beside the marker presses nothing');
});

test('pinching the wrong part says what is next',()=>{
 const s=sim(bag),head=s.at('head');
 s.step([s.hand('r',head,0.08)],0.1);s.step([s.hand('r',head,0.01)],0.2);
 assert.equal(s.ix.holding.length,0);assert.ok(s.messages.some(m=>/see the checklist: next is the plug/i.test(m)),s.messages.join(' | '));
});

test('a part out of reach is not grabbed',()=>{
 const s=sim(bag),a=s.at('plug');
 s.step([s.hand('r',[a[0],a[1]+GRAB_RADIUS_XR+0.03,a[2]],0.01)],0.3);assert.equal(s.ix.holding.length,0);
});

test('a controller grabs with the trigger and presses with its tip',()=>{
 const s=sim(bag),a=s.at('plug'),pad=(point,extra={})=>({id:'r',kind:'controller',tracked:true,point,tip:point,thumb:null,index:null,squeeze:false,trigger:false,...extra});
 s.step([pad(a)],0.1);s.step([pad(a,{trigger:true})],0.2);assert.deepEqual(s.ix.holding,['plug']);
 const b=[a[0],a[1],a[2]+0.32];for(let i=1;i<=15;i++)s.step([pad([a[0],a[1],a[2]+0.32*i/15],{squeeze:true})]);
 s.step([pad(b)],0.2);assert.equal(s.state.isolated,true,s.messages.join(' | '));
 s.step([],1);const c=s.at('clipLeft');
 s.step([pad([c[0],c[1]+0.2,c[2]])],0.1);s.step([pad(c)],0.4);assert.equal(s.state.clips.left,false,'resting the tip on a clip releases it');
});

test('two hands can hold the head together; one letting go keeps it held',()=>{
 const s=sim(bag);s.dispatch({type:'isolate'});s.touch('r','clipLeft');s.touch('r','clipRight');assert.equal(s.state.phase,'open');
 const h=s.at('head'),L=[h[0]-0.05,h[1],h[2]],R=[h[0]+0.05,h[1],h[2]];
 s.step([s.hand('l',L,0.01),s.hand('r',R,0.01)],0.2);assert.deepEqual(s.ix.holding.sort(),['head','head']);
 assert.deepEqual(s.report.held,[{part:'head',hands:2}]);
 const dest=s.center('rest'),dx=[dest[0]-h[0],dest[1]-h[1],dest[2]-h[2]];
 for(let i=1;i<=30;i++){const u=i/30;s.step([s.hand('l',L.map((v,k)=>v+dx[k]*u),0.01),s.hand('r',R.map((v,k)=>v+dx[k]*u),0.01)]);}
 s.step([s.hand('l',L.map((v,k)=>v+dx[k]),0.08),s.hand('r',R.map((v,k)=>v+dx[k]),0.01)],0.2);
 assert.equal(s.state.headOpen,false);assert.deepEqual(s.ix.holding,['head']);
 s.step([s.hand('r',R.map((v,k)=>v+dx[k]),0.08)],0.2);assert.equal(s.state.headOpen,true,'released by both: parked on the stool');
});

test('cancel releases every hold and nothing is judged',()=>{
 const s=sim(bag),a=s.at('plug');s.step([s.hand('r',a,0.01)],0.3);assert.equal(s.ix.holding.length,1);
 s.ix.cancel();assert.equal(s.ix.holding.length,0);assert.equal(s.held.size,0);assert.equal(s.state.isolated,false);
});

test('hover names the part under the hand',()=>{
 const s=sim(bag),a=s.at('plug');s.step([s.hand('r',a,0.08)],0.1);assert.equal(s.report.hover.r,'plug');
 s.step([s.hand('r',[a[0],a[1]+0.5,a[2]],0.08)],0.1);assert.equal(s.report.hover.r,null);
});

for(const kind of ['filter','wet-filter','bag','terminals'])test(`${kind}: completes end to end with fake hands`,()=>{
 const s=sim(TASKS[kind]);assert.equal(s.finish(),true,`stuck in ${s.state.phase}: ${s.messages.slice(-3).join(' | ')}`);
});

test('a fingertip sweeping past a latch presses nothing; resting on it presses once',()=>{
 const s=sim(bag);s.dispatch({type:'isolate'});const c=s.at('clipLeft');
 // fast pass through the 3 cm radius: three frames at about 1 m/s
 for(let i=-4;i<=4;i++)s.step([s.tipAt('r',[c[0]+i*0.01,c[1],c[2]])]);
 s.step([s.tipAt('r',[c[0],c[1]+0.3,c[2]])],0.3);
 assert.equal(s.state.clips.left,true,'a quick pass does not unclip');
 s.step([s.tipAt('r',c)],0.15);assert.equal(s.state.clips.left,true,'0.15 s is too short');
 s.step([s.tipAt('r',c)],0.2);assert.equal(s.state.clips.left,false,'resting for a quarter of a second does');
});

test('cancel while the hand is still pinched does not grab again; open the hand and pinch to grab',()=>{
 const s=sim(bag),a=s.at('plug');
 s.step([s.hand('r',a,0.01)],0.3);assert.deepEqual(s.ix.holding,['plug']);
 s.ix.cancel();s.step([s.hand('r',a,0.01)],0.5);assert.equal(s.ix.holding.length,0,'still closed: nothing is picked up');
 s.step([s.hand('r',a,0.08)],0.2);s.step([s.hand('r',a,0.01)],0.2);assert.deepEqual(s.ix.holding,['plug'],'a new pinch grabs');
});

test('the lid can be pinched anywhere on it, not only at its anchor',()=>{
 const s=sim(bag);s.dispatch({type:'isolate'});s.touch('r','clipLeft');s.touch('r','clipRight');assert.equal(s.state.phase,'open');
 const h=s.at('head'),off=[h[0]+0.15,h[1],h[2]];
 s.step([s.hand('r',off,0.08)],0.1);s.step([s.hand('r',off,0.01)],0.2);assert.deepEqual(s.ix.holding,['head']);
});
