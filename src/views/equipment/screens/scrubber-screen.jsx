// The scrubber dryer page: creates it once, shows a view and connects the Guide. 
import {scrubberModule} from '../../../models/soft-content.jsx';

export function showScrubber(module,current,container,view,{guidance,onNavigate}){
 const scrubber=current||module.mountScrubber(container,{guidance,onNavigate});
 scrubber.show(view);if(view==='maintenance')container.querySelector('[data-maintenance]')?.scrollIntoView({block:'nearest'});
 guidance.setMachine(scrubberModule,{maintenance:view==='maintenance',autoGuide:view!=='maintenance',ready:scrubber.whenLoaded(),toolbarHost:container.querySelector('.equipment-heading'),targets:scrubber.targets,onGuideOpen:scrubber.pauseLesson,onTourStart:view==='maintenance'?undefined:scrubber.tourStart,onTourFrame:view==='maintenance'?undefined:scrubber.tourFrame,onTourEnd:view==='maintenance'?undefined:scrubber.tourEnd,onAutoRotate:scrubber.setAutoRotate,onPanels:scrubber.setFocused,dock:true,focused:true});
 return scrubber;
}
