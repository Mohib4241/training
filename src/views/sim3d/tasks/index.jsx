import {task as bag} from './bag.jsx';
import {filterTask} from './filter.jsx';
import {task as terminals} from './terminals.jsx';

// Every maintenance task the checklist offers, in 3D. A task module supplies its scene, rules, framing and choreography.
export const TASKS={filter:filterTask('filter'),'wet-filter':filterTask('wet-filter'),bag,terminals};
// The tasks a machine offers, in checklist order (filter care first, as on the checklist).
export function tasksFor(machine){
 const filterKind=machine==='wet-vacuum'?'wet-filter':'filter';
 return [filterKind,'bag','terminals'].filter(kind=>TASKS[kind]).map(kind=>({kind,title:TASKS[kind].title(machine)}));
}
export const MACHINE_LABELS={'dry-vacuum':'DRY VACUUM','wet-vacuum':'WET VACUUM'};
