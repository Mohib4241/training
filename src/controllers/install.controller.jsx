// Controller: the page's view of the install state (browser prompt, installed) and the install button.
import {useCallback,useState,useSyncExternalStore} from 'react';
import {subscribeInstall,getInstallSnapshot,getServerInstallSnapshot,promptInstall} from '../services/pwa.service.jsx';
import {detectPlatform} from '../models/install.model.jsx';

export function useInstall(){
 const snap=useSyncExternalStore(subscribeInstall,getInstallSnapshot,getServerInstallSnapshot),[result,setResult]=useState('');
 const install=useCallback(async()=>{
  const {outcome}=await promptInstall();
  setResult(outcome==='accepted'?'Installing Learning Academy. It will appear with your apps.':outcome==='dismissed'?'Install cancelled. To install later, use your browser menu and look for "Install" or "Add to Home screen".':'Install is not available in this browser. Use your browser menu and look for "Install" or "Add to Home screen".');
 },[]);
 const nav=typeof navigator==='undefined'?{}:navigator;
 return {...snap,platform:detectPlatform(nav.userAgent,nav.maxTouchPoints),install,result};
}
