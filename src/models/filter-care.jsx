export const FILTER_CARE_INTERVAL={label:'Weekly',days:7,source:'User-provided site training schedule; not an OEM interval'};
const steps=[['isolate','Switch off & unplug'],['release','Release both clips'],['open','Lift head to its rest'],['remove','Lift the filter to the tray'],['inspect','Check media & washability'],['wash','Turn on water & rinse filter'],['drain','Tap off, move to drying rack'],['dry','Air-drying preview'],['check-dry','Confirm completely dry'],['fit','Refit the same clean filter'],['close','Return the head'],['secure','Secure both clips']];
export function filterCareSteps(){return steps.map(([id,en])=>[id,en]);}
export function initialFilterCare(kind){if(!['filter','wet-filter'].includes(kind))throw new RangeError('Unknown filter task');return {kind,phase:'isolate',isolated:false,clips:{left:true,right:true},headOpen:false,filter:'tank',washableConfirmed:false,waterOn:false,rinsed:false,wet:false,dryingPreview:false,dryConfirmed:false,complete:false};}
export function reduceFilterCare(previous,action){
 const s={...previous},out=message=>({state:s,message});
 if(s.complete)return out('Weekly filter-care sequence practised. The machine remains isolated.');
 const expected={isolate:'isolate',unclip:'release',open:'open',remove:'remove',inspect:'inspect',wash:'wash',rack:'drain',dry:'dry','confirm-dry':'check-dry',fit:'fit',close:'close',secure:'secure'};
 if(action.type==='tap'){
  if(!['wash','drain'].includes(s.phase))return out('See the checklist: remove and inspect the filter before using water.');
  if(s.phase==='drain'&&!s.waterOn)return out('Water is already off. Move the rinsed filter to the drying rack.');
  s.waterOn=!s.waterOn;return out(s.waterOn?'Clean water on. Hold the approved washable filter and move it under the stream.':'Water off. Move the rinsed filter to the drying rack.');
 }
 if(!Object.hasOwn(expected,action.type))throw new RangeError('Unsupported filter-care action');
 if(s.phase!==expected[action.type])return out('See the checklist for the next step.');
 if(action.type==='isolate'){s.isolated=true;s.phase='release';return out('Power isolated. Release both retaining clips. Keep water away from the motor head.');}
 if(action.type==='unclip'||action.type==='secure'){
  if(!['left','right'].includes(action.clip))throw new RangeError('Unknown retaining clip');
  if(!s.isolated||action.type==='secure'&&(s.headOpen||s.wet||s.filter!=='tank'))return out('Complete refitting and closing with a dry filter before securing the clips.');
  s.clips={...s.clips,[action.clip]:action.type==='secure'};
  if(action.type==='unclip'&&!s.clips.left&&!s.clips.right)s.phase='open';
  if(action.type==='secure'&&s.clips.left&&s.clips.right){s.phase='done';s.complete=true;}
  return out(s.complete?'Weekly filter care practised: the same removable washable filter was rinsed, air-drying checked, refitted and secured. Power stays isolated.':s.phase==='open'?'Both clips released. Lift the head to its rest.':'Complete both retaining clips.');
 }
 if(action.type==='open'){s.headOpen=true;s.phase='remove';return out('Head parked. Hold the filter rim and lift the filter to its inspection tray.');}
 if(action.type==='remove'){s.filter='tray';s.phase='inspect';return out('The reusable filter is on the tray. This task does not remove or replace a dust bag.');}
 if(action.type==='inspect'){
  if(action.choice!=='washable')return out('Do not water-wash paper media or an unconfirmed filter. Check the exact fitted filter and approved care method first.');
  s.washableConfirmed=true;s.phase='wash';return out('Washable media confirmed for this site-training scenario. Turn on clean water, then move only the removable filter under the stream.');
 }
 if(action.type==='wash'){
  if(!s.washableConfirmed||!s.waterOn)return out('See the checklist: confirm washable media and turn on clean water before rinsing.');
  s.filter='sink';s.rinsed=true;s.wet=true;s.phase='drain';return out('Filter rinsed in the illustration. Turn off the tap before moving it to the drying rack. The motor head stays dry.');
 }
 if(action.type==='rack'){
  if(s.waterOn)return out('See the checklist: turn the tap off before moving the filter to the rack.');
  s.filter='rack';s.phase='dry';return out('Filter on the air-drying rack. Drying time depends on the real filter and conditions; this animation does not predict it.');
 }
 if(action.type==='dry'){s.dryingPreview=true;s.phase='check-dry';return out('Air-drying preview shown. Before real refitting, the approved filter must be completely dry. Check that condition now in the training scenario.');}
 if(action.type==='confirm-dry'){
  if(action.choice!=='dry')return out('Do not refit a wet filter. Allow it to air dry fully and check its condition before fitting.');
  s.wet=false;s.dryConfirmed=true;s.phase='fit';return out('Completely dry condition confirmed in this virtual exercise. Hold this same clean filter and refit it in the tank.');
 }
 if(action.type==='fit'){
  if(s.wet||!s.dryConfirmed||s.filter!=='rack'||s.waterOn)return out('Refitting is blocked until the rinsed filter is completely dry and the tap is off.');
  s.filter='tank';s.phase='close';return out('The same clean, dry filter is seated again. Check the rim seal, then return the head.');
 }
 if(action.type==='close'){s.headOpen=false;s.phase='secure';return out('Head seated. Secure both clips. Use the correct approved setup for the intended wet or dry mode.');}
}
const copy={
 isolate:['Isolate before filter care.','Switch off and unplug. Keep the motor head away from the washing area.'],
 release:['Release both clips.','Both retaining clips must be released before lifting the head.'],
 open:['Park the head on its rest.','Hold the handle and move the head onto the stool, away from the water.'],
 remove:['Lift the filter to the tray.','Remove the reusable filter by its rim. The dust bag is a separate task.'],
 inspect:['Check the filter before water.','Inspect media, rim and seal. Continue only with a verified washable filter; paper and unsuitable media must not be rinsed.'],
 wash:['Turn water on and rinse.','Use the tap control, then hold this filter and move it under the clean-water stream.'],
 drain:['Tap off, then move to the rack.','Turn off the tap and move the rinsed filter to the drying rack beside the sink.'],
 dry:['Air dry before refitting.','Play the drying preview. Real drying has no fixed duration in this lesson.'],
 'check-dry':['Check: completely dry?','Damp media can restrict airflow and allow moisture toward the motor. Confirm the completely dry training condition before refitting.'],
 fit:['Refit this same clean filter.','Hold it on the drying rack and seat it in the tank, without trapping the seal.'],
 close:['Return the head.','Move the parked head back onto the tank.'],
 secure:['Secure both clips.','Lock both clips. The virtual machine stays isolated.'],
 done:['Weekly filter wash practised.','The same washable filter was removed, rinsed, air-drying checked and refitted. Weekly is your site training schedule.']
};
export function filterInstruction(state){return copy[state.phase]||['Filter care','Follow the highlighted action.'];}
// The filter may be picked up only when the current step needs it moved: the tap must already be on to rinse and off to drain.
export const filterGrabbable=s=>s.phase==='remove'||s.phase==='wash'&&s.waterOn||s.phase==='drain'&&!s.waterOn||s.phase==='fit'&&s.dryConfirmed&&!s.wet;
