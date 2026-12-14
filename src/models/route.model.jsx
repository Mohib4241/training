// Model: the app's addresses. Pure (no browser, no React). Every page has its own hash, so links, back and reload all work.
import {vacuumModules} from './soft-content.jsx';
import {hardModules,hardList} from './hard-content.jsx';

const PAGE_HASHES={home:'home','soft-checklist':'maintenance',catalogue:'hard-services','hard-checklist':'hard-maintenance'};
const HARD_VIEWS=['explore','experiment','maintenance'];
const route=(page,params={})=>({page,...params});

export function parseRoute(hash){
 const [prefix,id,view,list]=String(hash??'').replace(/^#/,'').split('/');
 if(Object.hasOwn(vacuumModules,prefix))return route(id==='maintenance'?'soft-checklist':'module',{machine:prefix});
 if((prefix==='maintenance'&&id==='scrubber'))return route('scrubber',{view:'maintenance'});
 if(prefix==='scrubber')return route('scrubber',{view:id==='maintenance'?'maintenance':'explore'});
 if(prefix==='equipment'&&Object.hasOwn(hardModules,id)){
  const mode=HARD_VIEWS.includes(view)?view:'explore',n=Number(list)-1;
  return route('hardlab',{machine:id,view:mode,...(mode==='maintenance'&&Number.isInteger(n)&&n>=0?{checklist:n}:{})});
 }
 const page=Object.keys(PAGE_HASHES).find(key=>PAGE_HASHES[key]===prefix)||'home';
 return route(page,page==='soft-checklist'?{machine:'dry-vacuum'}:{});
}

export function formatRoute({page,machine,view,checklist}){
 if(page==='module')return `#${machine||'dry-vacuum'}`;
 if(page==='soft-checklist')return `#${machine||'dry-vacuum'}/maintenance`;
 if(page==='scrubber')return `#scrubber${view==='maintenance'?'/maintenance':''}`;
 if(page==='hardlab'){
  const id=Object.hasOwn(hardModules,machine)?machine:hardList[0].id;
  return `#equipment/${id}${!view||view==='explore'?'':`/${view}`}${checklist===undefined?'':`/${checklist+1}`}`;
 }
 return `#${PAGE_HASHES[page]||'home'}`;
}

// What the header and the browser tab say for a route.
export function describeRoute(current){
 const {page,machine,view}=current;
 if(page==='module'||page==='soft-checklist'){
  const m=vacuumModules[machine]||vacuumModules['dry-vacuum'],checklist=page==='soft-checklist';
  return {title:checklist?`${m.name} maintenance`:m.name,breadcrumb:['Soft Services','Equipment','Vacuum Cleaner',m.name,...(checklist?['Maintenance checklist']:[])]};
 }
 if(page==='hardlab'){const m=hardModules[machine];return {title:m.name,breadcrumb:['Hard Services','Equipment',...m.path]};}
 if(page==='scrubber')return {title:'Scrubber',breadcrumb:['Soft Services','Equipment','Scrubber'],view};
 if(page==='catalogue'||page==='hard-checklist')return {title:'Hard Services',breadcrumb:['Hard Services',page==='catalogue'?'Equipment':'Maintenance Checklist']};
 return {title:'',breadcrumb:['Welcome to Training Academy']};
}
