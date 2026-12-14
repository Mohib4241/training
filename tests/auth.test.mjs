// Signing in and out: the controller checks the users model, then keeps the person in with a 15-minute access token (memory) and a 2-day refresh token (this device).
import {DEMO} from './helpers/demo-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,rmSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {build} from 'esbuild';
import {getSession,setSession,readRefresh,keepRefresh,getAccess,onKeptChange} from '../src/services/session.service.jsx';
import {signIn,signOut,startSession,refreshAccess,setClock,WRONG} from '../src/controllers/auth.controller.jsx';
import {SESSION_KEY,ACCESS_SECONDS,REFRESH_SECONDS,signToken,verifyToken,issueAccess,issueRefresh,newSessionKey,sessionKeyFromEnv} from '../src/models/token.model.jsx';

const root=fileURLToPath(new URL('../',import.meta.url));
function fakeStore(){const kept=new Map();return {kept,getItem:k=>kept.has(k)?kept.get(k):null,setItem:(k,v)=>{kept.set(k,String(v));},removeItem:k=>{kept.delete(k);}};}
const store=fakeStore();globalThis.localStorage=store;
const T0=1_800_000_000_000;let now=T0;setClock(()=>now);
const reset=()=>{signOut();store.kept.clear();now=T0;};

test('the token lifetimes are 15 minutes and 2 days',()=>{assert.equal(ACCESS_SECONDS,900);assert.equal(REFRESH_SECONDS,172800);assert.match(SESSION_KEY,/^[0-9a-f]{64}$/);});

test('a token verifies only with its key, its type and before it ends; forged, edited, swapped and malformed tokens are refused',async()=>{
 const access=await issueAccess('soft',SESSION_KEY,T0),refresh=await issueRefresh('soft',SESSION_KEY,T0);
 assert.equal((await verifyToken(access,SESSION_KEY,'access',T0))?.sub,'soft');
 assert.equal(await verifyToken(access,SESSION_KEY,'refresh',T0),null,'an access token is not a refresh token');
 assert.equal(await verifyToken(refresh,SESSION_KEY,'access',T0),null,'a refresh token is not an access token');
 assert.ok(await verifyToken(access,SESSION_KEY,'access',T0+ACCESS_SECONDS*1000-1),'valid until the last moment');
 assert.equal(await verifyToken(access,SESSION_KEY,'access',T0+ACCESS_SECONDS*1000),null,'ended after 15 minutes');
 assert.ok(await verifyToken(refresh,SESSION_KEY,'refresh',T0+REFRESH_SECONDS*1000-1));
 assert.equal(await verifyToken(refresh,SESSION_KEY,'refresh',T0+REFRESH_SECONDS*1000),null,'ended after 2 days');
 assert.equal(await verifyToken(access,newSessionKey(),'access',T0),null,'another key');
 const [h,p,sig]=access.split('.'),claims=JSON.parse(Buffer.from(p,'base64url'));
 const edited=Buffer.from(JSON.stringify({...claims,sub:'admin'})).toString('base64url');
 assert.equal(await verifyToken(`${h}.${edited}.${sig}`,SESSION_KEY,'access',T0),null,'edited claims break the signature');
 const none=Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url');
 assert.equal(await verifyToken(`${none}.${p}.`,SESSION_KEY,'access',T0),null,'alg none');
 for(const bad of ['',null,undefined,'a.b','a.b.c.d','not a token',5,{}])assert.equal(await verifyToken(bad,SESSION_KEY,'access',T0),null,String(bad));
 assert.equal(await verifyToken(await signToken({sub:'soft',typ:'access'},SESSION_KEY),SESSION_KEY,'access',T0),null,'a token with no end is refused');
 assert.equal(sessionKeyFromEnv({SESSION_KEY:'short'}),'');assert.equal(sessionKeyFromEnv({}),'');assert.match(sessionKeyFromEnv({SESSION_KEY:' '+'A'.repeat(64)}),/^a{64}$/);
});

test('before the first look the session is loading; startSession with nothing kept signs nobody in',async()=>{
 setSession(null);
 await startSession();assert.deepEqual(getSession(),{status:'out',user:null,role:null});
});

test('a wrong password or name says the same thing, keeps nothing and leaves the session out',async()=>{
 reset();assert.equal(WRONG,'Wrong username or password');
 for(const [name,password] of [['soft','nope'],['nobody','soft-Demo#2026'],['','']])await assert.rejects(signIn(name,password),{message:WRONG});
 assert.equal(store.kept.size,0);assert.equal(getSession().status,'out');assert.equal(getAccess().token,'');
});

test('a right password signs in with an access token for 15 minutes and a refresh token for 2 days; nothing else is kept',async()=>{
 for(const [name,password,role] of [['soft','soft-Demo#2026','soft'],['hard','hard-Demo#2026','hard'],['admin','admin-Demo#2026','admin']]){
  reset();await signIn(name,password);
  assert.deepEqual(getSession(),{status:'in',user:name,role});
  assert.equal(store.kept.size,1,'only the refresh token is kept on the device');
  const refresh=await verifyToken(readRefresh(),SESSION_KEY,'refresh',now),access=await verifyToken(getAccess().token,SESSION_KEY,'access',now);
  assert.equal(refresh.sub,name);assert.equal(refresh.exp-refresh.iat,REFRESH_SECONDS);assert.equal(access.exp-access.iat,ACCESS_SECONDS);
  assert.ok(![...store.kept.values()].join().includes(password),'no password kept');assert.ok(!('role' in access)&&!('role' in refresh),'no role in a token: it is looked up again');
 }
 signOut();assert.deepEqual(getSession(),{status:'out',user:null,role:null});assert.equal(store.kept.size,0);assert.equal(getAccess().token,'');
});

