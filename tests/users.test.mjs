// The three hard-coded accounts: hashes verify, plaintext is nowhere in the code, and the roles map to the right sections.
// The passwords below are the owner's demo values for this app; they may appear in tests only.
import {DEMO} from './helpers/demo-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {USERS,findUser,roleOf,verifyLogin,usersFromEnv,signInReady} from '../src/models/users.model.jsx';
import {hashPassword,constantTimeEqual,newSalt,fromHex,toHex,ITERATIONS} from '../src/models/password.model.jsx';
import {makeAccess} from '../src/models/access.model.jsx';

const root=fileURLToPath(new URL('../',import.meta.url));
const files=dir=>readdirSync(dir).flatMap(name=>{if(['node_modules','dist','.git','tmp'].includes(name))return [];const path=join(dir,name);return statSync(path).isDirectory()?files(path):[path];});

test('each account verifies with its own password and with nothing else',async()=>{
 for(const [name,password] of Object.entries(DEMO)){
  assert.equal((await verifyLogin(name,password))?.username,name,`${name} signs in`);
  for(const wrong of ['',password.toLowerCase(),password+' ',' '+password,password.slice(0,-1),'wrong',...Object.values(DEMO).filter(p=>p!==password)])assert.equal(await verifyLogin(name,wrong),null,`${name} refuses ${JSON.stringify(wrong)}`);
 }
 // the name is trimmed and case-insensitive; the password is exact
 assert.equal((await verifyLogin('  ADMIN ',DEMO.admin))?.role,'admin');
 for(const [name,password] of [['nobody',DEMO.soft],['',DEMO.soft],[undefined,DEMO.soft],[null,null],['__proto__','x'],['constructor','x'],['soft',undefined],['soft',null]])assert.equal(await verifyLogin(name,password),null,String(name));
});

test('the hashes are salted PBKDF2-SHA256: per-user salt, enough rounds, hex, and the hash matches a fresh computation',async()=>{
 assert.ok(ITERATIONS>=150000);assert.equal(USERS.length,3);
 assert.equal(new Set(USERS.map(u=>u.salt)).size,3,'a different salt for each user');assert.equal(new Set(USERS.map(u=>u.hash)).size,3);
 for(const user of USERS){
  assert.match(user.salt,/^[0-9a-f]{32}$/);assert.match(user.hash,/^[0-9a-f]{64}$/);assert.ok(user.iterations>=150000,user.username);
  assert.deepEqual(Object.keys(user).sort(),['hash','iterations','role','salt','username'],'no plaintext field');
  assert.equal(await hashPassword(DEMO[user.username],user.salt,user.iterations),user.hash);
 }
 // the same password with another salt gives another hash; the random salt is 16 bytes
 assert.notEqual(await hashPassword(DEMO.soft,USERS[1].salt),USERS[0].hash);
 assert.match(newSalt(),/^[0-9a-f]{32}$/);assert.notEqual(newSalt(),newSalt());
 assert.ok(Object.isFrozen(USERS)&&USERS.every(Object.isFrozen),'the table cannot be edited at run time');
});

test('constantTimeEqual: equal strings, different strings, different lengths, and non-strings',()=>{
 assert.equal(constantTimeEqual('abcd','abcd'),true);assert.equal(constantTimeEqual('',''),true);
 assert.equal(constantTimeEqual('abcd','abce'),false);assert.equal(constantTimeEqual('abcd','abc'),false);assert.equal(constantTimeEqual('abc','abcd'),false);
 assert.equal(constantTimeEqual('','a'),false);assert.equal(constantTimeEqual(undefined,'undefined'),true,'values are compared as text');assert.equal(constantTimeEqual(null,undefined),false);
 // it reads the whole longer string: a difference in the last place is found, whatever comes first
 const a='f'.repeat(64),b='f'.repeat(63)+'0';assert.equal(constantTimeEqual(a,b),false);
 assert.match(readFileSync(join(root,'src/models/password.model.jsx'),'utf8'),/for\(let i=0;i<n;i\+\+\)diff\|=/,'one loop over the full length, no early return');
 assert.throws(()=>fromHex('xyz'),TypeError);assert.throws(()=>fromHex('abc'),TypeError);assert.equal(toHex(fromHex('00ff10')),'00ff10');
});

