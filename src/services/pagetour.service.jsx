// Service: the spoken tour of a page that is not a machine (Home, the Hard Services lists). It borrows the shared guide,
// gives it the page's elements to highlight, and lets it start by itself once the page has been painted.
import {sharedGuide,existingGuide,placeGuide,parkGuide} from './guide.service.jsx';
import {enterVisit,leaveVisit,whenPresent} from '../controllers/autoguide.jsx';

// which tour a page has, what kind of page it counts as, and the elements the ring goes around (found when the step is reached)
export const PAGES={
 home:{kind:'home',tour:'home',targets:{
  hero:'.tr-hero',console:'[data-guide=home-console]',open:'[data-guide=home-open]',practise:'[data-guide=home-practise]',facts:'[data-guide=home-facts]',
  flow:'[data-guide=home-flow]',tools:'[data-guide=home-tools]',sections:'[data-guide=home-sections]',menu:'#library'}},
 catalogue:{kind:'index',tour:'catalogue',targets:{title:'[data-guide=index-title]',cards:'[data-guide=index-cards]',open:'[data-guide=index-open]'}},
 'hard-checklist':{kind:'index',tour:'hard-checklist',targets:{title:'[data-guide=index-title]',cards:'[data-guide=index-cards]',open:'[data-guide=index-open]'}}
};
export const PAGE_TOUR_PAGES=Object.keys(PAGES);

/** Elements are looked up each time they are asked for: the page may repaint between steps. */
export function targetsFor(page){
 const targets={};
 for(const [name,selector] of Object.entries(PAGES[page].targets))Object.defineProperty(targets,name,{enumerable:true,get:()=>{const element=document.querySelector(selector),box=element?.getBoundingClientRect();return box&&box.width>0&&box.right>0&&box.left<innerWidth?element:null;}});
 Object.defineProperty(targets,'canvas',{enumerable:true,get:()=>document.querySelector('main h1')||document.getElementById('main')});
 return targets;
}

export function showPageTour(page,host){
 const config=PAGES[page];if(!config||!host)return;
 const guide=sharedGuide();placeGuide(host);
 enterVisit(`page:${page}`);
 // ready: the fonts are in and the page has been painted, and the first element of the tour exists
 const first=Object.values(config.targets)[0],painted=new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const fonts=Promise.race([document.fonts?.ready??Promise.resolve(),new Promise(resolve=>setTimeout(resolve,1200))]);
 guide.setMachine({id:page,parts:[],pageTour:config.tour},{
  kind:config.kind,autoGuide:true,dock:true,focused:true,toolbarHost:host,targets:targetsFor(page),
  ready:Promise.all([fonts,painted,whenPresent(()=>document.querySelector(first),3000)])
 });
}
export function hidePageTour(){existingGuide()?.setMachine(null);leaveVisit();parkGuide();}
