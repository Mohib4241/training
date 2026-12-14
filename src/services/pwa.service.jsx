// Service: registering the (do-nothing) service worker is what lets the browser offer "Install app".
// Embedded app browsers (Electron-based desktop apps) refuse every service-worker script, even a valid one, and the
// browser prints "An unknown error occurred when fetching the script." in the console for each attempt, caught or not.
// They cannot install a web app anyway, so registration is skipped there.
export const refusesServiceWorkers=ua=>/\b(Electron|Claude)\//.test(ua||'');
export function registerInstallSupport(){
 listenForInstall();
 if('serviceWorker' in navigator&&!refusesServiceWorkers(navigator.userAgent))addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
}

// The install button: the browser offers "beforeinstallprompt" once; the page keeps it and shows it when the person asks.
const UNKNOWN={canPrompt:false,installed:false};
let deferred=null,snapshot=UNKNOWN,listening=false,installedNow=false;
const listeners=new Set();
/** Opened from the home screen: the display mode, or Safari's own flag. */
export const isStandalone=(win=globalThis)=>Boolean(win.matchMedia?.('(display-mode: standalone)')?.matches||win.navigator?.standalone===true);
function refresh(){
 const next={canPrompt:Boolean(deferred),installed:installedNow||isStandalone()};
 if(next.canPrompt!==snapshot.canPrompt||next.installed!==snapshot.installed){snapshot=next;listeners.forEach(fn=>fn());}
}
export function listenForInstall(win=globalThis){
 if(listening||typeof win.addEventListener!=='function')return;
 listening=true;
 win.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferred=event;refresh();});
 win.addEventListener('appinstalled',()=>{deferred=null;installedNow=true;snapshot={...snapshot,canPrompt:false,installed:true};listeners.forEach(fn=>fn());});
 refresh();
}
export const subscribeInstall=fn=>{listeners.add(fn);return()=>listeners.delete(fn);};
export const getInstallSnapshot=()=>snapshot;
export const getServerInstallSnapshot=()=>UNKNOWN;
/** Shows the browser's install dialog. Resolves {outcome:'accepted'|'dismissed'|'unavailable'}; never throws. */
export async function promptInstall(){
 const event=deferred;
 if(!event)return {outcome:'unavailable'};
 deferred=null;refresh();
 try{await event.prompt();const choice=await event.userChoice;return {outcome:choice?.outcome==='accepted'?'accepted':'dismissed'};}
 catch{return {outcome:'unavailable'};}
}
