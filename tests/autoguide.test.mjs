import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';

const read=path=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const base={kind:'machine',language:'hinglish',reducedMotion:false,hidden:false,alreadyStarted:false,enabled:true,touched:false};

test('the guide starts by itself for every kind of page, in either language',async()=>{
 const {decideAutoStart,AUTO_KINDS}=await import('../src/controllers/autoguide.jsx');
 assert.deepEqual(AUTO_KINDS,['home','machine','maintenance','index']);
 for(const kind of AUTO_KINDS)for(const language of ['english','hinglish'])assert.deepEqual(decideAutoStart({...base,kind,language}),{start:true,reason:'ok'});
});

test('it does not start for an unknown page or language, when Auto guide is off, twice in a visit, after the person used the page, with reduced motion, or in a hidden tab',async()=>{
 const {decideAutoStart}=await import('../src/controllers/autoguide.jsx');
 const why=change=>decideAutoStart({...base,...change});
 assert.deepEqual(why({kind:'robots'}),{start:false,reason:'no-guide'});
 assert.deepEqual(why({kind:undefined}),{start:false,reason:'no-guide'});
 assert.deepEqual(why({language:'french'}),{start:false,reason:'language'});
 assert.deepEqual(why({enabled:false}),{start:false,reason:'off'});
 assert.deepEqual(why({alreadyStarted:true}),{start:false,reason:'already'});
 assert.deepEqual(why({touched:true}),{start:false,reason:'touched'});
 assert.deepEqual(why({reducedMotion:true}),{start:false,reason:'reduced-motion'});
 assert.deepEqual(why({hidden:true}),{start:false,reason:'hidden'});
 assert.equal(decideAutoStart().start,false,'nothing known: nothing starts');
 // the person's own choices outrank the browser's: a hidden tab with Auto guide off says "off"
 assert.equal(why({enabled:false,hidden:true}).reason,'off');
});

test('Auto guide is on by default and the choice is saved',async()=>{
 const {autoGuidePreference,saveAutoGuidePreference,AUTO_KEY}=await import('../src/controllers/autoguide.jsx');
 const memory=new Map(),storage={getItem:k=>memory.has(k)?memory.get(k):null,setItem:(k,v)=>memory.set(k,v)};
 assert.equal(AUTO_KEY,'lv-auto-guide');assert.equal(autoGuidePreference(storage),true);assert.equal(autoGuidePreference(undefined),true);
 assert.equal(saveAutoGuidePreference(storage,false),false);assert.equal(autoGuidePreference(storage),false);
 saveAutoGuidePreference(storage,true);assert.equal(autoGuidePreference(storage),true);
 assert.equal(autoGuidePreference({getItem(){throw new Error('blocked');}}),true,'a browser that blocks storage keeps the default');
});

test('a visit starts when a person arrives on a page, is the same on a repaint, and a press or key ends the chance of auto start',async()=>{
 const {enterVisit,leaveVisit,currentVisit,markTouched,visitKey}=await import('../src/controllers/autoguide.jsx');
 leaveVisit();markTouched();assert.equal(currentVisit(),null,'no visit, nothing to touch');
 const first=enterVisit('page:home');first.started=true;
 assert.equal(enterVisit('page:home'),first,'a repaint is the same visit: it cannot start the guide again');
 markTouched();assert.equal(first.touched,true);
 const next=enterVisit('page:catalogue');assert.notEqual(next,first);assert.deepEqual({started:next.started,touched:next.touched},{started:false,touched:false});
 leaveVisit();assert.equal(enterVisit('page:home').started,false,'coming back is a new arrival');leaveVisit();
 // moving between a machine's views is one visit; a checklist, or another checklist, is another
 assert.equal(visitKey({page:'hardlab',machine:'x',view:'explore'}),visitKey({page:'hardlab',machine:'x',view:'experiment'}));
 assert.notEqual(visitKey({page:'hardlab',machine:'x',view:'explore'}),visitKey({page:'hardlab',machine:'x',view:'maintenance',checklist:0}));
 assert.notEqual(visitKey({page:'hardlab',machine:'x',view:'maintenance',checklist:0}),visitKey({page:'hardlab',machine:'x',view:'maintenance',checklist:1}));
 assert.notEqual(visitKey({page:'module',machine:'dry-vacuum'}),visitKey({page:'soft-checklist',machine:'dry-vacuum'}));
 assert.notEqual(visitKey({page:'scrubber',view:'explore'}),visitKey({page:'scrubber',view:'maintenance'}));
});

