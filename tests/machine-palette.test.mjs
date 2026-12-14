import test from 'node:test';
import assert from 'node:assert/strict';
import {PALETTE,ROLES,MACHINE_TINT,partColour,contrast} from '../src/views/equipment/palette.jsx';

const HEX=/^#[0-9a-f]{6}$/i;
test('every named role is present and a 6-digit hex',()=>{
 for(const r of ROLES){assert.ok(r in PALETTE,r);assert.match(PALETTE[r],HEX,r);assert.equal(partColour(r),PALETTE[r]);}
 for(const r of ['body','trim','wearPart','cleanWater','dirtyWater','electrical','danger','selected','background','floor'])assert.ok(ROLES.includes(r),r);
 PALETTE.backgroundStops.forEach(c=>assert.match(c,HEX));
 for(const t of Object.values(MACHINE_TINT))for(const c of Object.values(t))assert.match(c,HEX);
});
test('body and selected stay readable (3:1 or better)',()=>{
 assert.ok(contrast(PALETTE.body,PALETTE.background)>=3,'body vs background');
 assert.ok(contrast(PALETTE.selected,PALETTE.body)>=3,'selected vs body');
 assert.ok(contrast(PALETTE.selected,PALETTE.background)>=2,'selected vs background');
});
