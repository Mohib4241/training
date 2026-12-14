import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// The voice guide and the machine text are English only: no Hinglish word, no Devanagari letter, and no Hindi recording
// may remain in the source, the scripts or the audio folder.
const root=fileURLToPath(new URL('..',import.meta.url));
const TEXT=/\.(jsx?|mjs|cjs|css|html|json|py|md)$/;
function* walk(dir){
 for(const name of readdirSync(dir)){
  const path=join(dir,name),info=statSync(path);
  if(info.isDirectory())yield* walk(path);else yield path;
 }
}
const files=folder=>[...walk(join(root,folder))];

test('no Devanagari text or the word Hinglish appears in src/ or scripts/',()=>{
 const found=[];
 for(const path of [...files('src'),...files('scripts')]){
  if(!TEXT.test(path))continue;
  const text=readFileSync(path,'utf8');
  if(/[ऀ-ॿ]/.test(text))found.push(`${path}: Devanagari`);
  if(/hinglish/i.test(text))found.push(`${path}: Hinglish`);
 }
 assert.deepEqual(found,[]);
});

test('only English recordings are shipped, and no language switch is saved',()=>{
 const clips=readdirSync(join(root,'src/assets/audio'));
 assert.ok(clips.length>0);
 assert.deepEqual(clips.filter(name=>!/^en-[0-9a-f]+\.mp3$/.test(name)),[],'every clip is an en- recording');
});

test('the guide ignores a saved language and offers no language selector',async()=>{
 const {guideFrames}=await import('../src/models/guide-content.jsx');
 const guide=await import('../src/models/guide-content.jsx');
 assert.equal('GUIDE_LANGUAGES' in guide,false);
 const frames=guideFrames('guide',{id:'dry-vacuum'});
 assert.ok(frames.length>0&&frames.every(f=>!/[ऀ-ॿ]/.test(f.title+f.caption)&&!('hi' in f)&&!('spokenHi' in f)&&!('audioHi' in f)));
 const source=readFileSync(join(root,'src/controllers/guidance.jsx'),'utf8');
 assert.doesNotMatch(source,/guide-language"|<select/,'no language selector in the guide toolbar');
 assert.doesNotMatch(source,/getItem\('lv-guide-language'\)/,'a saved language is never read');
 assert.doesNotMatch(source,/lv-guide-language/,'no leftover language key is touched on every mount');
 const stale=['src/services/screens.service.jsx','src/views/look/look.css'].map(f=>readFileSync(join(root,f),'utf8')).join('\n');
 assert.doesNotMatch(stale,/a language change|sound and language controls/,'no comment mentions the removed language control');
});
