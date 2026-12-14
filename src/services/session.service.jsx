// Service: the current session, kept outside React so any controller can read it, and in sessionStorage so a reload of
// the tab keeps it while closing the tab ends it. Only the username is kept; the role is looked up again on every restore.
// status: 'loading' until the app has looked for a kept session; then 'out' or 'in'.
const KEY='ta-session';
const OUT=Object.freeze({status:'out',user:null,role:null});
let session=Object.freeze({status:'loading',user:null,role:null});
const listeners=new Set();
export const getSession=()=>session;
export const subscribeSession=notify=>{listeners.add(notify);return ()=>listeners.delete(notify);};
export function setSession(next){session=Object.freeze(next?{status:'in',user:next.user,role:next.role}:OUT);listeners.forEach(notify=>notify());}

/** The username kept in this tab, or ''. Storage that throws (blocked) is the same as nothing kept. */
export const readKept=(store=globalThis.sessionStorage)=>{try{return store.getItem(KEY)||'';}catch{return '';}};
export const keep=(name,store=globalThis.sessionStorage)=>{try{if(name)store.setItem(KEY,name);else store.removeItem(KEY);}catch{/* private mode: the session lasts until reload */}};
