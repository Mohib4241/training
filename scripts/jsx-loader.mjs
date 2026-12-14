// Lets Node load the .jsx source files (tests, the syntax check, the audio script): node --import ./scripts/jsx-loader.mjs ...
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {transformSync} from 'esbuild';

registerHooks({load(url,context,nextLoad){
 if(!url.startsWith('file:')||!url.split('?')[0].endsWith('.jsx'))return nextLoad(url,context);
 const file=fileURLToPath(url.split('?')[0]);
 return {format:'module',shortCircuit:true,source:transformSync(readFileSync(file,'utf8'),{loader:'jsx',jsx:'automatic',format:'esm',sourcefile:file}).code};
}});
