import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(process.env.NEEDFLEA_URL || 'http://localhost:3000');
  await page.waitForFunction(() => window.projectIO && window.plannerUI);
  const fixture = {
    version: 3, metersPerUnit: 1,
    categories: {
      '未使用': { fill: '#E85FA3', stroke: '#c0387e' },
      '旧类型': { fill: '#9B7FD4', stroke: '#7055b0' },
      '保留类型': { fill: '#4BC98A', stroke: '#2ea86c' },
    },
    items: [{ id: 1, type: 'booth', cat: '旧类型', wx: 2, wy: 3, ww: 3, wh: 2, angle: 30 }],
    planning: { demands: [{ id: 'd', cat: '旧类型', style: 'tent', width: 3, depth: 2, min: 1, max: 10 }] },
  };
  await page.evaluate(project => projectIO.load(project), fixture);
  const clickDelete = name => page.click(`.legend-delete[aria-label="删除「${name}」类型"]`);
  const snapshot = () => page.evaluate(() => projectIO.capture(false));
  const before = await snapshot();
  await clickDelete('未使用');
  assert.equal(await page.$eval('.category-delete-dialog label', el => el.hidden), true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.category-delete-dialog'));
  assert.deepEqual(await snapshot(), before);
  await clickDelete('未使用');
  await page.click('.category-delete-dialog button[type="submit"]');
  const emptyRemoved = await snapshot();
  assert.equal(emptyRemoved.categories['未使用'], undefined);
  assert.deepEqual(emptyRemoved.items, before.items);
  assert.deepEqual(emptyRemoved.planning, before.planning);
  await clickDelete('旧类型');
  await page.click('.category-delete-dialog button[type="submit"]');
  assert.deepEqual(await snapshot(), emptyRemoved, 'used category requires an explicit replacement');
  await page.click('.category-delete-dialog button[type="button"]');
  await page.waitForFunction(() => !document.querySelector('.category-delete-dialog'));
  assert.deepEqual(await snapshot(), emptyRemoved);
  await page.evaluate(() => { activeCat = '旧类型'; });
  await clickDelete('旧类型');
  await page.select('.category-delete-dialog select', '保留类型');
  await page.screenshot({ path: '/tmp/needflea-category-delete-desktop.png' });
  await page.setViewport({ width: 390, height: 844 });
  assert.equal(await page.$eval('.category-delete-dialog', el => {
    const box = el.getBoundingClientRect();
    return box.left >= 0 && box.right <= innerWidth;
  }), true);
  await page.screenshot({ path: '/tmp/needflea-category-delete-mobile.png' });
  await page.click('.category-delete-dialog button[type="submit"]');
  const transferred = await snapshot();
  assert.equal(transferred.categories['旧类型'], undefined);
  assert.deepEqual(transferred.items, before.items.map(item => ({ ...item, cat: '保留类型' })));
  assert.deepEqual(transferred.planning.demands, before.planning.demands.map(d => ({ ...d, cat: '保留类型' })));
  assert.equal(await page.evaluate(() => activeCat), '保留类型');
  await page.evaluate(project => projectIO.load(project), JSON.parse(JSON.stringify(transferred)));
  assert.deepEqual(await snapshot(), transferred);
  let alert = '';
  page.once('dialog', async dialog => { alert = dialog.message(); await dialog.accept(); });
  await clickDelete('保留类型');
  assert.match(alert, /至少保留一个/);
  assert.deepEqual(await snapshot(), transferred);
  const demandsOnly = structuredClone(fixture);
  demandsOnly.items = [];
  await page.evaluate(project => projectIO.load(project), demandsOnly);
  await clickDelete('旧类型');
  assert.match(await page.$eval('.category-delete-description', el => el.textContent), /0 个摊位、1 条排布需求/);
  await page.select('.category-delete-dialog select', '保留类型');
  await page.click('.category-delete-dialog button[type="submit"]');
  assert.equal((await snapshot()).planning.demands[0].cat, '保留类型');
  assert.deepEqual(errors, []);
  console.log('PASS category deletion: cancel, unused type, explicit transfer, demands-only type, geometry preservation, last type, JSON round-trip, desktop/mobile');
} finally {
  await browser.close();
}
