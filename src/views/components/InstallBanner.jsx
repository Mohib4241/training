// View: the "Install Training Academy" popup, like the one other websites show. It is the same website, installed to the home screen.
import {useEffect,useState} from 'react';
import {useInstall} from '../../controllers/install.controller.jsx';
import {installBanner} from '../../models/install.model.jsx';
import '../styles/install-banner.css';

const KEY='ta-install-dismissed';
const read=()=>{try{return Number(localStorage.getItem(KEY))||0;}catch{return 0;}};

export default function InstallBanner(){
 const state=useInstall(),[ready,setReady]=useState(false),[dismissedAt,setDismissedAt]=useState(read);
 useEffect(()=>{const t=setTimeout(()=>setReady(true),3000);return()=>clearTimeout(t);},[]);
 const view=installBanner({...state,dismissedAt,now:Date.now()});
 if(!ready||!view.show)return null;
 const close=()=>{const now=Date.now();try{localStorage.setItem(KEY,String(now));}catch{}setDismissedAt(now);};
 const go=async()=>{await state.install();close();};
 return <div className="ib" role="dialog" aria-label="Install Training Academy">
  <div className="ib-text"><strong>Install Training Academy</strong>
   {view.mode==='prompt'?<span>Open it from your home screen or desktop, full screen, like an app.</span>
    :<span>In Safari, tap Share, then "Add to Home Screen".</span>}
  </div>
  {view.mode==='prompt'&&<button type="button" className="ib-button" onClick={go}>Install</button>}
  <button type="button" className="ib-later" onClick={close}>Not now</button>
 </div>;
}
