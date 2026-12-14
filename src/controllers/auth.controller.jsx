// Controller: signing in and out against the users model, and keeping the session alive with an access token (15 minutes) and a refresh token (2 days).
// No network: a demo gate, not real security (see token.model.jsx and the README).
import {useSyncExternalStore} from 'react';
import {getSession,setSession,subscribeSession,readRefresh,keepRefresh,getAccess,setAccess,onKeptChange} from '../services/session.service.jsx';
import {verifyLogin,roleOf,signInReady} from '../models/users.model.jsx';
import {SESSION_KEY,issueAccess,issueRefresh,verifyToken} from '../models/token.model.jsx';

export const WRONG='Wrong username or password';
/** The new access token is asked for this long before the old one ends. */
export const REFRESH_AHEAD_MS=30*1000;
/** {status:'loading'|'out'|'in', user, role}; it changes when the person signs in or out. */
export const useSession=()=>useSyncExternalStore(subscribeSession,getSession,getSession);

let timer=null,watching=false;
const clock={now:()=>Date.now()};
export const setClock=now=>{clock.now=now;};
const stopTimer=()=>{if(timer){clearTimeout(timer);timer=null;}};
function schedule(){
 stopTimer();
 const wait=Math.max(1000,getAccess().exp-clock.now()-REFRESH_AHEAD_MS);
 timer=setTimeout(()=>{refreshAccess();},wait);timer.unref?.();
}
const begin=async(user,role,refreshExp)=>{
 const now=clock.now(),access=await issueAccess(user,SESSION_KEY,now),claims=await verifyToken(access,SESSION_KEY,'access',now);
 setAccess(access,claims.exp);
 keepRefresh(await issueRefresh(user,SESSION_KEY,now,refreshExp));
 setSession({user,role});schedule();
};
/**
 * Trades the kept refresh token for a new access token (and a new refresh token that ends at the same moment, so 2 days from sign-in is final).
 * Signs out only when the refresh token is definitely bad: missing, forged, expired or naming an unknown user. When the browser cannot check it at all
 * (no WebCrypto, e.g. an http address that is not localhost) the token is kept, so a reload on the right address still signs in. Returns true when the session goes on.
 */
export async function refreshAccess(){
 const kept=readRefresh();
 if(kept&&SESSION_KEY&&!globalThis.crypto?.subtle){setSession(null);return false;}
 const claims=SESSION_KEY?await verifyToken(kept,SESSION_KEY,'refresh',clock.now()):null,role=claims?roleOf(claims.sub):null;
 if(!claims||!role){signOut();return false;}
 try{await begin(claims.sub,role,claims.exp);}catch{setSession(null);return false;}
 return true;
}
let following=false;
/** Run once when the app starts: a kept refresh token signs the person back in, or the sign-in page shows. Also renews a session that slept past its 15 minutes, and follows a sign-in or sign-out made in another tab. */
export async function startSession(){
 if(!watching&&typeof document!=='undefined'){watching=true;document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&getSession().status==='in'&&getAccess().exp<=clock.now())refreshAccess();});}
 if(!following){following=true;onKeptChange(()=>{if(readRefresh()){if(getSession().status!=='in')refreshAccess();}else if(getSession().status==='in'){stopTimer();setSession(null);}});}
 if(!readRefresh()){setSession(null);return;}
 await refreshAccess();
}
/** Throws an Error whose message can be shown to the person. */
export async function signIn(username,password){
 if(!signInReady||!SESSION_KEY)throw new Error('Sign-in is not set up yet: the account settings are missing');
 // WebCrypto exists only on https or localhost; say so instead of a raw error
 const found=await verifyLogin(username,password).catch(()=>{throw new Error('Sign-in needs a secure (https) connection');});
 if(!found)throw new Error(WRONG);
 await begin(found.username,found.role);
}
export function signOut(){stopTimer();keepRefresh('');setSession(null);}
