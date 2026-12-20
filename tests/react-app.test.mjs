import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,rmSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {build} from 'esbuild';
import {parseRoute,formatRoute,describeRoute} from '../src/models/route.model.jsx';
import {readFileSync} from 'node:fs';
import {HARD_TREE,SOFT_TREE,TRACKS,MACHINE_COUNT,catalogueCards} from '../src/models/catalogue.model.jsx';

const root=fileURLToPath(new URL('../',import.meta.url));

test('every equipment page keeps its address, and every address round-trips',()=>{
 for(const hash of ['#home','#dry-vacuum','#wet-vacuum','#dry-vacuum/maintenance','#scrubber','#scrubber/maintenance','#hard-services','#hard-maintenance','#equipment/motor-1ph','#equipment/insulation-tester/experiment','#equipment/cascade/maintenance','#equipment/alternator/maintenance/2'])assert.equal(formatRoute(parseRoute(hash)),hash);
 assert.equal(parseRoute('#maintenance').page,'soft-checklist');assert.equal(parseRoute('#maintenance/scrubber').page,'scrubber');
 for(const bad of ['','#nope','#robots','#robots/catalogue/g1','#admin','#get-app','#equipment/nope','#__proto__','#constructor'])assert.equal(parseRoute(bad).page,'home',bad);
 assert.equal(parseRoute('#equipment/insulation-tester/maintenance/0').checklist,undefined);
 assert.deepEqual(describeRoute(parseRoute('#wet-vacuum/maintenance')),{title:'Wet vacuum cleaner maintenance',breadcrumb:['Soft Services','Equipment','Vacuum Cleaner','Wet vacuum cleaner','Maintenance checklist']});
 // no maker or model in any title or breadcrumb
 assert.deepEqual(describeRoute(parseRoute('#dry-vacuum')),{title:'Dry vacuum cleaner',breadcrumb:['Soft Services','Equipment','Vacuum Cleaner','Dry vacuum cleaner']});
 assert.deepEqual(describeRoute(parseRoute('#scrubber/maintenance')),{title:'Scrubber',breadcrumb:['Soft Services','Equipment','Scrubber'],view:'maintenance'});
 assert.deepEqual(describeRoute(parseRoute('#equipment/insulation-tester')),{title:'Insulation resistance tester',breadcrumb:['Hard Services','Equipment','Instruments','Insulation tester']});
 assert.deepEqual(describeRoute(parseRoute('#equipment/cascade')),{title:'HVAC',breadcrumb:['Hard Services','Equipment','HVAC','Cascade']});
});

test('the catalogue lists the same equipment as the shared content, and the home page has two tracks',()=>{
 const leaves=nodes=>nodes.flatMap(n=>n.children?leaves(n.children):[n]);
 assert.equal(leaves(HARD_TREE).filter(n=>n.to).length,6);
 assert.equal(MACHINE_COUNT,9,'nine machines');assert.deepEqual(TRACKS.map(t=>t.id),['soft','hard']);
 for(const track of TRACKS)for(const item of track.items)assert.notEqual(parseRoute(formatRoute(item.to)).page,'home',`${item.name} opens a real page`);
 assert.equal(catalogueCards(true).flatMap(c=>c.links).length,18,'three checklists each');
});

