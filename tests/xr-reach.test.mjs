import test from 'node:test';
import assert from 'node:assert/strict';
import {TASKS} from '../src/views/sim3d/tasks/index.jsx';
import {LESSONS} from '../src/models/maintenance-lessons.jsx';
import {standAtFor,targetsFor,zoneCentre,walkNeeded,cardPoseFor,cardBlocks,eyeOf,REACH,CARD_CLEAR,CARD_MIN_EYE} from '../src/views/sim3d/xr/stand.jsx';

// Every state a lesson passes through (one per distinct phase/part combination), for every task.
const states=function*(){for(const [kind,task] of Object.entries(TASKS)){const seen=new Set();for(const f of LESSONS[kind]){const k=JSON.stringify(f.from);if(seen.has(k))continue;seen.add(k);yield [kind,task,f.from];}}};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

test('for every step of every task, what must be picked up or pressed is within arm\'s reach; a far destination is flagged for a walk',()=>{
 let n=0,walks=0;
 for(const [kind,task,state] of states()){
  const at=standAtFor(task,state),eye=eyeOf(at);
  for(const t of targetsFor(task,state,false)){n++;assert.ok(dist(eye,t)<=REACH,`${kind}/${state.phase}: target ${t.map(v=>v.toFixed(2))} is ${dist(eye,t).toFixed(2)} m from the eyes (limit ${REACH})`);}
  const zone=zoneCentre(task,state);
  if(zone){const far=dist(eye,zone)>REACH;assert.equal(walkNeeded(task,state,at),far);if(far)walks++;}
 }
 assert.ok(n>30,'targets were actually checked: '+n);assert.ok(walks>=1,'at least the bag bin needs a walk');
 assert.ok(walks<=4,'walks are the exception: '+walks);
});

test('the wall plug used to be out of reach from the fixed spot: now the learner is stood by it',()=>{
 const fixed=standAtFor(TASKS.filter),first=TASKS.filter.rules.targetPart({phase:'isolate'});
 const plug=TASKS.filter.anchorAt('plug',TASKS.filter.places(LESSONS.filter[0].from).plug);
 assert.ok(dist(eyeOf(fixed),plug)>REACH,'from the middle of the framed places it is too far: '+dist(eyeOf(fixed),plug).toFixed(2));
 assert.equal(first,'plug');
 assert.ok(dist(eyeOf(standAtFor(TASKS.filter,LESSONS.filter[0].from)),plug)<=REACH);
});

test('the card never sits in front of a target, near one, or close to the eyes, for every step of every task',()=>{
 for(const [kind,task,state] of states()){
  const at=standAtFor(task,state),targets=targetsFor(task,state),pose=cardPoseFor(at,targets),eye=eyeOf(at);
  assert.equal(pose.clean,true,`${kind}/${state.phase}: no clean card spot`);
  assert.ok(dist(pose.position,eye)>=CARD_MIN_EYE,`${kind}/${state.phase}: card ${dist(pose.position,eye).toFixed(2)} m from the eyes`);
  for(const t of targets){
   assert.ok(dist(pose.position,t)>=CARD_CLEAR,`${kind}/${state.phase}: card ${dist(pose.position,t).toFixed(2)} m from a target`);
   assert.equal(cardBlocks(eye,pose.position,t),false,`${kind}/${state.phase}: card hides the target at ${t.map(v=>v.toFixed(2))}`);
  }
 }
});

test('cardBlocks sees a card in the line of sight and not one beside it',()=>{
 const eye=[0,1,0.5],target=[0,1,-0.5];
 assert.equal(cardBlocks(eye,[0,1,0],target),true);
 assert.equal(cardBlocks(eye,[0.6,1,0],target),false);
 assert.equal(cardBlocks(eye,[0,1,0.9],target),false,'a card behind the eyes hides nothing');
});

test('the old hard-coded card pose did hide the tray (the reason for the placement search)',()=>{
 const task=TASKS.filter,state=LESSONS.filter.find(f=>f.from.phase==='remove').from;
 const at=standAtFor(task),eye=eyeOf(at),old=[at[0]-0.3,at[1]+0.12,at[2]+0.38];
 assert.ok(targetsFor(task,state).some(t=>cardBlocks(eye,old,t)||dist(old,t)<CARD_CLEAR));
});
