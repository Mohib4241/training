import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PALETTE} from '../src/views/equipment/palette.jsx';
const read=f=>readFileSync(new URL('../src/views/sim3d/'+f,import.meta.url),'utf8');
const OLD_TEAL=['#0a8f9c','#087e83','#12504f','#12343e','#173d45','#46e3e8','#3de0ff','#0b6f7a','#5fd8ea','#8fd8ff','#3b6c88'];
test('practice scenes take their colours from the shared machine palette',()=>{
 for(const file of ['models.jsx','stage.jsx','tiles.jsx']){
  const text=read(file);
  assert.match(text,/equipment\/palette\.jsx/,file+' imports the palette');
  for(const hex of OLD_TEAL)assert.ok(!text.toLowerCase().includes(hex),file+' has no old teal '+hex);
 }
 const models=read('models.jsx');
 for(const old of ['#2f4f58','#2d444c','#ee8c45','#e4892f','#3f7d62'])assert.ok(!models.includes(old),'old colour gone: '+old);
 for(const role of ['body','wearPart','rubber','cleanWater','danger'])assert.ok(models.includes('P.'+role),'uses role '+role);
 assert.ok(PALETTE.floor&&read('stage.jsx').includes('P.selected'));
});
test('the scrubber page starts with the turntable off',()=>{
 const text=readFileSync(new URL('../src/views/equipment/scrubber.jsx',import.meta.url),'utf8');
 assert.match(text,/autoRotate=false/);
 assert.match(text,/focusDim:Boolean\(state\.focusDim\)/);
});
