// The training part names no maker and no model. A machine is only "Dry vacuum cleaner", "Wet vacuum cleaner", "Scrubber",
// "HVAC" and so on. These checks fail if a removed name comes back in the code, the tests or the documents.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseRoute,formatRoute,describeRoute} from '../src/models/route.model.jsx';
import {vacuumModules,scrubberModule} from '../src/models/soft-content.jsx';
import {hardList,hardModules} from '../src/models/hard-content.jsx';
import {SOFT_TREE,HARD_TREE,TRACKS,catalogueCards} from '../src/models/catalogue.model.jsx';

const root=fileURLToPath(new URL('../',import.meta.url));
// The names are built from pieces so this file does not contain them.
const REMOVED=new RegExp([
 'jun'+'ior','clean ?'+'tech','la'+'vor','hy'+'per[ -]?2000','\\bW'+'EG\\b','\\bA'+'BB\\b','stam'+'ford','meg'+'ger','flu'+'ke',
 'mitsu'+'bishi','eco'+'dan','viess'+'mann','ni'+'dec','\\bW'+'22\\b','M3'+'BP','UCI?'+'274','MIT4'+'\\d\\d','\\b87'+'V\\b','CA'+'HV'
].join('|'),'i');
const TEXT=/\.(js|mjs|jsx|css|html|md|json|hud|svg|py)$/;
function files(dir){return readdirSync(dir).flatMap(name=>{const path=join(dir,name);return statSync(path).isDirectory()?files(path):[path];});}
const checked=[...files(join(root,'src')),...files(join(root,'tests')),join(root,'README.md')]
 .filter(f=>TEXT.test(f)).map(f=>relative(root,f).replaceAll('\\','/'));

test('no maker or model name is left in the training code, the tests or the documents',()=>{
 assert.ok(checked.length>60,'the search reads the real files');
 for(const must of ['src/models/soft-content.jsx','src/models/hard-content.jsx','src/models/route.model.jsx','src/views/equipment/screens/vacuum-markup.html','src/views/look/look.css','README.md'])assert.ok(checked.includes(must),`${must} is searched`);
 for(const file of checked){
  const lines=readFileSync(join(root,file),'utf8').split('\n');
  lines.forEach((line,n)=>{const found=line.match(REMOVED);assert.equal(found,null,`${file}:${n+1} names "${found?.[0]}"`);});
  assert.doesNotMatch(file,REMOVED,`the file name ${file}`);
 }
});

test('the machines carry only their generic names',()=>{
 assert.deepEqual(Object.keys(vacuumModules),['dry-vacuum','wet-vacuum']);
 assert.equal(vacuumModules['dry-vacuum'].name,'Dry vacuum cleaner');assert.equal(vacuumModules['wet-vacuum'].name,'Wet vacuum cleaner');
 assert.equal(scrubberModule.id,'scrubber');assert.equal(scrubberModule.name,'Scrubber');
 assert.deepEqual(hardList.map(m=>[m.id,m.name]),[['motor-1ph','Single-phase induction motor'],['motor-3ph','Three-phase induction motor'],['alternator','Brushless synchronous alternator'],['insulation-tester','Insulation resistance tester'],['multimeter','Digital multimeter'],['cascade','HVAC']]);
 assert.match(hardModules.cascade.intro,/cascade control/,'the HVAC page still says what the lesson is about');
 // no brand, model reference or product link on any machine
 for(const machine of [...Object.values(vacuumModules),scrubberModule,...hardList])for(const key of ['brand','reference','sheet','product'])assert.equal(key in machine,false,`${machine.id} has no ${key}`);
 // figures are headed as typical, never as one product's data
 for(const machine of Object.values(vacuumModules))for(const row of machine.specs)assert.match(row[2],/^Typical /,`${machine.id}: ${row[0]}`);
 for(const machine of hardList)assert.ok(machine.facts.some(([label])=>/^Typical /.test(label)),`${machine.id} has typical figures`);
});

