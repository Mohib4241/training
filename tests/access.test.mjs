// Who sees what: the access model decides, the access controller hands it to the views, and the views draw only what is allowed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,rmSync,readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {build} from 'esbuild';
import {ROLES,SECTIONS,MACHINES,makeAccess,routeItems,canOpen,visibleTree,visibleTracks} from '../src/models/access.model.jsx';
import {parseRoute} from '../src/models/route.model.jsx';
import {SOFT_TREE,HARD_TREE,TRACKS} from '../src/models/catalogue.model.jsx';
import {getSession,setSession,subscribeSession} from '../src/services/session.service.jsx';

const root=fileURLToPath(new URL('../',import.meta.url));
const sections=access=>SECTIONS.map(s=>s.id).filter(id=>access.can(id));
const leaves=nodes=>nodes.flatMap(node=>node.children?leaves(node.children):[node]);

test('three roles: soft opens Soft Services, hard opens Hard Services, admin opens both',()=>{
 assert.deepEqual(ROLES,['soft','hard','admin']);assert.deepEqual(SECTIONS.map(s=>s.id),['soft','hard']);
 assert.deepEqual(sections(makeAccess('soft')),['soft']);assert.deepEqual(sections(makeAccess('hard')),['hard']);assert.deepEqual(sections(makeAccess('admin')),['soft','hard']);
 assert.equal(MACHINES.length,9);assert.deepEqual(MACHINES.filter(m=>m.section==='soft').map(m=>m.id),['dry-vacuum','wet-vacuum','scrubber']);
 for(const m of MACHINES){assert.equal(makeAccess('admin').can(m.id),true,m.id);assert.equal(makeAccess('soft').can(m.id),m.section==='soft',m.id);assert.equal(makeAccess('hard').can(m.id),m.section==='hard',m.id);}
});

test('an unknown role sees nothing, and an unknown item is never visible',()=>{
 for(const role of [undefined,null,'','root','ADMIN','__proto__','learner','robots','constructor']){const a=makeAccess(role);assert.equal(a.role,null,String(role));assert.deepEqual(sections(a),[]);assert.equal(a.can('scrubber'),false);assert.equal(a.can('soft'),false);}
 for(const item of ['nope','','constructor','robots','admin',undefined])assert.equal(makeAccess('admin').can(item),false,String(item));
});

test('every route belongs to a section, and a route is open only when its section and its machine are',()=>{
 const items=hash=>routeItems(parseRoute(hash));
 assert.deepEqual(items('#home'),[]);assert.deepEqual(items('#dry-vacuum'),['soft','dry-vacuum']);assert.deepEqual(items('#wet-vacuum/maintenance'),['soft','wet-vacuum']);
 assert.deepEqual(items('#scrubber/maintenance'),['soft','scrubber']);assert.deepEqual(items('#equipment/alternator/maintenance/2'),['hard','alternator']);
 assert.deepEqual(items('#hard-services'),['hard']);assert.deepEqual(items('#hard-maintenance'),['hard']);
 // the removed pages are not routes any more: they fall back to the home page
 for(const gone of ['#robots','#robots/business-case','#admin','#get-app'])assert.deepEqual(parseRoute(gone),{page:'home'},gone);
 const open=(role,hash)=>canOpen(makeAccess(role),parseRoute(hash));
 for(const role of ROLES)assert.equal(open(role,'#home'),true,`${role} opens the home page`);
 for(const hash of ['#dry-vacuum','#wet-vacuum/maintenance','#scrubber','#scrubber/maintenance']){assert.equal(open('soft',hash),true,hash);assert.equal(open('admin',hash),true,hash);assert.equal(open('hard',hash),false,hash);assert.equal(open(undefined,hash),false,hash);}
 for(const hash of ['#hard-services','#hard-maintenance','#equipment/motor-1ph','#equipment/alternator/maintenance/2']){assert.equal(open('hard',hash),true,hash);assert.equal(open('admin',hash),true,hash);assert.equal(open('soft',hash),false,hash);assert.equal(open(null,hash),false,hash);}
 for(const leaf of [...leaves(SOFT_TREE),...leaves(HARD_TREE)])assert.equal(routeItems(leaf.to).length,2,leaf.name);
 assert.deepEqual([...new Set([...leaves(SOFT_TREE),...leaves(HARD_TREE)].map(leaf=>routeItems(leaf.to)[1]))].sort(),MACHINES.map(m=>m.id).sort());
});

