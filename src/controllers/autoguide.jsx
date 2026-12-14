// Controller: when the guide starts by itself. Small and free of the browser, so the rules can be tested.
// A page "visit" begins when a person arrives on a page (the address changes to it) and ends when they leave. The guide
// starts on its own once per visit, shortly after the page is ready, and never against the person's wishes.
export const AUTO_KEY='lv-auto-guide';
/** How long after the page is ready the guide begins (long enough to see the page first, short enough to feel automatic). */
export const AUTO_DELAY_MS=750;
/** The pages that have a guide: a machine, its maintenance checklist, the home page and the two index pages. */
export const AUTO_KINDS=['home','machine','maintenance','index'];
export const AUTO_LANGUAGES=['english','hinglish'];

/** Auto guide is on unless a person turned it off. */
export const autoGuidePreference=storage=>{try{return storage?.getItem(AUTO_KEY)!=='off';}catch{return true;}};
export function saveAutoGuidePreference(storage,on){try{storage?.setItem(AUTO_KEY,on?'on':'off');}catch{/* private mode: the choice lasts until the page closes */}return Boolean(on);}

/**
 * Should the guide start now? Returns {start, reason}; the reason says why not, in a short fixed word.
 * Order matters: a person's own choices come first, then the browser's.
 */
export function decideAutoStart({kind,language,reducedMotion=false,hidden=false,alreadyStarted=false,enabled=true,touched=false}={}){
 if(!AUTO_KINDS.includes(kind))return {start:false,reason:'no-guide'};
 if(!AUTO_LANGUAGES.includes(language))return {start:false,reason:'language'};
 if(!enabled)return {start:false,reason:'off'};
 if(alreadyStarted)return {start:false,reason:'already'};
 if(touched)return {start:false,reason:'touched'};
 if(reducedMotion)return {start:false,reason:'reduced-motion'};
 if(hidden)return {start:false,reason:'hidden'};
 return {start:true,reason:'ok'};
}

/** What counts as the same visit: moving between a machine's explore and experiment views is one visit; a checklist is another. */
export function visitKey(route){
 const {page,machine,view,checklist}=route||{};
 if(page==='hardlab')return `hardlab:${machine}:${view==='maintenance'?`maintenance:${checklist??0}`:'machine'}`;
 if(page==='scrubber')return `scrubber:${view==='maintenance'?'maintenance':'machine'}`;
 return `${page}:${machine??''}`;
}

let current=null;
/** Arriving on a page: a new key starts a new visit; the same key (a repaint) keeps the one already running. */
export function enterVisit(key){if(!current||current.key!==key)current={key,started:false,touched:false};return current;}
export function leaveVisit(){current=null;}
export const currentVisit=()=>current;
/** Any press, tap or key on the page is the person using it themselves: the guide then stays out of the way for this visit. */
export function markTouched(){if(current)current.touched=true;}

/** Resolves when check() is true, or after the longest wait: the page's own parts load on their own time. */
export function whenPresent(check,longest=4000,step=120){
 return new Promise(resolve=>{const start=Date.now(),tick=()=>{let found=false;try{found=Boolean(check());}catch{/* not there yet */}if(found||Date.now()-start>=longest)resolve();else setTimeout(tick,step);};tick();});
}
