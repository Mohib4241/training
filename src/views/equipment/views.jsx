// Shared viewing presets for the machine pages. Plain data and pure helpers: no three import, so every page and test can use it.
// dir is the direction from the machine towards the camera (y up); the camera keeps its target and distance.
export const VIEWS=[
 {id:'three-quarter',label:'Three-quarter',dir:[.55,.4,.73]},
 {id:'front',label:'Front',dir:[0,.18,1]},
 {id:'side',label:'Side',dir:[1,.18,0]},
 {id:'top',label:'Top',dir:[0,1,.0001]},
 {id:'inside',label:'Inside',cutaway:true}   // not a camera: it opens the machine out, and a page that has no cutaway leaves it out
];
// Opacity of the parts that are not the selected one while "Focus part" is on.
export const FOCUS_DIM=.14;
export const CAMERA_PREFIX='view:';
export const viewDirection=id=>{
 const view=VIEWS.find(v=>v.id===id);if(!view?.dir)return null;
 const [x,y,z]=view.dir,length=Math.hypot(x,y,z);return [x/length,y/length,z/length];
};
// "view:front" -> "front" (null when the action is not a view preset)
export const viewOf=action=>typeof action==='string'&&action.startsWith(CAMERA_PREFIX)?action.slice(CAMERA_PREFIX.length):null;
