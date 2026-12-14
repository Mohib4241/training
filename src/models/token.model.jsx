// Model: the sign-in tokens. Pure (WebCrypto only). Two signed tokens in the JWT shape (HS256): a short access token (15 minutes)
// and a refresh token (2 days) that is used only to get a new access token. The signing key is the SESSION_KEY setting (64 hex characters).
// Honest limit: this is a demo gate. The key is baked into the public bundle at build time, so anyone who reads the bundle can sign a token.
// Real protection needs a server that holds the key and checks the password; then these same tokens are what it would hand out.
import {fromHex,toHex} from './password.model.jsx';

export const ACCESS_SECONDS=15*60;
export const REFRESH_SECONDS=2*24*60*60;
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=text=>Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const part=value=>b64(enc.encode(JSON.stringify(value)));
const HEADER=part({alg:'HS256',typ:'JWT'});

/** The signing key from the settings, or '' when it is missing or not 64 hex characters. */
export const sessionKeyFromEnv=(env={})=>{const key=String(env.SESSION_KEY??'').trim().toLowerCase();return /^[0-9a-f]{64}$/.test(key)?key:'';};
export const SESSION_KEY=sessionKeyFromEnv(typeof __USERS_ENV__!=='undefined'?__USERS_ENV__:(globalThis.process?.env||{}));
/** A new random key as 64 hex characters (what SESSION_KEY should be). */
export const newSessionKey=()=>toHex(crypto.getRandomValues(new Uint8Array(32)));
const hmacKey=(keyHex,usage)=>crypto.subtle.importKey('raw',fromHex(keyHex),{name:'HMAC',hash:'SHA-256'},false,[usage]);

/** A signed token for `claims` (a plain object). */
export async function signToken(claims,keyHex){
 const body=`${HEADER}.${part(claims)}`;
 return `${body}.${b64(new Uint8Array(await crypto.subtle.sign('HMAC',await hmacKey(keyHex,'sign'),enc.encode(body))))}`;
}
/**
 * The claims of a token that was signed with this key, is of this type ('access' or 'refresh') and has not expired at `now` (ms); otherwise null.
 * It never throws for a bad token. The algorithm is fixed to HS256 (a token that names another one is refused).
 */
export async function verifyToken(token,keyHex,type,now=Date.now()){
 try{
  const [h,p,s,extra]=String(token??'').split('.');
  if(!h||!p||!s||extra!==undefined||h!==HEADER)return null;
  const ok=await crypto.subtle.verify('HMAC',await hmacKey(keyHex,'verify'),unb64(s),enc.encode(`${h}.${p}`));
  if(!ok)return null;
  const claims=JSON.parse(dec.decode(unb64(p)));
  if(!claims||claims.typ!==type||typeof claims.sub!=='string'||!Number.isFinite(claims.exp)||claims.exp*1000<=now)return null;
  return claims;
 }catch{return null;}
}
const jti=()=>toHex(crypto.getRandomValues(new Uint8Array(8)));
/** A fresh access token (15 minutes) for a user. */
export const issueAccess=(user,keyHex,now=Date.now())=>signToken({sub:user,typ:'access',iat:Math.floor(now/1000),exp:Math.floor(now/1000)+ACCESS_SECONDS,jti:jti()},keyHex);
/** A refresh token. `exp` (seconds) is given when a refresh token is replaced, so the 2 days run from the sign-in and never slide. */
export const issueRefresh=(user,keyHex,now=Date.now(),exp=Math.floor(now/1000)+REFRESH_SECONDS)=>signToken({sub:user,typ:'refresh',iat:Math.floor(now/1000),exp,jti:jti()},keyHex);
