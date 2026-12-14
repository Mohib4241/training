// Service: the one guide of the app. Machine pages and the page tours (Home, the Hard Services lists) share it, so there is
// one voice, one language choice and one sound setting, and two guides can never speak over each other.
import {mountGuidance} from '../controllers/guidance.jsx';

let guidance=null,node=null,parking=null;
/** The guide, created on first use. Its node waits off the page (hidden) until a page asks for it. */
export function sharedGuide(){
 if(!guidance){
  parking=document.createElement('div');parking.hidden=true;parking.id='guide-parking';document.body.append(parking);
  node=document.createElement('div');node.id='machine-guidance';parking.append(node);guidance=mountGuidance(node);
 }
 return guidance;
}
/** The guide if it exists yet; leaving a page must not create it. */
export const existingGuide=()=>guidance;
/** Puts the guide's node into a page (moved only when needed: re-inserting a node would drop focus and scroll position). */
export function placeGuide(host){sharedGuide();if(node.parentElement!==host)host.prepend(node);}
/** Takes the guide off the page, back to where nothing shows. */
export function parkGuide(){if(node&&node.parentElement!==parking)parking.append(node);}
