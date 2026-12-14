// Signing in and out: the controller checks the users model, keeps only the username in the tab, and looks the role up again on a reload.
import {DEMO} from './helpers/demo-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,rmSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {build} from 'esbuild';
import {getSession,setSession,readKept,keep} from '../src/services/session.service.jsx';
import {signIn,signOut,startSession,WRONG} from '../src/controllers/auth.controller.jsx';

const root=fileURLToPath(new URL('../',import.meta.url));
function fakeStore(){const kept=new Map();return {kept,getItem:k=>kept.has(k)?kept.get(k):null,setItem:(k,v)=>{kept.set(k,String(v));},removeItem:k=>{kept.delete(k);}};}
const reset=store=>{store.kept.clear();setSession(null);};
const store=fakeStore();globalThis.sessionStorage=store;

test('before the first look the session is loading; startSession with nothing kept signs nobody in',()=>{
 assert.equal(getSession().status,'loading');startSession();assert.deepEqual(getSession(),{status:'out',user:null,role:null});
});

test('a wrong password or name says the same thing, keeps nothing and leaves the session out',async()=>{
 assert.equal(WRONG,'Wrong username or password');
 for(const [name,password] of [['soft','nope'],['nobody','soft-Demo#2026'],['','']])await assert.rejects(signIn(name,password),{message:WRONG});
 assert.equal(store.kept.size,0);assert.equal(getSession().status,'out');
});

test('a right password signs in, keeps only the username in the tab, and the role comes from the model',async()=>{
 for(const [name,password,role] of [['soft','soft-Demo#2026','soft'],['hard','hard-Demo#2026','hard'],['admin','admin-Demo#2026','admin']]){
  reset(store);await signIn(name,password);
  assert.deepEqual(getSession(),{status:'in',user:name,role});
  assert.deepEqual([...store.kept.values()],[name],'only the username is kept, never the password or the role');
 }
 signOut();assert.deepEqual(getSession(),{status:'out',user:null,role:null});assert.equal(store.kept.size,0);
});

test('a reload picks the session up again; a tampered or unknown kept name is dropped, so a role cannot be edited in',async()=>{
 reset(store);await signIn('hard','hard-Demo#2026');setSession(null);startSession();assert.deepEqual(getSession(),{status:'in',user:'hard',role:'hard'});
 for(const kept of ['root','admin2','{"role":"admin"}','__proto__','']){reset(store);keep(kept,store);startSession();assert.equal(getSession().status,'out',JSON.stringify(kept));assert.equal(getSession().role,null);assert.equal(store.kept.size,0,'the bad value is cleared');}
 const blocked={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');},removeItem(){throw new Error('blocked');}};
 assert.equal(readKept(blocked),'');assert.doesNotThrow(()=>keep('soft',blocked));
});

test('the sign-in page: a username and a password, an error line, and no role hint or plaintext',async()=>{
 const dir=join(root,'tmp/auth-page-test');mkdirSync(dir,{recursive:true});
 try{
  const outfile=join(dir,'login.mjs');
  await build({stdin:{contents:`import {createElement as h} from 'react';import {renderToStaticMarkup} from 'react-dom/server';import LoginPage from './views/pages/LoginPage.jsx';export const login=()=>renderToStaticMarkup(h(LoginPage));`,resolveDir:join(root,'src'),loader:'js'},outfile,bundle:true,platform:'node',format:'esm',jsx:'automatic',packages:'external',logLevel:'silent'});
  const html=(await import(pathToFileURL(outfile).href)).login(),count=word=>html.split(word).length-1;
  assert.match(html,/^<main class="lv-login">/);assert.equal(count('<h1'),1);assert.equal(count('<form'),1);assert.equal(count('<input'),2);
  const tag=id=>new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(html)?.[0]||'';
  assert.match(tag('login-username'),/name="username"/);assert.match(tag('login-username'),/type="text"/);assert.match(tag('login-username'),/autoComplete="username"/i);assert.match(tag('login-username'),/required/);
  assert.match(tag('login-password'),/type="password"/);assert.match(tag('login-password'),/autoComplete="current-password"/i);assert.doesNotMatch(tag('login-password'),/value=/);
  assert.ok(html.includes('<label for="login-username">Username</label>')&&html.includes('<label for="login-password">Password</label>'));
  assert.doesNotMatch(html,/role="alert"/,'no error before a try');
  assert.doesNotMatch(html,/Demo|soft-|hard-|admin|Soft Services|Hard Services|role|Robot|Saudi/i,'no account, role or password hint on the page');
  assert.doesNotMatch(html,/<img\b|<video\b|<picture\b|<svg\b|\sstyle="|<canvas/i);
  assert.doesNotMatch(html,/lv-brand|lv-skyline|<aside|Better buildings|lv-lead/,'the page is the sign-in form and nothing else');assert.equal(count('<p'),1,'one name line above the title; no other text before the error');
  const src=readFileSync(join(root,'src/views/pages/LoginPage.jsx'),'utf8');
  assert.match(src,/\{error&&<p className="lv-error" role="alert">\{error\}<\/p>\}/,'a failed sign-in is announced');
  assert.match(src,/problem\.message/,'the error text comes from the controller');
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('the app root is gated: nobody sees a page before signing in, and each page is checked against the role',()=>{
 const app=readFileSync(join(root,'src/App.jsx'),'utf8');
 assert.match(app,/session\.status==='in'/);assert.match(app,/session\.status==='out'\?<LoginPage\/>:LOADING/,'loading shows no page');
 assert.match(app,/canOpen\(access,route\)/);assert.match(app,/NoAccessPage/);
 assert.doesNotMatch(app,/admin|robots|get-app/i);
});
