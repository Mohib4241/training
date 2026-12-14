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

/** The refresh token kept on this device, or ''. Storage that throws (blocked) is the same as nothing kept. */
export const readRefresh=(store=globalThis.localStorage)=>{try{return store.getItem(KEY)||'';}catch{return '';}};
export const keepRefresh=(token,store=globalThis.localStorage)=>{try{if(token)store.setItem(KEY,token);else store.removeItem(KEY);}catch{/* private mode: the session lasts until reload */}};
