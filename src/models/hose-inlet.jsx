// Where the vacuum hose meets the machine, in one place: the inlet stub, the hose-end cuff, the hose path and the air path.
// Everything sits on one straight line (the inlet axis) so the hose leaves the cuff along the stub and cannot look detached.
const SIDE=Math.SQRT1_2;
export const INLET={
 height:1.02,                 // metres-ish units above the floor, on the tank wall
 axis:[SIDE,0,SIDE],          // points out of the machine, toward the hose
 radius:.12,                  // stub and cuff share it
 stubFrom:.6,stubTo:.85,      // distance from the machine's centre line: inside the wall, then the mouth
 cuffTo:1,cuffEndRadius:.108, // the hose-end cuff runs from the mouth outward and narrows toward the hose
 hoseFrom:.97                 // hose centre line starts inside the cuff
};
export const alongInlet=(distance,y=INLET.height)=>[distance*INLET.axis[0],y,distance*INLET.axis[2]];
export const inletMouth=()=>alongInlet(INLET.stubTo);
export const inletCentre=()=>alongInlet((INLET.stubFrom+INLET.stubTo)/2);
// The hose runs straight out along the inlet axis, then eases round and down toward the floor with no sharp bend.
const lead=()=>[alongInlet(1.3),[1.52,.88,.86],[1.6,.52,.62]];
// Hose centre line from the inlet to the wand (the last point is moved with the floor tool).
export const hosePoints=()=>[alongInlet(INLET.hoseFrom),...lead(),[1.93,.45,-.02],[2,1.4,-.25],[1.66,1.6,.15],[1.42,1.15,.75]];
// Air path through the hose, from the floor side to the inlet and in; shares its points with the hose.
export const airInletPoints=()=>[...lead().reverse(),alongInlet(INLET.stubTo),alongInlet(INLET.stubFrom)];
