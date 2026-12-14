// Controller: gives a page its spoken tour. The page renders an empty host for the guide's controls and calls this hook;
// the tour code is loaded only after the page is on screen, so it is never part of the first load.
import {useEffect,useRef} from 'react';

export function usePageTour(page){
 const host=useRef(null);
 useEffect(()=>{
  let live=true,service=null;
  import('../services/pagetour.service.jsx').then(module=>{if(!live||!host.current)return;service=module;module.showPageTour(page,host.current);});
  return ()=>{live=false;service?.hidePageTour();};
 },[page]);
 return host;
}
