// One guide now; 'page' and 'machine' are older names for it.
export const GUIDE_KINDS=['guide','page','machine'];
const frame=(id,target,gesture,en)=>({id,target,gesture,en});
// One guide for every equipment page. It follows the numbered steps on the right, in order, and each card describes what
// the screen is showing at that moment: step 1 View inside, step 2 Start the machine, then the page's own steps.
const guideSteps=[
 frame('inside','inside','tap',['Step 1 · View inside', 'Tap View inside. The machine opens out so every part can be seen, and it keeps turning.']),
 frame('point','canvas','point',['Point to a part','Move the cursor onto any part. Its name is read out, and what it does is shown beside the cursor.']),
 frame('outside','inside','tap',['View outside', 'The same button now says View outside. Tap it to put the machine back together.']),
 frame('connect','startup','tap',['Step 2 · Start the machine', 'Open Start the machine and tap button 1: {connect}. The badge then shows connected, still off.']),
 frame('run','startup','tap',['Then switch it on', 'Tap button 2 to start it. The shell turns see-through so the working parts can be seen.']),
 frame('see','inside','tap',['See outside, see inside', 'While it runs, step 1 says See outside. Tap it to close the shell; the machine keeps running.']),
 frame('isolate','startup','tap',['Switch off, then disconnect', 'Tap button 2 to stop it first, then button 1 to disconnect.']),
 frame('next','maintenance','point',['Step 3 · Maintenance checklist','Open it to watch each maintenance step, then do it yourself. Machine view brings you back here.'])
];
// what button 1 does on this machine
function connectWords(machine){
 const id=machine?.id||'',kind=machine?.kind||'';
 if(id.endsWith('-vacuum'))return ['Connect plug','Connect plug'];
 if(kind==='scrubber'||id==='scrubber')return ['Enable virtual battery','Enable virtual battery'];
 if(['insulation-tester','multimeter'].includes(kind))return ['Connect virtual leads','Connect virtual leads'];
 return ['Connect virtual supply','Connect virtual supply'];
}
const maintenanceFrames=[
 frame('choose-task','tasks','point',['Choose your task','Choose a task. Filter washing is separate from changing the dust bag.']),
 frame('watch','lesson','tap',['Watch the demonstration','Play the animation, or review each action with the arrows.']),
 frame('practise','practice','drag',['Practise in 3D','After the demonstration, do each step yourself: click a part to pick it up, and put it on the highlighted target. The voice tells you the step.'])
];
export function guideFrames(kind,machine,maintenance=false){
 if(!GUIDE_KINDS.includes(kind))throw new RangeError('Unknown guide');
 const frames=maintenance?maintenanceFrames:guideSteps;
 return frames.map(source=>{
  let f={...source};
  if(maintenance&&!machine.id?.endsWith('-vacuum')){
   if(f.id==='choose-task')f={...f,en:['Choose the equipment lesson','Review the observation lesson before starting its inspection practice.']};
   if(f.id==='practise')f={...f,gesture:'point',en:['Identify, then explain','After the lesson, isolate the virtual equipment and identify the inspection areas in order.']};
  }
  if(!maintenance){
   const [connect]=connectWords(machine),hard=!(machine.id||'').endsWith('-vacuum')&&machine.kind!=='scrubber'&&machine.id!=='scrubber';
   if(f.id==='connect')f={...f,en:f.en.map(t=>t.replace('{connect}',connect))};
   if(f.id==='next'&&hard)f={...f,en:['Steps 3 and 4 · Experiment, Maintenance','Experiment changes one input to show the result. Maintenance teaches the checks. Machine view brings you back.']};
  }
  const [title,caption]=f.en;
  return {...f,title,caption,duration:Math.max(5200,caption.split(/\s+/).length*360)};
 });
}
export function moveGuide(index,direction,total){
 if(!Number.isInteger(index)||index<0||index>=total||![-1,1].includes(direction)||!Number.isInteger(total)||total<1)throw new RangeError('Invalid guide position');
 const next=index+direction;return {index:Math.max(0,Math.min(total-1,next)),complete:next>=total};
}
// What the voice says when the cursor rests on a part: only its English name, in an English voice. What it does is shown beside the cursor, not read out.
export function partNameSpeech(part){
 return {text:part.name};
}
// The first sentence of a part's description: shown beside the cursor and read out.
export function partAbout(part){
 const text=String(part?.body??'').replace(/\s+/g,' ').trim(),first=text.match(/^[^.!?]+[.!?]/)?.[0]??text;
 return first.length>140?first.slice(0,139).replace(/[\s,;:]+\S*$/,'')+'…':first;
}
