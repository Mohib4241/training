import test from 'node:test';
import assert from 'node:assert/strict';
import {LESSONS,initialLesson,advanceLesson,stepLesson,lessonPosition} from '../src/models/maintenance-lessons.jsx';
import {initialPractice} from '../src/models/maintenance-state.jsx';
test('all four authored lessons reach their correct demonstrated outcomes',()=>{
 assert.deepEqual(Object.keys(LESSONS),['bag','terminals','filter','wet-filter']);
 for(const frames of Object.values(LESSONS)){assert.ok(frames.length>=5);assert.equal(frames[0].start,0);assert.equal(frames.at(-1).to.complete,true);for(const frame of frames){assert.ok(frame.title&&frame.caption);assert.ok(frame.duration>0);}}
 assert.equal(LESSONS.bag.at(-1).to.clips.left,true);assert.equal(LESSONS.bag.at(-1).to.clips.right,true);
});
test('paused playback does not advance or unlock practice',()=>{
 const lesson=initialLesson();assert.equal(advanceLesson('bag',lesson,100_000),lesson);
 const playing={...lesson,started:true,playing:true};const partial=advanceLesson('bag',playing,1000);assert.equal(partial.complete,false);assert.equal(lessonPosition('bag',partial).step,0);
 const complete=advanceLesson('bag',partial,100_000);assert.equal(complete.complete,true);assert.equal(complete.playing,false);
 assert.deepEqual(initialPractice('bag').usedBag,'fitted');assert.equal(initialPractice('bag').complete,false);
});
test('manual lesson steps provide a reduced-motion path without jumping to practice completion',()=>{
 let lesson=initialLesson();lesson=stepLesson('bag',lesson,1);assert.equal(lessonPosition('bag',lesson).step,1);assert.equal(lesson.complete,false);
 for(let i=1;i<LESSONS.bag.length;i++)lesson=stepLesson('bag',lesson,1);assert.equal(lesson.complete,true);
 lesson=stepLesson('bag',lesson,-1);assert.equal(lesson.complete,false);assert.equal(lesson.playing,false);
 assert.throws(()=>advanceLesson('bag',lesson,NaN),RangeError);assert.throws(()=>stepLesson('bag',lesson,3),RangeError);
});

test('every vacuum maintenance task is fully available in English, with no second-language fields',async()=>{
 const {TASKS,tasksFor}=await import('../src/views/sim3d/tasks/index.jsx');
 const {LESSONS}=await import('../src/models/maintenance-lessons.jsx');
 const {initialPractice}=await import('../src/models/maintenance-state.jsx');
 for(const machine of ['dry-vacuum','wet-vacuum']){
  const list=tasksFor(machine);
  assert.equal(list.length,3);
  for(const {kind,title} of list){
   assert.ok(title,`${machine} ${kind}: the tab has a title`);
   for(const frame of LESSONS[kind]){assert.ok(frame.title&&frame.caption,`${kind}: a lesson frame has English text`);assert.deepEqual(Object.keys(frame).filter(k=>/Hi$/.test(k)),[],`${kind}: no second-language fields`);}
   const task=TASKS[kind],steps=task.steps();
   assert.ok(steps.length>0&&steps.every(([id,label])=>id&&label));
   const [heading,body]=task.instructions(initialPractice(kind));assert.ok(heading&&body,`${kind}: the first instruction reads in English`);
  }
 }
 // every instruction of the two newer tasks, including the finished one, is written
 for(const kind of ['bag','terminals']){
  const task=TASKS[kind];
  for(const phase of task.steps().map(([id])=>id).concat('done')){
   const state={...initialPractice(kind),phase,complete:phase==='done'};
   const [heading,body]=task.instructions(state);assert.ok(heading&&body,`${kind} ${phase}`);
  }
 }
});
