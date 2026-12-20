// Model: what the app teaches, shaped for navigation, the home page and the catalogue. The equipment facts
// themselves stay in the shared content files.
import {hardServices} from './content.jsx';
import {hardList,groupPath} from './hard-content.jsx';

export const SOFT_TREE=[{name:'Vacuum Cleaner',children:[
 {name:'Dry',children:[{name:'Dry vacuum cleaner',live:true,to:{page:'module',machine:'dry-vacuum'}}]},
 {name:'Wet',children:[{name:'Wet vacuum cleaner',note:'Wet & dry',to:{page:'module',machine:'wet-vacuum'}}]}
]},{name:'Scrubber Dryers',children:[{name:'Scrubber',to:{page:'scrubber'}}]}];

const hardNode=(item,path)=>{
 const here=[...path,item.name];
 if(item.children)return {name:item.name,children:item.children.map(child=>hardNode(child,here))};
 const module=hardList.find(m=>m.path.join('/')===here.join('/'));
 return module?{name:item.name,to:{page:'hardlab',machine:module.id}}:{name:item.name};
};
export const HARD_TREE=hardServices.map(item=>hardNode(item,[]));

// tasks = the practice tasks or checklists a machine offers (counted on the home page)
// shorter titles used on the home page
const HOME_NAMES={alternator:'Brushless alternator'};
export const TRACKS=[
 {id:'soft',icon:'soft',eyebrow:'SOFT SERVICES',title:'Cleaning equipment',items:[
  {name:'Dry vacuum cleaner',detail:'Operate · Filter wash · Dust bag · Connector check',label:'Start Dry vacuum cleaner',tasks:3,to:{page:'module',machine:'dry-vacuum'}},
  {name:'Wet vacuum cleaner',detail:'Wet and dry pickup · Caged filter · Dust bag · Connector check',label:'Start Wet vacuum cleaner',tasks:3,to:{page:'module',machine:'wet-vacuum'}},
  {name:'Scrubber',detail:'Floor-cleaning run · Ordered inspection lesson',label:'Start Scrubber',tasks:1,to:{page:'scrubber'}}
 ]},
 {id:'hard',icon:'hard',eyebrow:'HARD SERVICES',title:'Electrical & MEP',all:{label:'See all Hard Services →',to:{page:'catalogue'}},items:hardList.map(m=>(
  {name:HOME_NAMES[m.id]||m.name,detail:`Explore · Experiment · ${m.checklists.length} maintenance checklists`,label:`Start ${HOME_NAMES[m.id]||m.name}`,tasks:m.checklists.length,to:{page:'hardlab',machine:m.id}}
 ))}
];
// every machine on the tracks
export const MACHINE_COUNT=TRACKS.flatMap(track=>track.items).length;

export function catalogueCards(inspection){
 return hardList.map(m=>({
  id:m.id,symbol:m.symbol,name:m.name,group:groupPath(m).join(' · '),
  body:inspection?'Three checklists. Watch each guided observation lesson, then identify the areas in order with the supply isolated and respond to the visible concern.':m.intro,
  count:inspection?`${m.checklists.length} maintenance checklists · ${m.parts.length} major assemblies`:`${m.parts.length} major assemblies · ${m.checklists.length} maintenance checklists`,
  links:inspection?m.checklists.map((c,n)=>({label:`${n+1} · ${c.title} →`,to:{page:'hardlab',machine:m.id,view:'maintenance',checklist:n}})):[{label:'Open equipment lab →',to:{page:'hardlab',machine:m.id}}]
 }));
}