test('the guide waits for the page, then about three quarters of a second, and skips the start when the rules say so',()=>{
 const {AUTO_DELAY_MS}=awaitless();
 assert.ok(AUTO_DELAY_MS>=600&&AUTO_DELAY_MS<=900,'600 to 900 ms after the page is ready');
 const source=read('src/controllers/guidance.jsx');
 assert.match(source,/function scheduleAuto/);assert.match(source,/Promise\.resolve\(options\.ready\)/);assert.match(source,/options\.autoDelay\?\?AUTO_DELAY_MS/);
 assert.match(source,/decideAutoStart\(\{kind,language,reducedMotion:reduced\.matches,hidden:document\.hidden,alreadyStarted:visit\.started,enabled:autoGuide,touched:visit\.touched\}\)/);
 assert.match(source,/visit\.started=true/,'once per visit');
 assert.match(source,/decision\.reason==='hidden'\)pendingAuto=attempt/,'a hidden tab starts when it is shown');
 assert.match(source,/for\(const type of \['pointerdown','keydown'\]\)addEventListener\(type,event=>\{if\(event\.isTrusted!==false\)markTouched\(\)/);
 assert.match(source,/e\.key==='Escape'&&tour/,'Escape stops the guide');
 assert.match(source,/data-guide-command="auto"/);assert.match(source,/saveAutoGuidePreference\(localStorage,!autoGuide\)/);assert.match(source,/Auto guide: \$\{autoGuide\?'On':'Off'\}/);
 assert.match(source,/role="status" aria-live="polite"/,'a polite live status');
});
function awaitless(){return {AUTO_DELAY_MS:Number(read('src/controllers/autoguide.jsx').match(/AUTO_DELAY_MS=(\d+)/)[1])};}

test('every machine page, checklist page and index page starts its guide on arrival',()=>{
 assert.match(read('src/views/equipment/screens/vacuum-screen.jsx'),/maintenance:maintenanceView,autoGuide:true/,'soft machine and soft checklist');
 assert.match(read('src/views/equipment/screens/scrubber-screen.jsx'),/maintenance:view==='maintenance',autoGuide:true/,'scrubber and its checklist');
 assert.match(read('src/views/equipment/hard-lab.jsx'),/return \{maintenance,autoGuide,/,'hard machine and hard checklists');
 assert.match(read('src/services/screens.service.jsx'),/enterVisit\(visitKey\(next\)\)/,'a new route is a new visit');
 const tour=read('src/services/pagetour.service.jsx');assert.match(tour,/autoGuide:true/);assert.match(tour,/enterVisit\(`page:\$\{page\}`\)/);
 assert.match(read('src/views/pages/HomePage.jsx'),/usePageTour\('home'\)/);assert.match(read('src/views/pages/CataloguePage.jsx'),/usePageTour\(inspection\?'hard-checklist':'catalogue'\)/);
});

// does the markup offer the element a tour step points to?
const offers=(html,selector)=>{
 const data=selector.match(/^\[data-guide=([\w-]+)\]$/),id=selector.match(/^#([\w-]+)$/),cls=selector.match(/^\.([\w-]+)$/);
 if(data)return html.includes(`data-guide="${data[1]}"`);if(id)return html.includes(`id="${id[1]}"`);
 if(cls)return new RegExp(`class="[^"]*\\b${cls[1]}\\b`).test(html);throw new Error(`unknown selector ${selector}`);
};

test('every Home tour step points at an element that exists in the Home page (or the menu)',async()=>{
 const {PAGES}=await import('../src/services/pagetour.service.jsx');
 const {guideFrames}=await import('../src/models/guide-content.jsx');
 const {HomePage}=await import('../src/views/pages/HomePage.jsx');
 const {Sidebar}=await import('../src/views/layout/Sidebar.jsx');
 const html=renderToStaticMarkup(createElement(HomePage))+renderToStaticMarkup(createElement(Sidebar,{route:{page:'home'},shell:{narrow:false,open:false,collapsed:false,expand(){}}}));
 const frames=guideFrames('guide',{id:'home',pageTour:'home'},'hinglish');
 assert.ok(frames.length>=8);
 for(const frame of frames){if(['toolbar','canvas'].includes(frame.target))continue;assert.ok(PAGES.home.targets[frame.target],`${frame.id}: target ${frame.target} is named`);assert.ok(offers(html,PAGES.home.targets[frame.target]),`${frame.id}: ${PAGES.home.targets[frame.target]} is in the page`);}
 for(const name of ['hero','open','practise','facts','flow','sections'])assert.ok(frames.some(f=>f.target===name),`the tour covers ${name}`);
 assert.match(html,/id="home-guide-host"/,'the guide controls have a place on Home');
 assert.doesNotMatch(read('src/views/styles/home.css')+html,/skyline|building/i,'Home keeps the basic look, with no building background');
});

test('the two Hard Services list pages have a tour whose steps exist in their markup',async()=>{
 const {PAGES}=await import('../src/services/pagetour.service.jsx');
 const {guideFrames}=await import('../src/models/guide-content.jsx');
 const {CataloguePage}=await import('../src/views/pages/CataloguePage.jsx');
 for(const [page,inspection] of [['catalogue',false],['hard-checklist',true]]){
  const html=renderToStaticMarkup(createElement(CataloguePage,{inspection}));
  for(const frame of guideFrames('guide',{id:page,pageTour:page},'english')){if(['toolbar','canvas'].includes(frame.target))continue;assert.ok(offers(html,PAGES[page].targets[frame.target]),`${page} ${frame.id}`);}
  assert.match(html,/class="tr-guide-host"/);
 }
});

test('every Hinglish tour line has a recording, and its English line reads the same step',async()=>{
 const {clipSources,clipKey,clipText}=await import('../src/services/guide-audio.jsx');
 const {guideFrames}=await import('../src/models/guide-content.jsx');
 const {existsSync}=await import('node:fs');
 for(const tour of ['home','catalogue','hard-checklist']){
  const hi=guideFrames('guide',{id:tour,pageTour:tour},'hinglish'),en=guideFrames('guide',{id:tour,pageTour:tour},'english');
  assert.equal(hi.length,en.length);
  hi.forEach((frame,n)=>{
   assert.ok(frame.audioHi&&/[ऀ-ॿ]/.test(frame.audioHi),`${frame.id} has a Devanagari line for the voice`);
   assert.ok(frame.spokenHi&&frame.title&&frame.caption);assert.equal(frame.id,en[n].id);assert.notEqual(frame.caption,en[n].caption);
   assert.ok(existsSync(new URL(`../src/assets/audio/${clipKey('hinglish',clipText('hinglish',frame))}.mp3`,import.meta.url)),`${tour} ${frame.id} has a clip`);
  });
 }
 assert.ok(clipSources().some(c=>c.language==='hinglish'&&c.text.includes('ट्रेनिंग एकेडमी')),'the Home welcome is a recorded line');
 assert.throws(()=>guideFrames('guide',{id:'x',pageTour:'nope'},'english'),RangeError);
});

test('when the browser blocks sound, the guide waits, shows "Tap to start the guide", and speaks after the first tap',async()=>{
 const {createNarrator}=await import('../src/controllers/guidance.jsx');
 const blocked=[],played=[];let allow=false;
 class FakeAudio{play(){if(!allow)return Promise.reject(Object.assign(new Error('blocked'),{name:'NotAllowedError'}));played.push(this.src);return Promise.resolve();}pause(){}}
 const narrator=createNarrator({synth:{cancel(){},getVoices:()=>[],speak(){}},Utterance:class{},AudioPlayer:FakeAudio,onBlocked:value=>blocked.push(value)});
 narrator.setEnabled(true);
 const done=[];narrator.speak('Welcome','home-welcome',null,ok=>done.push(ok),'/static/audio/hi-x.mp3');
 return Promise.resolve().then(()=>Promise.resolve()).then(()=>{
  assert.deepEqual(blocked,[true]);assert.equal(narrator.blocked,true);assert.equal(narrator.pending,true,'the step is held, not dropped');assert.deepEqual(done,[]);
  allow=true;narrator.retryBlocked();assert.deepEqual(played,['/static/audio/hi-x.mp3'],'the first tap plays the held step');
  const source=read('src/controllers/guidance.jsx');
  assert.match(source,/data-guide-command="tap" hidden>Tap to start the guide<\/button>/);
  assert.match(source,/\[data-guide-command=tap\]'\)\.hidden=!\(tour&&narrator\.enabled&&\(narrator\.blocked\|\|narrator\.pending\)\)/,'visible while a tour waits on blocked sound');
  assert.match(source,/onBlocked:\(\)=>sync\(\)/);assert.match(source,/if\(command==='tap'\)\{narrator\.warmUp\(\);narrator\.retryBlocked\(\)/);
  assert.match(read('src/views/styles/style.css'),/\.guide-tap\{[^}]*background:#6455de/,'a clear, filled button');
 });
});

test('a visible Stop, Skip (Next) and Back, and a tour that never traps focus or blocks the page',()=>{
 const source=read('src/controllers/guidance.jsx'),css=read('src/views/styles/style.css');
 assert.match(source,/'Stop guide':'Guide'/);assert.match(source,/data-tour="stop"/);assert.match(source,/data-tour="next"/);
 assert.doesNotMatch(source+css,/focus-trap|inert=|aria-modal/,'no focus trap');
 assert.match(source,/!toolbar\.contains\(e\.target\)&&!card\.contains\(e\.target\)/,'tapping the page itself takes over from the guide');
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.tour-spotlight\{transition:none\}/);
 assert.match(source,/behavior:reduced\.matches\?'auto':'smooth'/,'scrolling to a step respects reduced motion');
});

test('a blocked recording clears its 4 second watchdog, so the tour holds until the tap instead of falling back to the browser voice',()=>{
 const src=read('src/controllers/guidance.jsx');
 assert.match(src,/NotAllowedError'\)\{if\(watch!==null\)watchClear\(watch\);watch=null;/);
});
