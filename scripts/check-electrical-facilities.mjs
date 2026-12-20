import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser=await puppeteer.launch({args:['--no-sandbox']});
try {
  const page=await browser.newPage();await page.setViewport({width:1440,height:1000});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.NEEDFLEA_URL||'http://localhost:3000');
  await page.waitForFunction(()=>window.projectIO&&window.environmentUI);
  await page.evaluate(()=>projectIO.load({version:3,items:[],metersPerUnit:1,environment:{schema:'needflea-environment/1',objects:[],sitePlan:{schema:'needflea-site-plan/1',points:[{x:0,y:0},{x:30,y:0},{x:30,y:20},{x:0,y:20}]}}}));
  await page.click('#toolbar-tab-layout');
  assert.equal(await page.$eval('#btn-powerStrip',e=>e.tagName),'SELECT');
  assert.deepEqual(await page.$$eval('#btn-powerStrip option',es=>es.map(e=>e.value)),['15']);
  assert.deepEqual(await page.$$eval('#btn-powerBox option',es=>es.map(e=>e.value)),['2','3']);
  const cases=[['powerStrip','15',6],['extensionCord','15',12],['powerBox','2',18],['powerBox','3',24]];
  for(const [type,value,x] of cases) {
    if(type==='extensionCord')await page.click('#btn-extensionCord');else await page.select('#btn-'+type,value);
    assert.equal(await page.evaluate(()=>tool),type);
    const point=await page.evaluate(x=>{const r=canvas.getBoundingClientRect();return{x:r.left+renderer.wx(x),y:r.top+renderer.wy(10)};},x);
    await page.mouse.click(point.x,point.y);
    if(type==='powerStrip'||type==='extensionCord') {
      for(const p of [[x+6,10],[x+6,19]]) {
        const q=await page.evaluate(([x,y])=>{const r=canvas.getBoundingClientRect();return{x:r.left+renderer.wx(x),y:r.top+renderer.wy(y)};},p);
        await page.mouse.click(q.x,q.y);
      }
    }
  }
  const stats=await page.evaluate(()=>booths.getStats());
  assert.equal(stats.total,0);assert.equal(stats.powerStrips,1);assert.equal(stats.powerBoxes,2);
  assert.deepEqual(stats.powerStripCounts,{'15米插线板':1});
  assert.equal(stats.extensionCords,1);assert.deepEqual(stats.extensionCordCounts,{'15米延长线':1});
  assert.deepEqual(stats.powerBoxCounts,{'二级电箱':1,'三级电箱':1});
  await page.click('#toolbar-tab-files');await page.click('#toolbar-tab-layout');
  assert.equal(await page.$eval('#btn-powerStrip',e=>e.value),'15');
  assert.equal(await page.$eval('#btn-powerBox',e=>e.value),'3');
  await page.click('#btn-select');
  await page.evaluate(()=>{booths.selectedId=1;booths.selectedIds=new Set([1]);showProps(booths.items[0]);});
  assert.equal(await page.$eval('#prop-content select',e=>e.disabled),true,'A routed physical 15m cable retains its specified length');
  assert.ok(await page.evaluate(()=>Math.abs(BoothSystem.cablePathMeters(booths.items[0].cablePoints,metersPerUnit)-15)<1e-7));
  await page.evaluate(()=>{booths.selectedId=2;booths.selectedIds=new Set([2]);showProps(booths.items[1]);});
  assert.equal(await page.$eval('#prop-content select',e=>e.disabled),true);
  await page.evaluate(()=>{booths.selectedId=3;booths.selectedIds=new Set([3]);showProps(booths.items[2]);});
  await page.select('#prop-content select','3');
  assert.equal(await page.evaluate(()=>booths.items[2].level),3);
  await page.select('#prop-content select','2');
  const output=await page.evaluate(()=>{
    const names=[],ctx=document.createElement('canvas').getContext('2d');ctx.fillText=s=>names.push(s);
    _drawExportLegend(ctx,0,0,280,booths.getStats(),[]);
    return{saved:projectIO.capture(false),svg:_venueAnnotationsSVG(1,0,0),dxf:booths.toDXF(),names};
  });
  for(const name of ['15米插线板','15米延长线','二级电箱','三级电箱']) {
    assert.ok(output.svg.includes(name));assert.ok(output.dxf.includes(name));assert.ok(output.names.includes(name));
  }
  await page.evaluate(p=>projectIO.load(p),JSON.parse(JSON.stringify(output.saved)));
  assert.deepEqual(await page.evaluate(()=>booths.items),output.saved.items);
  await page.screenshot({path:'/tmp/needflea-electrical-facilities-desktop.png'});
  await page.setViewport({width:390,height:844});
  for(const id of ['powerStrip','extensionCord','powerBox']) {
    await page.$eval('#btn-'+id,e=>e.scrollIntoView({block:'nearest',inline:'nearest'}));
    assert.ok(await page.$eval('#btn-'+id,e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}));
  }
  await page.screenshot({path:'/tmp/needflea-electrical-facilities-mobile.png'});
  await page.evaluate(()=>projectIO.load({version:3,items:[{id:99,type:'powerStrip',wx:10,wy:10}],metersPerUnit:1}));
  assert.deepEqual(await page.evaluate(()=>booths.getStats().powerStripCounts),{'插线板（长度未设置）':1});
  assert.equal(await page.evaluate(()=>Object.hasOwn(projectIO.capture(false).items[0],'cableLength')),false);
  await page.evaluate(()=>showProps(booths.items[0]));
  assert.equal(await page.$eval('#prop-content select',e=>e.value),'');
  await page.select('#prop-content select','15');
  assert.equal(await page.evaluate(()=>booths.items[0].cableLength),15);
  assert.deepEqual(errors,[]);
  console.log('PASS electrical facilities: four dropdown options, placement, individual editing, independent counts, PNG legend/SVG/DXF labels, JSON round-trip, legacy unspecified length, responsive layout');
} finally {await browser.close();}
