import {LESSONS} from '../../models/maintenance-lessons.jsx';

// Written steps for browsers that cannot show 3D (no WebGL2): the same lessons the 3D practice demonstrates, as a list.
// Nothing is simulated here; it keeps the procedure readable for every learner.
const escape=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function tasks(machine){
 const wet=machine==='wet-vacuum';
 return [[wet?'wet-filter':'filter',wet?'Weekly caged filter wash':'Weekly textile filter wash'],['bag',wet?'Change dry dust bag':'Change the dust bag'],['terminals','Inspect the connector']];
}
export function mountMaintenanceText(container,{machine='dry-vacuum'}={}){
 const render=()=>{
  container.innerHTML=`<div class="maintenance-steps-text">${tasks(machine).map(([kind,title])=>`<section><h2>${escape(title)}</h2><ol>${LESSONS[kind].map(frame=>`<li><strong>${escape(frame.title)}.</strong> ${escape(frame.caption)}</li>`).join('')}</ol></section>`).join('')}<p class="mt-note">These written steps describe the same sequence as the 3D practice. They are a learning aid, not a maintenance certificate.</p></div>`;
 };
 render();
 return {setMachine(id){machine=id;render();},pause(){},destroy(){container.replaceChildren();}};
}