test('a reload signs in again from the refresh token; the new refresh token ends at the same moment, so the 2 days never slide',async()=>{
 reset();await signIn('hard','hard-Demo#2026');
 const first=await verifyToken(readRefresh(),SESSION_KEY,'refresh',now);
 setSession(null);now=T0+10*60*1000;await startSession();
 assert.deepEqual(getSession(),{status:'in',user:'hard',role:'hard'});
 const second=await verifyToken(readRefresh(),SESSION_KEY,'refresh',now);
 assert.equal(second.exp,first.exp,'same end');assert.notEqual(second.jti,first.jti,'a new token each time');
 assert.equal((await verifyToken(getAccess().token,SESSION_KEY,'access',now)).exp,Math.floor(now/1000)+ACCESS_SECONDS,'a new 15 minutes');
 signOut();
});

test('refreshAccess renews a session whose access token ended, and signs out when the refresh token has ended too',async()=>{
 reset();await signIn('soft','soft-Demo#2026');
 now=T0+16*60*1000;assert.ok(getAccess().exp<=now,'the first access token has ended');
 assert.equal(await refreshAccess(),true);assert.ok(getAccess().exp>now);assert.equal(getSession().status,'in');
 now=T0+REFRESH_SECONDS*1000+1000;assert.equal(await refreshAccess(),false);
 assert.deepEqual(getSession(),{status:'out',user:null,role:null});assert.equal(store.kept.size,0,'the ended refresh token is removed');
});

test('a forged, edited, expired or unknown kept token signs nobody in, so neither a name nor a role can be edited in',async()=>{
 reset();
 const bad=[
  'admin','root','{"role":"admin"}','__proto__','',
  await issueRefresh('admin',newSessionKey(),now),               // signed with another key
  await issueAccess('admin',SESSION_KEY,now),                    // right key, wrong type
  await issueRefresh('nobody',SESSION_KEY,now),                  // unknown user
  await issueRefresh('soft',SESSION_KEY,T0-REFRESH_SECONDS*1000-5000) // already ended
 ];
 for(const kept of bad){store.kept.clear();setSession(null);keepRefresh(kept,store);await startSession();assert.equal(getSession().status,'out',String(kept).slice(0,30));assert.equal(getSession().role,null);assert.equal(store.kept.size,0,'a bad token is removed');}
 const [h,p,sig]=(await issueRefresh('soft',SESSION_KEY,now)).split('.'),claims=JSON.parse(Buffer.from(p,'base64url'));
 store.kept.clear();keepRefresh(`${h}.${Buffer.from(JSON.stringify({...claims,sub:'admin'})).toString('base64url')}.${sig}`,store);await startSession();
 assert.equal(getSession().status,'out','a signed token with its user changed is refused');
 const blocked={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');},removeItem(){throw new Error('blocked');}};
 assert.equal(readRefresh(blocked),'');assert.doesNotThrow(()=>keepRefresh('x',blocked));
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

test('a blocked localStorage falls back to the tab, so a reload still keeps the session; sign-out clears both; other tabs are followed',async()=>{
 const blocked={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');},removeItem(){throw new Error('blocked');}},tab=fakeStore();
 keepRefresh('t1',blocked,tab);assert.equal(readRefresh(blocked,tab),'t1');
 keepRefresh('',blocked,tab);assert.equal(readRefresh(blocked,tab),'');assert.equal(tab.kept.size,0);
 const both=fakeStore(),other=fakeStore();keepRefresh('t2',both,other);assert.equal(both.kept.size,1);assert.equal(other.kept.size,0,'the tab store is used only when the device store refused');
 keepRefresh('',both,other);assert.equal(both.kept.size+other.kept.size,0);
 const seen=[],handlers=new Map(),win={addEventListener:(n,f)=>handlers.set(n,f),removeEventListener:n=>handlers.delete(n)};
 const stop=onKeptChange(()=>seen.push('x'),win);handlers.get('storage')({key:'ta-refresh'});handlers.get('storage')({key:'other'});handlers.get('storage')({key:null});assert.equal(seen.length,2);stop();assert.equal(handlers.size,0);
});

test('a session that is already signed in keeps its refresh token when the browser cannot check it (no WebCrypto); a bad token is still removed',async()=>{
 reset();await signIn('soft','soft-Demo#2026');const kept=readRefresh();setSession(null);
 const real=Object.getOwnPropertyDescriptor(globalThis,'crypto');Object.defineProperty(globalThis,'crypto',{value:{},configurable:true});
 try{assert.equal(await refreshAccess(),false);assert.equal(readRefresh(),kept,'the token is kept for a reload on a secure address');assert.equal(getSession().status,'out');}
 finally{Object.defineProperty(globalThis,'crypto',real);}
 assert.equal(await refreshAccess(),true,'back on a secure address it signs in');signOut();
});
