// Records the missing Hinglish clips with the Hindi voice built into macOS ("Lekha"), then makes small mono mp3 files.
// No download and no package: only the `say` and `ffmpeg` programs. Run from the repository root:
//   node --import ./scripts/jsx-loader.mjs scripts/make-guide-audio-say.mjs
// Every Hinglish line of the guide (see guide-clip-sources.mjs) that has no src/assets/audio/<key>.mp3 is recorded;
// a clip that already exists is kept. Delete a file to record it again. English lines have no clip: the browser voice reads them.
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {clipSources} from '../src/services/guide-audio.jsx';

const out=fileURLToPath(new URL('../src/assets/audio/',import.meta.url)),work=mkdtempSync(join(tmpdir(),'guide-say-'));
mkdirSync(out,{recursive:true});
let made=0,kept=0;
try{
 for(const clip of clipSources().filter(c=>c.language==='hinglish')){
  const target=join(out,`${clip.key}.mp3`);
  if(existsSync(target)){kept++;continue;}
  const aiff=join(work,`${clip.key}.aiff`);
  execFileSync('say',['-v','Lekha','-r','165','-o',aiff,clip.text]);
  execFileSync('ffmpeg',['-v','error','-y','-i',aiff,'-ac','1','-ar','24000','-codec:a','libmp3lame','-b:a','40k',target]);
  made++;console.log(clip.key,`${Math.round(statSync(target).size/1024)} KB`,clip.text.slice(0,40));
 }
}finally{rmSync(work,{recursive:true,force:true});}
console.log(`recorded ${made}, kept ${kept}`);
