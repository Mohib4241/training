// Controller: something the learner asked for that the next page has to do once it opens.
import {navigate} from './router.controller.jsx';
let cleaning=false;
export function openCleaningPractice(){cleaning=true;navigate({page:'module',machine:'dry-vacuum'});}
export function takeCleaningRequest(){const asked=cleaning;cleaning=false;return asked;}
