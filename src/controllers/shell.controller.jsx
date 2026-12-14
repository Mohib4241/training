// Controller: the frame around every page (sidebar open or collapsed, document title, per-page styling hook).
import {useCallback,useEffect,useState,useSyncExternalStore} from 'react';
const NARROW='(max-width:1050px)';
const subscribeNarrow=notify=>{const media=matchMedia(NARROW);media.addEventListener('change',notify);return ()=>media.removeEventListener('change',notify);};
const EQUIPMENT=['module','hardlab','scrubber'],WIDE_NAV=['home'];

/** What makes two routes the same page. */
export const pageKey=route=>JSON.stringify(route);

export function useShell(route,title){
 const narrow=useSyncExternalStore(subscribeNarrow,()=>matchMedia(NARROW).matches,()=>false);
 const [open,setOpen]=useState(false),[collapsed,setCollapsed]=useState(!WIDE_NAV.includes(route.page));
 // every new page starts with the menu closed; the home page shows the full sidebar
 const place=pageKey(route);
 useEffect(()=>{setOpen(false);setCollapsed(!WIDE_NAV.includes(route.page));scrollTo({top:0,behavior:'instant'});},[place]);
 useEffect(()=>{document.title=title?`${title} · Training Academy`:'Training Academy';},[title]);
 useEffect(()=>{document.body.dataset.view=EQUIPMENT.includes(route.page)?'equipment':route.page;},[route]);
 useEffect(()=>{document.body.classList.toggle('nav-open',open);},[open]);
 useEffect(()=>{document.body.classList.toggle('nav-collapsed',collapsed);},[collapsed]);
 useEffect(()=>{if(!narrow)setOpen(false);},[narrow]);
 useEffect(()=>{if(!open)return;const onKey=event=>{if(event.key==='Escape')setOpen(false);};addEventListener('keydown',onKey);return ()=>removeEventListener('keydown',onKey);},[open]);
 return {
  narrow,open,collapsed,
  toggleMenu:useCallback(()=>setOpen(value=>!value),[]),
  closeMenu:useCallback(()=>setOpen(false),[]),
  toggleCollapsed:useCallback(()=>setCollapsed(value=>!value),[]),
  expand:useCallback(()=>setCollapsed(false),[])
 };
}
