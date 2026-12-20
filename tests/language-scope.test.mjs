import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

// The app is English. Hinglish (Roman letters on screen, Devanagari for the voice) belongs to the Guide only: the guide content,
// the page tours, the guide controller and its recordings. Nothing else may contain a Hinglish word or a Devanagari letter.
const root=fileURLToPath(new URL('..',import.meta.url));
const TEXT=/\.(jsx?|mjs|cjs|css|html|json|py|md)$/;
function* walk(dir){for(const name of readdirSync(dir)){const path=join(dir,name);if(statSync(path).isDirectory())yield* walk(path);else yield path;}}
const files=folder=>[...walk(join(root,folder))].filter(path=>TEXT.test(path)).map(path=>relative(root,path));
const GUIDE_FILES=['src/models/guide-content.jsx','src/models/page-tours.jsx','src/views/pages/HomePage.jsx','src/models/filter-care.jsx','src/models/maintenance-lessons.jsx','src/controllers/guidance.jsx','src/controllers/autoguide.jsx','src/services/guide-audio.jsx','scripts/make-guide-audio.py','scripts/make-guide-audio-say.mjs'];
const DEVANAGARI_FILES=['src/models/guide-content.jsx','src/models/page-tours.jsx','src/views/pages/HomePage.jsx','src/controllers/guidance.jsx'];   // guidance.jsx: the sentence-end mark only

test('the word Hinglish appears only in the guide files',()=>{
 const found=[...files('src'),...files('scripts')].filter(path=>!GUIDE_FILES.includes(path)&&/hinglish/i.test(readFileSync(join(root,path),'utf8')));
 assert.deepEqual(found,[]);
});

test('Devanagari letters appear only where the voice lines are written',()=>{
 const found=[...files('src'),...files('scripts')].filter(path=>!DEVANAGARI_FILES.includes(path)&&/[ऀ-ॿ]/.test(readFileSync(join(root,path),'utf8')));
 assert.deepEqual(found,[]);
});

test('every recording is named en-<hash> or hi-<hash>, and each is small',()=>{
 const clips=readdirSync(join(root,'src/assets/audio'));
 assert.ok(clips.length>=29);
 assert.deepEqual(clips.filter(name=>!/^(en|hi)-[0-9a-f]+\.mp3$/.test(name)),[]);
 assert.ok(clips.filter(name=>name.startsWith('hi-')).length>=29,'every Hinglish line is recorded');
 for(const name of clips)assert.ok(statSync(join(root,'src/assets/audio',name)).size<80*1024,`${name} stays small`);
});

test('the Hinglish guide is the default for a first visit, a saved language wins, and English stays one choice away',async()=>{
 const {DEFAULT_GUIDE_LANGUAGE,GUIDE_LANGUAGES,guideFrames}=await import('../src/models/guide-content.jsx');
 assert.equal(DEFAULT_GUIDE_LANGUAGE,'hinglish');assert.deepEqual(GUIDE_LANGUAGES,['english','hinglish']);
 const source=readFileSync(join(root,'src/controllers/guidance.jsx'),'utf8');
 assert.match(source,/language=DEFAULT_GUIDE_LANGUAGE/);assert.match(source,/getItem\('lv-guide-language'\)/);
 assert.match(source,/<option value="english">English<\/option><option value="hinglish">Hinglish<\/option>/);
 const english=guideFrames('guide',{id:'dry-vacuum'},'english'),hinglish=guideFrames('guide',{id:'dry-vacuum'},'hinglish');
 assert.ok(english.every(f=>!/[ऀ-ॿ]/.test(f.title+f.caption)),'on-screen words are in Roman letters');
 assert.ok(hinglish.every((f,n)=>f.caption!==english[n].caption&&/[ऀ-ॿ]/.test(f.audioHi)));
});
