import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.env.NEEDFLEA_URL || 'http://localhost:3000');
  await page.waitForFunction(() => window.projectIO && window.plannerUI);
  const result = await page.evaluate(async () => {
    const oldName = '常规摊位', newName = '非手作类-标准摊位';
    const color = { fill: '#9B7FD4', stroke: '#7055b0' };
    await projectIO.load({
      version: 3, metersPerUnit: 1,
      categories: { [oldName]: color, '餐饮摊位': { fill: '#F07A4A', stroke: '#d05530' } },
      items: [
        { id: 1, type: 'booth', cat: oldName, wx: 2, wy: 3, ww: 3, wh: 2 },
        { id: 2, type: 'booth', cat: '餐饮摊位', wx: 8, wy: 3, ww: 2, wh: 2 },
      ],
      planning: { demands: [
        { id: 'standard', cat: oldName, style: 'canopy-yard', width: 3, depth: 2, min: 100, max: 130 },
        { id: 'food', cat: '餐饮摊位', style: 'tent', width: 2, depth: 2, min: 1, max: 10 },
      ] },
    });
    document.querySelector('#btn-planner').click();
    activeCat = oldName;
    const before = projectIO.capture(false);
    const prompt = window.prompt;
    window.prompt = () => newName;
    try { renameCategory(oldName); } finally { window.prompt = prompt; }
    const after = projectIO.capture(false);
    const visibleDemand = document.querySelector('#plan-demands input').value;
    const selected = activeCat;
    await projectIO.load(JSON.parse(JSON.stringify(after)));
    return { before, after, restored: projectIO.capture(false), selected, visibleDemand,
      stats: document.querySelector('#stats-content').textContent,
      legend: document.querySelector('#legend-list').textContent };
  });
  const oldName = '常规摊位', newName = '非手作类-标准摊位';
  const expected = structuredClone(result.before);
  expected.categories[newName] = expected.categories[oldName];
  delete expected.categories[oldName];
  expected.items[0].cat = newName;
  expected.planning.demands[0].cat = newName;
  assert.deepEqual(result.after, expected, 'rename must update booths and planning demands together');
  assert.deepEqual(result.restored, result.after, 'JSON round-trip must retain the renamed category');
  assert.equal(result.selected, newName);
  assert.equal(result.visibleDemand, newName, 'open planning form must refresh');
  assert.ok(result.stats.includes(newName) && !result.stats.includes(oldName));
  assert.ok(result.legend.includes(newName) && !result.legend.includes(oldName));
  assert.deepEqual(errors, []);
  console.log('PASS category rename: booths, demands, active category, open form, stats, legend and JSON round-trip');
  if (process.env.NEEDFLEA_CATEGORY_PROJECT) {
    const project = JSON.parse(await readFile(process.env.NEEDFLEA_CATEGORY_PROJECT, 'utf8'));
    page.setDefaultTimeout(120000);
    await page.setViewport({ width: 1440, height: 1000 });
    await page.click('#plan-close');
    await (await page.$('#load-input')).uploadFile(process.env.NEEDFLEA_CATEGORY_PROJECT);
    await page.waitForFunction(() => booths.getStats().total === 167 &&
      document.querySelector('#tool-hint').textContent.includes('项目已载入'));
    const loaded = await page.evaluate(() => {
      return { stats: booths.getStats(), categories: booths.CAT_COLORS,
        demands: planningData.demands,
        missing: booths.items.filter(i => i.type === 'booth' && !booths.CAT_COLORS[i.cat]).length };
    });
    assert.equal(loaded.stats.total, 167);
    assert.equal(loaded.stats.counts[newName], 88);
    assert.equal(loaded.stats.counts[oldName], undefined);
    assert.equal(loaded.missing, 0);
    assert.deepEqual(loaded.categories, project.categories);
    assert.deepEqual(loaded.demands, project.planning.demands);
    await page.screenshot({ path: '/tmp/needflea-category-repaired.png' });
    assert.deepEqual(errors, []);
    console.log('PASS repaired project: 167 booths, 88 correctly classified, all categories defined, demands retained');
  }
} finally {
  await browser.close();
}
