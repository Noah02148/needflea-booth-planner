import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({args:['--no-sandbox']});
try {
 const page=await browser.newPage();
 await page.goto(process.env.NEEDFLEA_URL || 'http://127.0.0.1:3005');
 await page.waitForFunction(()=>window.projectIO);
 const result=await page.evaluate(()=>{
  booths.CAT_COLORS={'原创手作–标准摊位':{fill:'#55cce1',stroke:'#3399aa'},'特大摊位':{fill:'#49c98a',stroke:'#339966'},'餐饮摊位':{fill:'#ff794d',stroke:'#bb4433'}};
  metersPerUnit=.001;
  booths.items=[];
  for(const [cat,n] of [['标准摊位',88],['原创手作–标准摊位',47],['特大摊位',17],['餐饮摊位',15]])
   for(let i=0;i<n;i++)booths.items.push({id:booths.items.length+1,type:'booth',cat,wx:i*3,wy:0,ww:2000,wh:2000});
  booths.items[0].ww=5000;
  booths.items[1].ww=3000;
  const stats=booths.getStats(),texts=[],colors=[];
  updateStats();
  const sidebar = [...document.querySelectorAll('#stats-content .stat-row')].map(row => ({
    text: row.textContent,
    color: row.querySelector('span')?.style.color,
  }));
  const ctx=document.createElement('canvas').getContext('2d');
  const fill=ctx.fillText.bind(ctx),rect=ctx.fillRect.bind(ctx);
  ctx.fillText=(s,...args)=>{texts.push(s);fill(s,...args);};
  ctx.fillRect=(...args)=>{colors.push(ctx.fillStyle);rect(...args);};
  _drawExportLegend(ctx,20,16,240,stats,Object.entries(stats.counts));
  const counted={texts:[...texts],colors:[...colors]};texts.length=0;
  _drawExportLegend(ctx,20,16,240,stats,Object.entries(stats.counts),false);
  const zone=[...texts];
  const picture=document.createElement('canvas');picture.width=340;picture.height=600;
  const visual=picture.getContext('2d');darkMode=false;
  visual.fillStyle='#fff';visual.fillRect(0,0,340,600);
  _drawExportLegend(visual,20,16,300,stats,Object.entries(stats.counts));
  const png=picture.toDataURL();
  metersPerUnit=null;texts.length=0;
  _drawExportLegend(ctx,20,16,240,stats,Object.entries(stats.counts));
  const swatch = document.createElement('span');
  swatch.style.color = booths.catColor('标准摊位').fill;
  return {counted,zone,total:stats.total,fallback:booths.catColor('标准摊位').fill,fallbackCSS:swatch.style.color,sidebar,png,uncalibrated:[...texts]};
 });
 await (await import('node:fs/promises')).writeFile('/tmp/needflea-export-sizes.png',Buffer.from(result.png.split(',')[1],'base64'));
 assert.ok(result.counted.texts.includes('5 × 2 米 · 1 个'));
 assert.ok(result.counted.texts.includes('3 × 2 米 · 1 个'));
 assert.ok(result.counted.texts.includes('2 × 2 米 · 86 个'));
 assert.ok(result.counted.texts.includes('2 × 2 米'));
 assert.ok(!result.zone.some(t=>t.includes('米')));
 assert.ok(result.uncalibrated.includes('尺寸未校准'));
 assert.equal(result.total,167);
 assert.ok(result.counted.texts.includes('标准摊位'));
 assert.ok(result.counted.texts.includes('× 88'));
 assert.ok(result.counted.texts.includes('共 167 个'));
 assert.equal(result.counted.texts.filter(t=>t.startsWith('× ')).reduce((n,t)=>n+Number(t.slice(2)),0),167);
 assert.ok(result.counted.colors.includes(result.fallback.toLowerCase()));
 assert.equal(result.sidebar.find(row => row.text === '标准摊位88')?.color, result.fallbackCSS);
 assert.ok(result.sidebar.some(row => row.text === '总摊位167'));
 assert.ok(result.zone.includes('标准摊位'));
 assert.ok(!result.zone.some(t=>t.startsWith('× ')));
 console.log('PASS export legend: all 167 booths accounted for, unknown purple category visible, zone plan remains count-free');
} finally {await browser.close();}
