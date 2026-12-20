// One shared colour palette for every machine. Plain data, no three import.
export const PALETTE={
 body:'#3b3f4a',bodyLight:'#c9c5bd',bodyEdge:'#555a68',
 trim:'#6f7686',steel:'#8e95a3',rubber:'#1b1d22',
 wearPart:'#e2531a',cleanWater:'#0f7f86',dirtyWater:'#80602f',
 electrical:'#b87d00',danger:'#c8283a',
 selected:'#ff6a2b',selectedGlow:'#ff8a3d',
 background:'#ebe8e3',backgroundStops:['#f5f3ef','#ebe8e3','#dcd8d2'],fog:'#ebe8e3',
 floor:'#d8d4cc',floorLine:'#c3beb4',glass:'#16222a',accent:'#0a8f9c'
};
export const ROLES=['body','bodyLight','bodyEdge','trim','steel','rubber','wearPart','cleanWater','dirtyWater','electrical','danger','selected','selectedGlow','background','floor','floorLine','glass'];
export const MACHINE_TINT={
 'dry-vacuum':{shell:'#3b3f4a',edge:'#555a68',panel:'#c9c5bd',accent:'#e2531a'},
 'wet-vacuum':{shell:'#3b3f4a',edge:'#555a68',panel:'#c9c5bd',accent:'#0f7f86'},
 scrubber:{shell:'#3b3f4a',edge:'#555a68',panel:'#c9c5bd',accent:'#0f7f86'},
 hard:{shell:'#3b3f4a',edge:'#555a68',panel:'#c9c5bd',accent:'#e2531a'}
};
export const partColour=role=>PALETTE[role];
const lin=c=>{c/=255;return c<=.03928?c/12.92:((c+.055)/1.055)**2.4};
const lum=h=>{const n=parseInt(h.slice(1),16);return .2126*lin(n>>16&255)+.7152*lin(n>>8&255)+.0722*lin(n&255)};
export const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
