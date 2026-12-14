import {guideFrames} from '../models/guide-content.jsx';
// Recorded voice for the Guide. Each guide card has one English recording. A recording is found by a short hash of the
// exact words it says, so a card whose wording changes simply has no recording (the browser voice reads it instead) until
// scripts/make-guide-audio.py records the new words.
export function hashText(text){
 let a=0x811c9dc5,b=0x9e3779b1;
 for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a^=c;a=Math.imul(a,16777619);b=Math.imul(b^c,0x85ebca6b);b^=b>>>13;}
 return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')+text.length.toString(16);
}
// The words recorded for one guide card: its title and caption.
export const clipText=frame=>`${frame.title}. ${frame.caption}`;
export const clipKey=text=>`en-${hashText(text)}`;
export function findClip(manifest,frame){const text=clipText(frame);return text&&manifest?manifest[clipKey(text)]||null:null;}
// Every line that needs a recording: all guide cards, for each kind of machine and for the checklist guide.
const MACHINES=[{id:'dry-vacuum',kind:'vacuum'},{id:'scrubber',kind:'scrubber'},{id:'insulation-tester',kind:'insulation-tester'},{id:'multimeter',kind:'multimeter'},{id:'motor-1ph',kind:'single'}];
export function clipSources(){
 const found=new Map();
 for(const machine of MACHINES)for(const maintenance of [false,true])for(const frame of guideFrames('guide',machine,maintenance)){
  const text=clipText(frame),key=clipKey(text);if(!found.has(key))found.set(key,{key,text});
 }
 return [...found.values()];
}
