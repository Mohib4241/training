// Service: the current session, kept outside React so any controller can read it. Two tokens carry it (see token.model.jsx):
// the access token (15 minutes) lives in memory only; the refresh token (2 days) is kept in localStorage so a reload or a new tab can sign in again.
// The role is never kept: it is looked up again from the username in the verified token.
// status: 'loading' until the app has looked for a kept session; then 'out' or 'in'.
const KEY='ta-refresh';
const OUT=Object.freeze({status:'out',user:null,role:null});
let session=Object.freeze({status:'loading',user:null,role:null}),access={token:'',exp:0};
const listeners=new Set();
export const getSession=()=>session;
export const subscribeSession=notify=>{listeners.add(notify);return ()=>listeners.delete(notify);};
export function setSession(next){session=Object.freeze(next?{status:'in',user:next.user,role:next.role}:OUT);if(!next)access={token:'',exp:0};listeners.forEach(notify=>notify());}
/** The access token now in use and when it ends (ms), for whatever asks a server for data later. Empty when signed out. */
export const getAccess=()=>access;
export const setAccess=(token,expSeconds)=>{access={token,exp:expSeconds*1000};};

/**
 * The refresh token kept on this device, or ''. It lives in localStorage (so it survives a reload and a new tab); when that is blocked
 * (some private modes) the tab's sessionStorage holds it instead, so a reload still keeps the person signed in.
 */
export const readRefresh=(store=globalThis.localStorage,backup=globalThis.sessionStorage)=>{
 for(const where of [store,backup]){try{const token=where.getItem(KEY);if(token)return token;}catch{/* blocked: try the next place */}}
 return '';
};
export const keepRefresh=(token,store=globalThis.localStorage,backup=globalThis.sessionStorage)=>{
 let kept=false;
 try{if(token)store.setItem(KEY,token);else store.removeItem(KEY);kept=true;}catch{/* blocked */}
 // always clear both places on sign-out; fall back to the tab's storage only when the device storage refused the token
 try{if(token&&!kept)backup.setItem(KEY,token);else backup.removeItem(KEY);}catch{/* nothing can be kept: the session lasts until reload */}
};
/** Calls `fn` when another tab signs in or out (the refresh token changed or went). Returns the stop function. */
export function onKeptChange(fn,win=globalThis){
 if(typeof win.addEventListener!=='function')return ()=>{};
 const handler=event=>{if(event.key===KEY||event.key===null)fn();};
 win.addEventListener('storage',handler);return ()=>win.removeEventListener('storage',handler);
}
