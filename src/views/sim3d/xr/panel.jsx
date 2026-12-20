import * as THREE from 'three';
import {PALETTE as P} from '../../equipment/palette.jsx';
// The in-headset card: a flat quad drawn with the 2D canvas API (no images, no fonts to fetch, no HTML), plus fingertip hit testing.
// Lazy with the rest of src/views/sim3d/xr/.
export const PANEL_W=0.5,TOUCH_DEPTH=0.03,HOVER_DEPTH=0.08,DEBOUNCE_MS=600;
const CW=1024,CH=720,K=PANEL_W/CW,PANEL_H=CH*K;       // canvas px -> metres
const INK='#e9f6f6',GLASS='#0d2a30',LINE='#78e0de',MUTED='#9bc3c4',FONT='"Segoe UI",system-ui,sans-serif';

// Canvas rect -> panel-local metres (origin at the centre, +y up) so the 3D test needs no texture lookups.
const toLocal=r=>({x0:(r.x-CW/2)*K,x1:(r.x+r.w-CW/2)*K,y0:(CH/2-r.y-r.h)*K,y1:(CH/2-r.y)*K});
// The layout is pure so the draw and the hit test can never disagree. Choices stack large; buttons sit in one row at the bottom.
export function layoutPanel(model){
 const items=[],choices=model.choices||[],buttons=model.buttons||[];
 const bottom=buttons.length?CH-40-86:CH-40;           // top of the button row
 const choiceH=choices.length?Math.min(130,Math.floor((CH*0.42)/choices.length)):0;
 let y=bottom-(choices.length?choices.length*(choiceH+14):0);
 for(const c of choices){items.push({id:c.id,kind:'choice',label:c.label,hint:c.hint||'',enabled:c.enabled!==false,active:false,rect:{x:48,y,w:CW-96,h:choiceH}});y+=choiceH+14;}
 if(buttons.length){
  // widths follow the label length (plus padding), so a long label like "Do this step for me" is not squeezed into the same box as "Reset"
  const gap=18,units=buttons.map(b=>String(b.label).length+4),room=CW-96-gap*(buttons.length-1),unit=Math.min(room/units.reduce((a,b)=>a+b,0),300/Math.max(...units));
  const total=units.reduce((a,u)=>a+Math.floor(u*unit),0)+gap*(buttons.length-1);let x=(CW-total)/2;
  buttons.forEach((b,i)=>{const w=Math.floor(units[i]*unit);items.push({id:b.id,kind:'button',label:b.label,hint:'',enabled:b.enabled!==false,active:Boolean(b.active),rect:{x,y:bottom,w,h:86}});x+=w+gap;});}
 for(const it of items)it.local=toLocal(it.rect);
 return {items,textBottom:(choices.length?bottom-choices.length*(choiceH+14):bottom)-10};
}