// Render the views to markup: bundle the JSX for Node.
const words=markup=>markup.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&mdash;/g,'—').replace(/&#x27;/g,"'").replace(/\s+/g,' ').replace(/ ([.,])/g,'$1').trim();
test('the home page, the catalogue and the sidebar render; the home page is FM oriented with two services and no pictures',async()=>{
 const dir=join(root,'tmp/react-test');mkdirSync(dir,{recursive:true});
 try{
  const outfile=join(dir,'views.mjs');
  await build({stdin:{contents:`import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {HomePage} from './views/pages/HomePage.jsx';import {CataloguePage} from './views/pages/CataloguePage.jsx';import {Sidebar} from './views/layout/Sidebar.jsx';const shell={narrow:false,open:false,collapsed:false};export const home=()=>renderToStaticMarkup(createElement(HomePage));export const catalogue=()=>renderToStaticMarkup(createElement(CataloguePage,{inspection:false}));export const sidebar=route=>renderToStaticMarkup(createElement(Sidebar,{route,shell}));`,resolveDir:join(root,'src'),loader:'js'},outfile,bundle:true,platform:'node',format:'esm',jsx:'automatic',packages:'external',logLevel:'silent'});
  const views=await import(pathToFileURL(outfile).href),home=views.home(),said=words(home);
  for(const part of ['class="tr-hero"','class="tr-flow"','class="tr-tracks"','class="tr-console"','class="tr-tools"'])assert.ok(home.includes(part),part);
  for(const id of ['home-machine','home-maintenance','home-practice','home-cleaning'])assert.ok(home.includes(`id="${id}"`),`${id} is there for its button`);
  assert.equal((home.match(/class="tr-track"/g)||[]).length,2,'two track cards');
  for(const text of ['Practise on the machine','TRAINING & SIMULATION','Start your first simulation','Practise a maintenance task','Explore','Operate','Maintain','Check','Learn it. Run it. Maintain it.','Choose your track.','SOFT SERVICES','HARD SERVICES','9 machines in 3D','2 service lines','Voice guide · English & Hinglish','Built for practice, not just viewing.','Safe by design','Understand before you operate.'])assert.ok(said.includes(text),`the home page says "${text}"`);
  for(const name of ['Dry vacuum cleaner','Wet vacuum cleaner','Scrubber','Single-phase induction motor','Three-phase induction motor','Brushless alternator','Insulation resistance tester','Digital multimeter','HVAC'])assert.ok(said.includes(name),`${name} is on a track`);
  assert.doesNotMatch(home,/<img\b|<video\b|<picture\b|\.(png|jpe?g|webp)\b/i,'icons are inline SVG; there are no picture files');
  assert.doesNotMatch(said,/robot|automat|Saudi|SAR\b|camera|webcam|hand.tracking|score|level \d|\bgame\b|racing/i);
  assert.equal((home.match(/<button type="button"/g)||[]).length,(home.match(/<button\b/g)||[]).length,'every control is a real button');
  assert.equal((views.catalogue().match(/<article>/g)||[]).length,6);
  // the sidebar: Soft Services and Hard Services only
  const side=views.sidebar(parseRoute('#equipment/motor-1ph'));
  for(const id of ['soft-nav','hard-nav'])assert.ok(side.includes(`id="${id}"`),id);
  assert.doesNotMatch(side,/robots|admin|get-app/i,'no removed section in the menu');
  assert.match(side,/LEARNING ACADEMY/);
  // every page with an address can be reached from the menu: the Hard Services overview and its checklists are links
  for(const page of ['catalogue','hard-checklist']){const href=formatRoute({page});assert.ok(side.includes(`href="${href}"`),`${href} is in the sidebar`);const there=views.sidebar(parseRoute(href));assert.match(there,new RegExp(`href="${href}" aria-current="page"`));assert.equal((there.match(/aria-current="page"/g)||[]).length,1);}
  assert.match(side,/href="#hard-maintenance">Maintenance checklists</);assert.match(side,/href="#hard-services">All equipment</);
  // nothing in the menu is a dead entry: every leaf is a button or a link
  assert.doesNotMatch(side,/nav-leaf-soon|<span[^>]*class="nav-leaf/);
  const leaves=nodes=>nodes.flatMap(node=>node.children?leaves(node.children):[node]);
  for(const leaf of [...leaves(HARD_TREE),...leaves(SOFT_TREE)])assert.ok(leaf.to&&formatRoute(leaf.to).length>1,`${leaf.name} opens a page`);
  assert.equal((side.match(/<button type="button" class="nav-leaf/g)||[]).length,[...leaves(HARD_TREE),...leaves(SOFT_TREE)].length);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('the home page never downloads the equipment screens or three.js',async()=>{
 const result=await build({entryPoints:[join(root,'src/main.jsx')],outdir:join(root,'tmp/never-written'),write:false,bundle:true,splitting:true,format:'esm',jsx:'automatic',metafile:true,absWorkingDir:root,loader:{'.woff2':'file','.png':'file','.html':'text','.hud':'text'},logLevel:'silent'});
 const outputs=result.metafile.outputs,entry=Object.keys(outputs).find(key=>outputs[key].entryPoint?.endsWith('src/main.jsx'));
 const eager=new Set([entry]);for(const key of eager)for(const i of outputs[key].imports)if(i.kind==='import-statement'&&outputs[i.path])eager.add(i.path);
 const sources=[...eager].flatMap(key=>Object.keys(outputs[key].inputs));
 for(const pattern of [/node_modules\/three\//,/screens\.service/,/hard-lab\.js/,/src\/views\/equipment\/viewer\.jsx/,/src\/controllers\/guidance\.jsx/,/vision_bundle|tasks-vision/])assert.ok(!sources.some(file=>pattern.test(file)),`${pattern} stays out of the first load`);
});

test('a page change resets the menu and the scroll, and only a page change does',async()=>{
 const dir=join(root,'tmp/react-shell-test');mkdirSync(dir,{recursive:true});
 try{
  const outfile=join(dir,'shell.mjs');
  await build({entryPoints:[join(root,'src/controllers/shell.controller.jsx')],outfile,bundle:true,platform:'node',format:'esm',packages:'external',logLevel:'silent'});
  const {pageKey}=await import(pathToFileURL(outfile).href);
  const key=hash=>pageKey(parseRoute(hash));
  assert.notEqual(key('#dry-vacuum'),key('#wet-vacuum'),'another machine is another page');
  assert.notEqual(key('#equipment/insulation-tester'),key('#equipment/insulation-tester/maintenance'));
  const source=readFileSync(join(root,'src/controllers/shell.controller.jsx'),'utf8');
  assert.match(source,/scrollTo\(\{top:0,behavior:'instant'\}\);\},\[place\]\)/,'the reset runs when the page changes, not on every address change');
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('Home, and the two Hard Services lists, carry the place for the guide controls and no building background',async()=>{
 const {renderToStaticMarkup}=await import('react-dom/server');const {createElement}=await import('react');
 const {HomePage}=await import('../src/views/pages/HomePage.jsx'),{CataloguePage}=await import('../src/views/pages/CataloguePage.jsx');
 const home=renderToStaticMarkup(createElement(HomePage));
 assert.match(home,/id="home-guide-host"/);assert.match(home,/data-guide="home-open"/);assert.match(home,/data-guide="home-sections"/);assert.doesNotMatch(home,/skyline|building/i);
 for(const inspection of [false,true])assert.match(renderToStaticMarkup(createElement(CataloguePage,{inspection})),/data-guide="index-cards"/);
});
