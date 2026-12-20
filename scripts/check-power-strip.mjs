import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
const browser = await puppeteer.launch({args:['--no-sandbox']});
try {
  const page = await browser.newPage();
  await page.setViewport({width:1440,height:1000});
  const errors=[],dialogs=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',async d=>{dialogs.push(d.message());await d.accept();});
  await page.goto(process.env.NEEDFLEA_URL || 'http://localhost:3000');
  await page.waitForFunction(()=>window.projectIO && window.environmentUI);
  await page.evaluate(()=>projectIO.load({version:3,items:[],metersPerUnit:1,
    environment:{schema:'needflea-environment/1',objects:[],sitePlan:{schema:'needflea-site-plan/1',points:[{x:0,y:0},{x:30,y:0},{x:30,y:20},{x:0,y:20}]}}}));
  await page.click('#toolbar-tab-layout');
  assert.equal(await page.$('#btn-lightTrack'),null);
  assert.equal(await page.$('#btn-powerStrip')!==null,true);
  await page.select('#btn-powerStrip','15');
  assert.equal(await page.evaluate(()=>tool),'powerStrip');
  assert.match(await page.$eval('#toolbar-current-tool',e=>e.textContent),/插线板/);
  const position=async(x,y)=>page.evaluate((x,y)=>{const r=canvas.getBoundingClientRect();return{x:r.left+renderer.wx(x),y:r.top+renderer.wy(y)};},x,y);
  let point=await position(10,10);
  await page.mouse.click(point.x,point.y);
  for(const xy of [[16,10],[16,19]]){const p=await position(...xy);await page.mouse.click(p.x,p.y);}
  point=await position(16,19);
  assert.equal(await page.evaluate(()=>booths.getStats().powerStrips),1);
  assert.equal(await page.evaluate(()=>booths.getStats().total),0);
  assert.match(await page.$eval('#stats-content',e=>e.textContent),/插线板1/);
  await page.click('#btn-select');
  const original=await page.evaluate(()=>({...booths.items[0]}));
  await page.mouse.move(point.x,point.y);await page.mouse.down();
  await page.mouse.move(point.x+45,point.y-25,{steps:5});await page.mouse.up();
  const moved=await page.evaluate(()=>({...booths.items[0]}));
  assert.notEqual(moved.wx,original.wx);assert.notEqual(moved.wy,original.wy);
  const exported=await page.evaluate(()=>{
    const text=[],ctx=document.createElement('canvas').getContext('2d');
    ctx.fillText=s=>text.push(s);
    _drawExportLegend(ctx,20,16,240,booths.getStats(),[]);
    const isoCanvas=document.createElement('canvas');isoCanvas.width=600;isoCanvas.height=400;
    const iso=new IsoRenderer(isoCanvas);
    iso.offsetX=300;iso.offsetY=200;
    const isoCtx=isoCanvas.getContext('2d');
    iso._drawAnnotations(isoCtx,booths.items,metersPerUnit,false,booths);
    const isoDrawn=isoCtx.getImageData(0,0,600,400).data.some((n,i)=>i%4===3&&n>0);
    const click=HTMLAnchorElement.prototype.click;let png='';
    HTMLAnchorElement.prototype.click=function(){png=this.href;};
    try {exportPNG();} finally {HTMLAnchorElement.prototype.click=click;}
    return {dxf:booths.toDXF(),svg:_venueAnnotationsSVG(1,0,0),legend:text,isoDrawn,png,
      canvasWidth:canvas.width,saved:projectIO.capture(false)};
  });
  assert.match(exported.dxf,/NEEDFLEA_POWER_STRIPS/);assert.match(exported.dxf,/插线板/);
  assert.match(exported.svg,/插线板位置/);assert.ok(exported.legend.includes('15米插线板'));
  assert.ok(exported.isoDrawn);assert.ok(exported.png.startsWith('data:image/png;'));
  const pngWidth=Buffer.from(exported.png.split(',')[1],'base64').readUInt32BE(16);
  assert.equal(pngWidth,exported.canvasWidth+280,'Facilities-only PNG includes its legend');
  await page.evaluate(p=>projectIO.load(p),JSON.parse(JSON.stringify(exported.saved)));
  assert.deepEqual(await page.evaluate(()=>({...booths.items[0]})),moved);
  await page.click('#toolbar-tab-layout');
  await page.screenshot({path:'/tmp/needflea-powerStrip-desktop.png'});
  await page.setViewport({width:390,height:844});
  await page.$eval('#btn-powerStrip',e=>e.scrollIntoView({block:'nearest',inline:'nearest'}));
  assert.ok(await page.$eval('#btn-powerStrip',e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}));
  await page.screenshot({path:'/tmp/needflea-powerStrip-mobile.png'});
  await page.setViewport({width:1440,height:1000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const current=await position(moved.wx,moved.wy);
  await page.mouse.click(current.x,current.y,{button:'right'});
  await page.waitForFunction(()=>booths.items.length===0);
  assert.equal(await page.evaluate(()=>booths.items.length),0);
  assert.ok(dialogs.includes('删除此15米插线板？'));
  assert.deepEqual(errors,[]);
  console.log('PASS powerStrip: adjacent toolbar button, placement, selection/drag, facilities-only stats/PNG, SVG/DXF/isometric exports, JSON round-trip, deletion, desktop/mobile');
} finally {await browser.close();}