test('menus and tracks keep only what the role may open',()=>{
 assert.deepEqual(visibleTree(SOFT_TREE,makeAccess('admin')),SOFT_TREE);assert.deepEqual(visibleTree(HARD_TREE,makeAccess('admin')),HARD_TREE);
 assert.deepEqual(visibleTree(SOFT_TREE,makeAccess('hard')),[]);assert.deepEqual(visibleTree(HARD_TREE,makeAccess('soft')),[]);
 assert.deepEqual(visibleTree(SOFT_TREE,makeAccess('soft')),SOFT_TREE);
 assert.deepEqual(visibleTracks(TRACKS,makeAccess('admin')).map(t=>t.id),['soft','hard']);assert.deepEqual(TRACKS.map(t=>t.id),['soft','hard'],'no other track');
 assert.deepEqual(visibleTracks(TRACKS,makeAccess('soft')).map(t=>t.id),['soft']);assert.deepEqual(visibleTracks(TRACKS,makeAccess('hard')).map(t=>t.id),['hard']);
 assert.deepEqual(visibleTracks(TRACKS,makeAccess(undefined)),[]);
});

test('the session: loading until the app has looked, signed out for nothing given, and listeners hear a change',()=>{
 const OUT={status:'out',user:null,role:null};
 assert.deepEqual(getSession(),{status:'loading',user:null,role:null},'nobody is let in before the first check');assert.ok(Object.isFrozen(getSession()));
 let heard=0;const stop=subscribeSession(()=>{heard+=1;});
 try{
  setSession({user:'soft',role:'soft'});
  assert.equal(heard,1);assert.deepEqual(getSession(),{status:'in',user:'soft',role:'soft'});assert.ok(Object.isFrozen(getSession()));
  assert.throws(()=>{'use strict';getSession().role='admin';},TypeError);assert.equal(getSession().role,'soft');
  setSession(null);assert.deepEqual(getSession(),OUT);setSession();assert.deepEqual(getSession(),OUT);assert.equal(heard,3);
  stop();setSession({user:'hard',role:'hard'});assert.equal(heard,3,'a listener that left hears nothing');
 }finally{stop();setSession(null);}
});