test('the three new addresses parse and format, and the old ones are gone',()=>{
 assert.deepEqual(parseRoute('#dry-vacuum'),{page:'module',machine:'dry-vacuum'});assert.deepEqual(parseRoute('#wet-vacuum'),{page:'module',machine:'wet-vacuum'});
 assert.deepEqual(parseRoute('#dry-vacuum/maintenance'),{page:'soft-checklist',machine:'dry-vacuum'});assert.deepEqual(parseRoute('#wet-vacuum/maintenance'),{page:'soft-checklist',machine:'wet-vacuum'});
 assert.deepEqual(parseRoute('#scrubber'),{page:'scrubber',view:'explore'});assert.deepEqual(parseRoute('#scrubber/maintenance'),{page:'scrubber',view:'maintenance'});
 for(const hash of ['#dry-vacuum','#dry-vacuum/maintenance','#wet-vacuum','#wet-vacuum/maintenance','#scrubber','#scrubber/maintenance','#equipment/insulation-tester','#equipment/insulation-tester/experiment'])assert.equal(formatRoute(parseRoute(hash)),hash,`${hash} round-trips`);
 assert.equal(formatRoute({page:'module'}),'#dry-vacuum');assert.equal(formatRoute({page:'soft-checklist'}),'#dry-vacuum/maintenance');assert.equal(formatRoute({page:'scrubber'}),'#scrubber');
 // old addresses are not kept as aliases: they fall back to home like any unknown address
 const old=['#'+'jun'+'ior-103','#'+'jun'+'ior-429','#'+'jun'+'ior-103/maintenance','#'+'hy'+'per-2000b','#'+'hy'+'per-2000b/maintenance','#equipment/'+'meg'+'ger'];
 for(const hash of old)assert.deepEqual(parseRoute(hash),{page:'home'},hash);
});

test('titles, breadcrumbs, menus and cards say only the generic names',()=>{
 const said=[];
 for(const hash of ['#dry-vacuum','#wet-vacuum','#dry-vacuum/maintenance','#scrubber','#scrubber/maintenance',...hardList.flatMap(m=>[`#equipment/${m.id}`,`#equipment/${m.id}/maintenance`])]){const {title,breadcrumb}=describeRoute(parseRoute(hash));said.push(title,...breadcrumb);}
 const walk=nodes=>nodes.flatMap(n=>[n.name,n.note||'',...(n.children?walk(n.children):[])]);
 said.push(...walk(SOFT_TREE),...walk(HARD_TREE));
 for(const track of TRACKS.filter(t=>t.id!=='robots'))for(const item of track.items)said.push(item.name,item.detail,item.label);
 for(const inspection of [false,true])for(const card of catalogueCards(inspection))said.push(card.name,card.group,card.body,card.count,...card.links.map(l=>l.label));
 for(const text of said){assert.equal(typeof text,'string');assert.doesNotMatch(text,REMOVED,text);assert.doesNotMatch(text,/undefined/,text);}
 assert.deepEqual(describeRoute(parseRoute('#dry-vacuum')).breadcrumb,['Soft Services','Equipment','Vacuum Cleaner','Dry vacuum cleaner']);
 assert.deepEqual(describeRoute(parseRoute('#scrubber')).breadcrumb,['Soft Services','Equipment','Scrubber']);
 assert.deepEqual(walk(SOFT_TREE).filter(Boolean),['Vacuum Cleaner','Dry','Dry vacuum cleaner','Wet','Wet vacuum cleaner','Wet & dry','Scrubber Dryers','Scrubber']);
 assert.deepEqual(TRACKS.find(t=>t.id==='soft').items.map(i=>i.name),['Dry vacuum cleaner','Wet vacuum cleaner','Scrubber']);
 // the line beside a name says the kind, it does not repeat the name
 for(const card of catalogueCards(false)){assert.ok(card.group.length>0,card.id);assert.ok(!card.group.split(' · ').includes(card.name),`${card.id}: "${card.group}" repeats "${card.name}"`);}
 assert.equal(catalogueCards(false).find(c=>c.id==='cascade').group,'Cascade');
});

test('headings do not say the same name twice, and example figures are not worded as one machine\'s plate',()=>{
 const read=file=>readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
 const markup=read('src/views/equipment/screens/vacuum-markup.html'),screen=read('src/views/equipment/screens/vacuum-screen.jsx'),scrub=read('src/views/equipment/scrubber.jsx'),lab=read('src/views/equipment/hard-lab.jsx'),soft=read('src/models/soft-content.jsx');
 assert.match(markup,/<small id="vacuum-category">Dry pickup<\/small>/);assert.match(screen,/'Wet and dry pickup':'Dry pickup'/);
 assert.match(scrub,/SOFT SERVICES · FLOOR CLEANING/);assert.doesNotMatch(scrub,/SOFT SERVICES · SCRUBBER/);
 assert.match(lab,/groupPath\(module\)\.join/);
 assert.doesNotMatch(soft,/Nameplate current|Mass marking|slope marking/);
 for(const machine of hardList)for(const [label,value] of machine.facts)assert.doesNotMatch(`${label} ${value}`,/Up to \d+ units/,machine.id);
 assert.doesNotMatch(read('src/models/content.jsx'),/for this unit/);
});