test('the three roles map to the right sections: soft to Soft Services, hard to Hard Services, admin to both',()=>{
 assert.deepEqual(USERS.map(u=>[u.username,u.role]),[['soft','soft'],['hard','hard'],['admin','admin']]);
 assert.equal(roleOf('soft'),'soft');assert.equal(roleOf('HARD'),'hard');assert.equal(roleOf('admin'),'admin');
 for(const name of ['','root','soft2','__proto__',undefined,null])assert.equal(roleOf(name),null,String(name));assert.equal(findUser('nope'),null);
 const can=(name,item)=>makeAccess(roleOf(name)).can(item);
 assert.deepEqual(['soft','hard'].map(s=>can('soft',s)),[true,false]);assert.deepEqual(['soft','hard'].map(s=>can('hard',s)),[false,true]);assert.deepEqual(['soft','hard'].map(s=>can('admin',s)),[true,true]);
});

test('no plaintext password is anywhere in the code, the scripts or the readme; only the tests hold the demo values',()=>{
 const where=[...files(join(root,'src')),...files(join(root,'scripts')),...['README.md','THIRD_PARTY_NOTICES.md','build.mjs','server.mjs','render.yaml','package.json'].map(f=>join(root,f))];
 assert.ok(where.length>100);
 // each value is also checked in parts, so a hint such as "<name>-Demo" or the year suffix cannot hide in a comment
 const needles=[...Object.values(DEMO),...Object.keys(DEMO).map(n=>`${n}-Demo`),'-Demo#','Demo#2026'];
 for(const file of where){
  const body=readFileSync(file,'utf8');
  for(const needle of needles)assert.ok(!body.includes(needle),`${relative(root,file)} contains "${needle}"`);
 }
 assert.doesNotMatch(readFileSync(join(root,'scripts/hash-password.mjs'),'utf8'),/Demo/);
});

test('no Supabase, backend or network sign-in is left: the sign-in code makes no request',()=>{
 for(const file of files(join(root,'src')).filter(f=>/\.(jsx|js)$/.test(f))){
  const body=readFileSync(file,'utf8'),name=relative(root,file);
  assert.doesNotMatch(body,/supabase|role_access|sb_publishable/i,name);
  if(/(users|password|token)\.model|auth\.controller|session\.service/.test(name))assert.doesNotMatch(body,/\bfetch\(|XMLHttpRequest|WebSocket/,`${name} makes no request`);
  if(/(users|password|token)\.model|auth\.controller/.test(name))assert.doesNotMatch(body,/localStorage|sessionStorage/,`${name} does not touch storage (only the session service keeps the refresh token)`);
  if(/session\.service/.test(name))assert.doesNotMatch(body,/sessionStorage|setItem\([^)]*access/,'the access token stays in memory');
 }
});

test('the accounts come from settings: a missing or malformed pair leaves that account out, and nothing is read from the code',()=>{
 assert.equal(signInReady,true);
 const ok={SOFT_SALT:'a'.repeat(32),SOFT_HASH:'b'.repeat(64),HARD_SALT:'c'.repeat(32),HARD_HASH:'d'.repeat(64),ADMIN_SALT:'e'.repeat(32),ADMIN_HASH:'f'.repeat(64)};
 assert.deepEqual(usersFromEnv(ok).map(u=>u.username),['soft','hard','admin']);
 assert.deepEqual(usersFromEnv({}).map(u=>u.username),[]);
 assert.deepEqual(usersFromEnv({...ok,HARD_HASH:'short'}).map(u=>u.username),['soft','admin'],'a bad hash drops only that account');
 assert.deepEqual(usersFromEnv({...ok,ADMIN_SALT:''}).map(u=>u.username),['soft','hard']);
 assert.equal(usersFromEnv({...ok,SOFT_SALT:' '+'A'.repeat(32)+' '})[0].salt,'a'.repeat(32),'trimmed and lower-cased');
 const src=readFileSync(join(root,'src/models/users.model.jsx'),'utf8');
 assert.doesNotMatch(src,/[0-9a-f]{32}/,'no salt or hash in the model');
 assert.match(readFileSync(join(root,'.gitignore'),'utf8'),/^\.env$/m,'.env is git-ignored');
 assert.match(readFileSync(join(root,'.env.example'),'utf8'),/^ADMIN_HASH=$/m,'the example has empty values only');
});