// options: createCanvas (default: document canvas), now (ms clock), Texture (tests).
export function createVRPanel({life,createCanvas=()=>document.createElement('canvas'),now=()=>performance.now()}={}){
 const canvas=createCanvas();canvas.width=CW;canvas.height=CH;const ctx=canvas.getContext('2d');
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
 const geometry=new THREE.PlaneGeometry(PANEL_W,PANEL_H),material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false});
 const mesh=new THREE.Mesh(geometry,material);mesh.renderOrder=10;
 const object=new THREE.Group();object.name='vr-panel';object.add(mesh);
 for(const r of [texture,geometry,material])life?life.own(r):0;
 let model={},layout=layoutPanel(model),key='',draws=0,hover=new Set();
 const latched=new Set();let lastFire=-1e9;

 function rounded(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
 function wrap(text,width,font){ctx.font=font;const lines=[];let line='';for(const word of String(text).split(/\s+/)){const t=line?line+' '+word:word;if(line&&ctx.measureText(t).width>width){lines.push(line);line=word;}else line=t;}if(line)lines.push(line);return lines;}
 function draw(){
  draws++;ctx.clearRect(0,0,CW,CH);
  rounded(0,0,CW,CH,44);ctx.fillStyle=GLASS;ctx.fill();ctx.lineWidth=4;ctx.strokeStyle=LINE;ctx.globalAlpha=0.6;ctx.stroke();ctx.globalAlpha=1;
  ctx.textBaseline='top';ctx.textAlign='left';let y=40;
  if(model.eyebrow){ctx.font=`700 26px ${FONT}`;ctx.fillStyle=P.selectedGlow;ctx.fillText(String(model.eyebrow).toUpperCase(),48,y);y+=40;}
  if(model.title){ctx.font=`700 44px ${FONT}`;ctx.fillStyle=INK;for(const l of wrap(model.title,CW-96,ctx.font).slice(0,2)){ctx.fillText(l,48,y);y+=54;}y+=6;}
  if(model.body){ctx.font=`400 30px ${FONT}`;ctx.fillStyle=INK;for(const l of wrap(model.body,CW-96,ctx.font)){if(y+38>layout.textBottom-40)break;ctx.fillText(l,48,y);y+=38;}}
  if(model.progress){ctx.font=`600 26px ${FONT}`;ctx.fillStyle=MUTED;ctx.fillText(model.progress,48,layout.textBottom-34);}
  for(const it of layout.items){
   const {x,y:by,w,h}=it.rect,hot=hover.has(it.id)&&it.enabled;
   rounded(x,by,w,h,it.kind==='choice'?28:24);
   ctx.fillStyle=!it.enabled?'#16363c':hot?P.accent:it.active?P.selected:'#12444b';ctx.fill();
   ctx.lineWidth=hot?6:3;ctx.strokeStyle=hot?INK:LINE;ctx.globalAlpha=it.enabled?1:0.4;ctx.stroke();
   ctx.fillStyle=it.enabled?INK:MUTED;ctx.textAlign='center';ctx.textBaseline='middle';
   if(it.kind==='choice'&&it.hint){ctx.font=`700 36px ${FONT}`;ctx.fillText(it.label,x+w/2,by+h*0.35);ctx.font=`400 26px ${FONT}`;ctx.fillStyle=it.enabled?MUTED:'#6e8f90';ctx.fillText(it.hint,x+w/2,by+h*0.7);}
   else{let size=it.kind==='choice'?40:32;ctx.font=`700 ${size}px ${FONT}`;while(size>18&&ctx.measureText(it.label).width>w-20){size-=2;ctx.font=`700 ${size}px ${FONT}`;}ctx.fillText(it.label,x+w/2,by+h/2);}   // shrink a label that would overflow its box
   ctx.globalAlpha=1;ctx.textAlign='left';ctx.textBaseline='top';
  }
  texture.needsUpdate=true;
 }
 const redraw=()=>{key=JSON.stringify([model,[...hover]]);draw();};
 const touched=(tip,depth)=>{
  object.updateMatrixWorld(true);local.set(tip[0],tip[1],tip[2]);object.worldToLocal(local);
  if(Math.abs(local.z)>depth)return null;
  for(const it of layout.items)if(local.x>=it.local.x0&&local.x<=it.local.x1&&local.y>=it.local.y0&&local.y<=it.local.y1)return it;
  return null;
 };
 const local=new THREE.Vector3();
 const api={
  object,
  get draws(){return draws;},
  get size(){return [PANEL_W,PANEL_H];},
  update(next){
   const k=JSON.stringify([next,[...hover]]);if(k===key)return;
   model=next||{};layout=layoutPanel(model);
   // buttons that vanished or got disabled must not stay latched, or a later one with the same id would never fire
   for(const id of [...latched])if(!layout.items.some(i=>i.id===id&&i.enabled))latched.delete(id);
   redraw();
  },
  // eyePosition: the panel's front (+z) is turned toward it, so the card tilts to face the learner.
  setPose(position,lookAt){object.position.set(position[0],position[1],position[2]);object.lookAt(lookAt[0],lookAt[1],lookAt[2]);object.updateMatrixWorld(true);},
  hit(inputs){
   const t=now(),near=new Set(),touching=new Set();let found=null;
   for(const input of inputs||[]){
    if(!input?.tracked||!input.tip)continue;
    const close=touched(input.tip,HOVER_DEPTH);if(close?.enabled)near.add(close.id);
    const on=touched(input.tip,TOUCH_DEPTH);if(on){touching.add(on.id);if(on.enabled&&!latched.has(on.id)&&!found)found=on;}
   }
   for(const id of [...latched])if(!touching.has(id))latched.delete(id);       // the tip left: the same button can fire again
   const changed=near.size!==hover.size||[...near].some(id=>!hover.has(id));
   if(changed){hover=near;redraw();}
   if(found&&t-lastFire>=DEBOUNCE_MS){lastFire=t;latched.add(found.id);return found.id;}
   return null;
  }
 };
 api.update({});
 return api;
}
