import {useEffect,useRef} from 'react';
import {SOFT_TREE,HARD_TREE} from '../../models/catalogue.model.jsx';
import {formatRoute} from '../../models/route.model.jsx';
import {visibleTree,ROLE_LABELS} from '../../models/access.model.jsx';
import {navigate} from '../../controllers/router.controller.jsx';
import {useAccess} from '../../controllers/access.controller.jsx';
import {signOut,useSession} from '../../controllers/auth.controller.jsx';
import {Icon} from '../components/Icon.jsx';

const isCurrent=(to,route)=>to.page===route.page?(!to.machine||to.machine===route.machine):to.page==='module'&&route.page==='soft-checklist'&&to.machine===route.machine;

function Tree({nodes,route}){
 return nodes.map(node=>{
  if(node.children)return <details key={node.name} open><summary>{node.name}</summary><Tree nodes={node.children} route={route}/></details>;
  if(!node.to)return null;   // a menu shows only what can be opened
  const current=isCurrent(node.to,route);
  return <button type="button" key={node.name} className={current?'nav-leaf selected':'nav-leaf'} aria-current={current?'page':undefined} onClick={()=>navigate(node.to)}>
   {node.name} {node.note&&<small className="nav-equipment-note">{node.note}</small>}{node.live&&<span className="live-dot"/>}
  </button>;
 });
}

function Department({id,icon,title,route,startsOpen,openHere,shell,children}){
 const box=useRef(null);
 // The menu starts short: the equipment lists are closed until one of their pages opens; leaving never closes them again.
 useEffect(()=>{if(openHere)box.current.open=true;},[openHere,route]);
 const onSummary=event=>{if(shell.collapsed&&!shell.narrow){event.preventDefault();shell.expand();event.currentTarget.parentElement.open=true;}};
 return <details ref={box} className="department" id={id} open={startsOpen}>
  <summary onClick={onSummary}><span className="department-symbol"><Icon name={icon} size={18}/></span>{title}</summary>
  <div className="department-content">{children}</div>
 </details>;
}

// A plain link to one page of a department (its overview or its checklists).
function PageLink({to,label,route}){
 const current=route.page===to.page;
 return <a className={current?'nav-leaf selected':'nav-leaf'} href={formatRoute(to)} aria-current={current?'page':undefined}>{label}</a>;
}

export function Sidebar({route,shell}){
 const hard=['hardlab','catalogue','hard-checklist'].includes(route.page),soft=['module','soft-checklist','scrubber'].includes(route.page),access=useAccess(),{user}=useSession();
 return <aside className="sidebar" aria-label="Main navigation" inert={shell.narrow&&!shell.open}>
  <a href="#home" className="brand" aria-label="Training Academy home"><span className="brand-full">TRAINING ACADEMY</span><span className="brand-mark" aria-hidden="true">TA</span></a>
  <div className="nav-caption">LEARN · PRACTISE · MAINTAIN</div>
  <nav id="library">
   {access.can('soft')&&<Department id="soft-nav" icon="soft" title="Soft Services" route={route} openHere={soft} shell={shell}><details open><summary>Equipment</summary><Tree nodes={visibleTree(SOFT_TREE,access)} route={route}/></details></Department>}
   {access.can('hard')&&<Department id="hard-nav" icon="hard" title="Hard Services" route={route} openHere={hard} shell={shell}><details open><summary>Equipment</summary><Tree nodes={visibleTree(HARD_TREE,access)} route={route}/></details><PageLink to={{page:'catalogue'}} label="All equipment" route={route}/><PageLink to={{page:'hard-checklist'}} label="Maintenance checklists" route={route}/></Department>}
  </nav>
  <div className="sidebar-bottom"><p className="sidebar-user"><strong>{user||''}</strong><span>{ROLE_LABELS[access.role]||''}</span></p><button type="button" id="sign-out" onClick={signOut} aria-label="Sign out">⏻ <span>Sign out</span></button><button type="button" id="collapse" aria-expanded={!shell.collapsed} aria-label={shell.collapsed?'Expand navigation':'Collapse navigation'} onClick={shell.toggleCollapsed}>⇤ <span>Collapse sidebar</span></button></div>
 </aside>;
}