test('the views draw what the controller allows: sidebar, home page, catalogue and the guarded root',async()=>{
 const dir=join(root,'tmp/access-test');mkdirSync(dir,{recursive:true});
 try{
  const outfile=join(dir,'views.mjs');
  await build({stdin:{contents:`import {createElement as h} from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {AccessContext} from './controllers/access.controller.jsx';import {makeAccess} from './models/access.model.jsx';import {HomePage} from './views/pages/HomePage.jsx';import {CataloguePage} from './views/pages/CataloguePage.jsx';import {NoAccessPage} from './views/pages/NoAccessPage.jsx';import {Sidebar} from './views/layout/Sidebar.jsx';
const shell={narrow:false,open:false,collapsed:false},as=(role,view)=>renderToStaticMarkup(h(AccessContext.Provider,{value:makeAccess(role)},view));
export const home=role=>as(role,h(HomePage));export const catalogue=role=>as(role,h(CataloguePage,{inspection:false}));export const sidebar=(role,route)=>as(role,h(Sidebar,{route,shell}));export const none=()=>renderToStaticMarkup(h(NoAccessPage));`,resolveDir:join(root,'src'),loader:'js'},outfile,bundle:true,platform:'node',format:'esm',jsx:'automatic',packages:'external',logLevel:'silent'});
  const v=await import(pathToFileURL(outfile).href),home=parseRoute('#home'),navs=side=>['soft-nav','hard-nav'].filter(id=>side.includes(`id="${id}"`));
  assert.deepEqual(navs(v.sidebar('admin',home)),['soft-nav','hard-nav']);assert.deepEqual(navs(v.sidebar('soft',home)),['soft-nav']);assert.deepEqual(navs(v.sidebar('hard',home)),['hard-nav']);assert.deepEqual(navs(v.sidebar(undefined,home)),[]);
  for(const role of ['admin','soft','hard',undefined]){const side=v.sidebar(role,home);assert.ok(!/robots|admin-nav|get-app|href="#admin"/i.test(side),`${role}: only soft and hard links`);}
  assert.ok(v.sidebar('soft',home).includes('Dry vacuum cleaner')&&!v.sidebar('soft',home).includes('href="#hard-services"'));
  assert.ok(v.sidebar('hard',home).includes('href="#hard-services"')&&!v.sidebar('hard',home).includes('Dry vacuum cleaner'));
  const count=(markup,text)=>markup.split(text).length-1;
  assert.equal(count(v.home('admin'),'class="tr-track"'),2);assert.ok(v.home('admin').includes('<b>9</b> machines in 3D')&&v.home('admin').includes('<b>2</b> sections')&&v.home('admin').includes('Soft and Hard Services'));
  const hard=v.home('hard');
  assert.equal(count(hard,'class="tr-track"'),1);assert.ok(hard.includes('<b>6</b> machines in 3D')&&hard.includes('<b>1</b> section')&&hard.includes('Hard Services')&&!hard.includes('Soft Services')&&hard.includes('<b>')&&/<b>\d+<\/b> practice tasks/.test(hard));
  for(const id of ['home-cleaning'])assert.ok(!hard.includes(`id="${id}"`),`hard: no ${id}`);
  assert.ok(hard.includes('id="home-machine"')&&hard.includes('id="home-maintenance"'),'hard has start buttons, which go to the hard pages');
  assert.ok(!hard.includes('Dry vacuum cleaner'),'no soft machine is named for hard');
  const soft=v.home('soft');
  for(const id of ['home-machine','home-maintenance','home-practice','home-cleaning'])assert.ok(soft.includes(`id="${id}"`),`soft: ${id}`);assert.ok(!soft.includes('Single-phase induction motor'));
  assert.equal(count(v.catalogue('hard'),'<article>'),6);
  const none=v.none();assert.equal(count(none,'<h1'),1);assert.ok(none.includes('This page is not part of your role')&&none.includes('href="#home"'));
  const app=readFileSync(join(root,'src/App.jsx'),'utf8');
  assert.match(app,/allowed\?<Page route=\{route\}\/>:<NoAccessPage\/>/,'the root draws a page only when the route is allowed');
  for(const file of ['views/layout/Sidebar.jsx','views/pages/HomePage.jsx','views/pages/CataloguePage.jsx','views/pages/NoAccessPage.jsx'])assert.doesNotMatch(readFileSync(join(root,'src',file),'utf8'),/session\.service/,`${file} asks the controller, not the session`);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('Sign out is in the sidebar above the collapse button, and no longer in the top bar',()=>{
 const side=readFileSync(new URL('../src/views/layout/Sidebar.jsx',import.meta.url),'utf8'),shell=readFileSync(new URL('../src/views/layout/AppShell.jsx',import.meta.url),'utf8');
 assert.ok(side.indexOf('id="sign-out"')>0&&side.indexOf('id="sign-out"')<side.indexOf('id="collapse"'),'sign out comes before collapse');
 assert.match(side,/id="sign-out" onClick=\{signOut\}/);
 assert.doesNotMatch(shell,/sign-out|signOut/,'the top bar has no sign out');
});
