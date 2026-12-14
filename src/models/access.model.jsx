// Model: who sees what. Pure (no browser, no React). A role opens one section or both; a hidden section hides its machines too.
// soft = Soft Services, hard = Hard Services, admin = both. An unknown role sees nothing.
import {hardList} from './hard-content.jsx';

export const ROLES=['soft','hard','admin'];
export const ROLE_LABELS={soft:'Soft Services',hard:'Hard Services',admin:'Soft and Hard Services'};
export const SECTIONS=[{id:'soft',label:'Soft Services'},{id:'hard',label:'Hard Services'}];
export const MACHINES=[
 {id:'dry-vacuum',name:'Dry vacuum cleaner',section:'soft'},{id:'wet-vacuum',name:'Wet vacuum cleaner',section:'soft'},{id:'scrubber',name:'Scrubber',section:'soft'},
 ...hardList.map(m=>({id:m.id,name:m.name,section:'hard'}))
];
const SECTIONS_OF={soft:['soft'],hard:['hard'],admin:['soft','hard']};

/** What one role may open: {role, can(item)}. `item` is a section id or a machine id. */
export function makeAccess(role){
 const known=Object.hasOwn(SECTIONS_OF,role),allowed=known?SECTIONS_OF[role]:[];
 const can=item=>{
  if(SECTIONS.some(s=>s.id===item))return allowed.includes(item);
  const machine=MACHINES.find(m=>m.id===item);
  return Boolean(machine)&&allowed.includes(machine.section);
 };
 return {role:known?role:null,can};
}

/** The section, and the machine if there is one, that a route belongs to. The home page belongs to none. */
export function routeItems(route){
 switch(route?.page){
  case 'module':case 'soft-checklist':return ['soft',route.machine||'dry-vacuum'];
  case 'scrubber':return ['soft','scrubber'];
  case 'hardlab':return ['hard',route.machine];
  case 'catalogue':case 'hard-checklist':return ['hard'];
  default:return [];
 }
}
/** Every page follows its section and machine; the home page is open to any signed-in role. */
export const canOpen=(access,route)=>routeItems(route).every(item=>access.can(item));

/** A menu tree without the leaves the role may not open, and without the groups that leaves empty. */
export function visibleTree(nodes,access){
 return nodes.flatMap(node=>{
  if(node.children){const children=visibleTree(node.children,access);return children.length?[{...node,children}]:[];}
  return node.to&&canOpen(access,node.to)?[node]:[];
 });
}
/** The home page tracks the role may open, each with only the items it may open. */
export const visibleTracks=(tracks,access)=>tracks.filter(track=>access.can(track.id)).map(track=>({...track,items:track.items.filter(item=>canOpen(access,item.to))})).filter(track=>track.items.length);
