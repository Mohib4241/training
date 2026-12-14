import {openCleaningPractice} from '../../controllers/intent.controller.jsx';
import {TRACKS} from '../../models/catalogue.model.jsx';
import {visibleTracks,canOpen,ROLE_LABELS} from '../../models/access.model.jsx';
import {navigate} from '../../controllers/router.controller.jsx';
import {useAccess} from '../../controllers/access.controller.jsx';
import {useSession} from '../../controllers/auth.controller.jsx';
import {Icon} from '../components/Icon.jsx';

const MACHINE={page:'module',machine:'dry-vacuum'},PRACTICE={page:'soft-checklist',machine:'dry-vacuum'},HARD={page:'catalogue'},HARD_PRACTICE={page:'hard-checklist'};
const jump=id=>{const target=document.getElementById(id);if(!target)return;target.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});target.focus({preventScroll:true});};

function Tracks({tracks}){
 return <div className="tr-tracks">{tracks.map(track=><article className="tr-track" key={track.id}>
  <header><span className="tr-track-mark"><Icon name={track.icon} size={22}/></span><div><span className="eyebrow">{track.eyebrow}</span><h3>{track.title}</h3></div></header>
  <ul>{track.items.map(item=><li key={item.name}><div><strong>{item.name}</strong><small>{item.detail}</small></div><button type="button" aria-label={item.label} onClick={()=>navigate(item.to)}>Start →</button></li>)}</ul>
  {track.all&&<button type="button" className="tr-track-all" onClick={()=>navigate(track.all.to)}>{track.all.label}</button>}
 </article>)}</div>;
}

export function HomePage(){
 // only what the person's role may open is offered: soft sees Soft Services, hard sees Hard Services, admin sees both
 const access=useAccess(),{user}=useSession(),open=to=>canOpen(access,to),tracks=visibleTracks(TRACKS,access),items=tracks.flatMap(track=>track.items);
 const machines=items.length,tasks=items.reduce((sum,item)=>sum+item.tasks,0),role=ROLE_LABELS[access.role]||'';
 const first=open(MACHINE)?MACHINE:open(HARD)?HARD:null,second=open(PRACTICE)?PRACTICE:open(HARD_PRACTICE)?HARD_PRACTICE:null;
 return <section id="home" className="tr-home">
<div className="tr-util"><span>Signed in as <strong>{user}</strong></span><span className="tr-role">{role}</span></div>
<div className="tr-bar"><span className="tr-brand"><i aria-hidden="true"><Icon name="soft" size={20}/></i><span>Training Academy<small>Facilities management</small></span></span>
 <nav aria-label="On this page"><button type="button" onClick={()=>jump('home-services')}>How it works</button><button type="button" onClick={()=>jump('home-tracks')}>Your sections</button></nav></div>
<div className="tr-hero">
 <div className="tr-hero-copy">
  <span className="eyebrow">TRAINING ACADEMY · FACILITIES MANAGEMENT</span>
  <h1>Learn the machine<span>.</span><br/>Practise the task<span>.</span></h1>
  <p>Open each machine in 3D and see what every part does. Then do the maintenance steps yourself, in order, and check your work against the checklist.</p>
  <div className="tr-actions">{first&&<button type="button" id="home-machine" className="tr-primary" onClick={()=>navigate(first)}>Open a machine <span aria-hidden="true">↗</span></button>}{second&&<button type="button" id="home-maintenance" className="tr-secondary" onClick={()=>navigate(second)}>Practise a task →</button>}</div>
 </div>
 <div className="tr-skyline" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
</div>
<ul className="tr-facts" aria-label="Key figures"><li><b>{machines}</b> machines in 3D</li><li><b>{tracks.length}</b> {tracks.length===1?'section':'sections'}</li><li><b>{tasks}</b> practice tasks</li></ul>

<div className="tr-heading" id="home-services" tabIndex={-1}><div><span className="eyebrow">THE LEARNING FLOW</span><h2>Explore. Operate. Practise. Check.</h2></div><p>Every machine follows the same four steps, so you always know what comes next.</p></div>
<ol className="tr-flow">
 <li><i>01</i><h3>Explore</h3><p>Open the machine out in 3D. Point at any part to see its name and what it does.</p></li>
 <li><i>02</i><h3>Operate</h3><p>Connect it, switch it on and watch it work.</p></li>
 <li><i>03</i><h3>Practise</h3><p>Watch the task once, then do each step yourself.</p></li>
 <li><i>04</i><h3>Check</h3><p>Spot the visible defect and choose the safe response: keep it out of use and report it.</p></li>
</ol>

<div className="tr-tools tr-goals">
 <article><span className="tr-tool-icon"><Icon name="soft"/></span><h3>Learn the machine</h3><p>See every part and how the machine works before anyone touches the real one.</p>{first&&<button type="button" onClick={()=>navigate(first)}>Open a machine →</button>}</article>
 <article><span className="tr-tool-icon"><Icon name="check"/></span><h3>Practise the task</h3><p>Switch off and unplug first, then work through the steps. A mistake points you back to the checklist.</p>{second&&<button type="button" id="home-practice" onClick={()=>navigate(second)}>Try a task →</button>}</article>
 {open(MACHINE)&&<article><span className="tr-tool-icon"><Icon name="flow"/></span><h3>Clean a floor</h3><p>Switch the floor from tiles to carpet and watch the pickup change. Watch the scrubber clean lane by lane.</p><button type="button" id="home-cleaning" onClick={openCleaningPractice}>Try floor cleaning →</button></article>}
</div>

<div className="tr-heading" id="home-tracks" tabIndex={-1}><div><span className="eyebrow">YOUR SECTIONS</span><h2>{role}</h2></div><p>Each machine opens in 3D, with its practice tasks beside it.</p></div>
<Tracks tracks={tracks}/>

<div className="lv-note"><strong>Understand before you operate.</strong><span>These are learning tools. Follow the equipment manual, your site procedures and the limits of your training.</span></div>
<footer className="tr-foot"><div className="tr-foot-bot"><span>Training Academy</span><span>{role} · Facilities management training</span></div></footer>
</section>;
}
