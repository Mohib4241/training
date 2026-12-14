// Small line icons, drawn in code (no image files). They take the colour of the text around them.
const PATHS={
 soft:<><path d="M5 20h14"/><path d="M8 20V9l4-5 4 5v11"/><path d="M10 13h4"/></>,
 hard:<path d="M13 2 5 13h6l-1 9 9-12h-6z"/>,
 voice:<><path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></>,
 check:<><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/></>,
 flow:<><path d="M4 18c4 0 4-12 8-12s4 12 8 12"/><path d="m17 15 3 3-3 3"/></>,
 shield:<><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="M12 9v4M12 16v.5"/></>,
 chart:<><path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-7"/></>
};
export function Icon({name,size=20}){
 return <svg className="lv-icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{PATHS[name]||PATHS.check}</svg>;
}
