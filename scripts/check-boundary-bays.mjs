import assert from 'node:assert/strict';
import fs from 'node:fs';
import {draftInput} from '../local-draft-input.mjs';
import {generate,validate} from '../cloud/planning-geometry.mjs';
import {rectangle} from '../cloud/planning-input.mjs';
const point=(x,y)=>({x,y});
const points=[[0,0],[8,0],[8,36],[0,36],[0,24],[-6,24],[-6,12],[0,12]].map(([x,y])=>point(x,y));
const p={metersPerUnit:1,items:[],planning:{regions:[{id:'bottom',points},{id:'top',points:rectangle(4,40,8,8)}],noZones:true,
 entrances:[{center:point(4,44)}],exits:[{center:point(4,0)}],demands:[{id:'d',cat:'test',style:'tent',width:2,depth:2,min:0,max:200}],aisles:{min:2}}};
const s=draftInput(p),d=generate(s,{strategy:'edge',wallFirst:true,followBoundary:true,axis:'vertical'});
assert.ok(validate(s,d).ok);
assert.ok(d.items.some(i=>i.wx < -1 && Math.abs(Math.sin(i.angle*Math.PI/180))<.1),'recess horizontal wall receives rotated booths');
assert.ok(d.items.some(i=>i.wx < -4),'recess back wall receives booths');
assert.equal(new Set(d.items.map(i=>i.regionId)).size,1,'touching regions form one floor');
assert.ok(!d.items.some(i=>Math.abs((i.wy+i.wh/2)-36)<1e-4 && Math.abs(Math.sin(i.angle*Math.PI/180))<.1),'no booths on artificial shared seam');
for(const lane of d.lanes.filter(l=>l.owner)) assert.equal(lane.points.at(-1).x, d.lanes[0].points[0].x);
console.log('PASS merged annotations, no artificial seam, rotated bay frontage, full-width routed access:',d.items.length);
if(process.env.NEEDFLEA_CONTINUITY_PROJECT){
 const real=JSON.parse(fs.readFileSync(process.env.NEEDFLEA_CONTINUITY_PROJECT));
 const {searchDrafts}=await import('../local-drafts.mjs');const input=draftInput(real),r=searchDrafts(input,()=>{});
 assert.ok(r.candidates.length,r.error);const a=r.candidates[0];assert.ok(validate({...input,presets:a.presets},a).ok);
 assert.ok(a.items.some(i=>i.wy>1030000&&i.wy<1060000&&Math.abs(Math.sin(i.angle*Math.PI/180))<.2),'actual Water Cube bay returns receive booths');
 assert.ok(a.items.some(i=>i.wy>1083200&&i.wx<6008500),'entrance left bay receives booths');
 const left = a.items.filter(i=>i.wx>6006000 && i.wx<6007000 && i.wy>1065000 && i.wy<1081000).sort((x,y)=>x.wy-y.wy);
 assert.ok(left.length>=5,'the reported left-wall run must contain at least five booths');
 for(let k=1;k<left.length;k++) {
   const prev=left[k-1],next=left[k];
   assert.ok(Math.abs(Math.hypot(next.wx-prev.wx,next.wy-prev.wy)-(prev.ww+next.ww)/2)*input.scale<.001,'reported left wall has an artificial gap');
 }
 console.log('PASS actual Water Cube entrance, recessed returns, and continuous left wall',left.length,a.metrics);
}
