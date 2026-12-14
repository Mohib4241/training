// The docs must not drift from the repo: every `npm run X` in them exists, and every path they name exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';

const root=new URL('../',import.meta.url).pathname,read=file=>readFileSync(join(root,file),'utf8');
const pkg=JSON.parse(read('package.json')),DOCS=['README.md','docs/ARCHITECTURE.md','docs/DEVELOPMENT_GUIDELINES.md'];

test('every npm script the docs mention exists in package.json',()=>{
 for(const file of DOCS)for(const [,name] of read(file).matchAll(/npm run ([\w:-]+)/g))assert.ok(pkg.scripts[name],`${file}: npm run ${name}`);
 for(const name of ['check','test','build','dev','serve'])assert.ok(pkg.scripts[name],`script ${name}`);
 assert.ok(read('README.md').includes('npm test'));
});

test('package.json is the Training Academy',()=>{
 assert.equal(pkg.name,'training-academy');
 assert.ok(pkg.engines?.node);
 assert.ok(pkg.version&&pkg.description);
});

test('the folder tree in the README lists real paths',()=>{
 const tree=read('README.md').split('```text')[1].split('```')[0];
 for(const line of tree.split('\n').filter(Boolean)){
  const spec=line.split(/\s{2,}/)[0];
  for(const part of spec.split(',')){
   const path=part.trim().replace(/\/$/,'');
   if(path)assert.ok(existsSync(join(root,path)),`README tree: ${path}`);
  }
 }
});

test('files the docs link to exist',()=>{
 for(const file of DOCS)for(const [,target] of read(file).matchAll(/\]\(((?:docs\/)?[\w./-]+\.md)\)/g))assert.ok(existsSync(join(root,target.startsWith('docs/')&&file.startsWith('docs/')?target.slice(5):target))||existsSync(join(root,target)),`${file} -> ${target}`);
 for(const file of ['THIRD_PARTY_NOTICES.md','render.yaml','.gitignore'])assert.ok(existsSync(join(root,file)),file);
});

test('the docs and notices carry no old name, plaintext password or tool attribution',()=>{
 for(const file of [...DOCS,'THIRD_PARTY_NOTICES.md']){
  const text=read(file);
  assert.ok(!/Learning (Vision|Academy)/.test(text),`${file} old name`);
  assert.ok(!/-Demo#\d{4}/.test(text),`${file} plaintext password`);
  assert.ok(!/Co-Authored-By|Generated with/i.test(text),`${file} attribution`);
 }
});

test('render.yaml and server.mjs carry the same Content-Security-Policy',()=>{
 const csp=text=>/default-src[^"]*?frame-ancestors 'none'/.exec(text)?.[0];
 assert.ok(csp(read('render.yaml')));
 assert.equal(csp(read('render.yaml')),csp(read('server.mjs')));
});

test('the README describes the guide: English and Hinglish, auto start, the tap button and the clips',()=>{
 const readme=read('README.md');
 assert.match(readme,/English or Hinglish/);assert.match(readme,/Auto guide: On\/Off/);assert.match(readme,/Tap to start the guide/);
 assert.match(readme,/no clip, and the browser voice reads them/);assert.match(readme,/make-guide-audio-say\.mjs/);
 assert.doesNotMatch(readme,/in English\.\s*$/m,'the old English-only sentence is gone');
 assert.ok(existsSync(join(root,'scripts/make-guide-audio-say.mjs')));
});
