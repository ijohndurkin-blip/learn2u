/**
 * Real-browser check of Stage 1 (Spot it + Build it).
 * Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/browser-check.cjs [baseUrl] [outDir]
 * Plays a full round of each activity at Chromebook, iPad (touch) and whiteboard sizes,
 * using mouse drag, touch drag and tap-to-place, and reports any request that leaves the site's origin.
 */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:4173/';
const OUT = process.argv[3] || 'test-results';
const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '../themes/christmas/wordbanks/noun-phrase.json'), 'utf8'));
const items = Object.fromEntries(bank.items.map((i) => [i.noun, i]));
const FORBIDDEN = /\b(wrong|incorrect|fail|failed|game over|lose|lost)\b/i;

const CONFIGS = [
  { name: 'chromebook-1366x768', options: { viewport: { width: 1366, height: 768 } }, drag: 'mouse' },
  { name: 'ipad-landscape', options: { ...devices['iPad Pro 11 landscape'] }, drag: 'touch' },
  { name: 'whiteboard-1920x1080', options: { viewport: { width: 1920, height: 1080 } }, drag: 'mouse' },
];

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function centre(locator) {
  const b = await locator.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

async function mouseDrag(page, from, to) {
  const a = await centre(from);
  const b = await centre(to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 12, a.y + 12, { steps: 3 });
  await page.mouse.move(b.x, b.y, { steps: 12 });
  await page.mouse.up();
}

async function touchDrag(page, cdp, from, to) {
  const a = await centre(from);
  const b = await centre(to);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }],
    });
  }
  // Settle over the slot before lifting, like a real finger. (A full-speed release makes Chrome
  // treat it as a fling, and the next tap then only stops the fling.)
  for (let k = 0; k < 3; k++) {
    await page.waitForTimeout(40);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: b.x, y: b.y }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function bubble(page) {
  return (await page.locator('.bubble__text').first().textContent()).trim();
}

async function run(browser, cfg) {
  const context = await browser.newContext({ ...cfg.options, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const origin = new URL(BASE).origin;
  const external = [];
  const errors = [];
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('data:') && !u.startsWith('blob:') && new URL(u).origin !== origin) external.push(u);
  });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const cdp = await context.newCDPSession(page);
  const shot = async (n) => page.screenshot({ path: path.join(OUT, `${cfg.name}-${n}.png`) });
  const tap = async (loc) => (cfg.drag === 'touch' ? loc.tap() : loc.click());
  const checkWording = async () => {
    const text = await page.locator('body').innerText();
    const bad = text.match(FORBIDDEN);
    assert(!bad, `forbidden wording on screen: ${bad && bad[0]}`);
  };

  await page.goto(BASE);
  await page.waitForSelector('.big-choice');
  await shot('0-start');

  // ---- Spot it ----
  await tap(page.locator('main').getByRole('button', { name: 'Spot it' }));
  for (let i = 0; i < 4; i++) {
    await page.waitForSelector('.choices, .task .phrase-row');
    if (await page.locator('.choices').count()) {
      const opts = page.locator('.choices .choice');
      const texts = await opts.allTextContents();
      const longer = texts[0].length > texts[1].length ? 0 : 1;
      await tap(opts.nth(1 - longer)); // the plain phrase first: expect a wondering hint
      assert((await bubble(page)).startsWith('I wonder'), `spot ${i}: expected a wondering hint`);
      await checkWording();
      await tap(opts.nth(longer));
    } else {
      const tiles = page.locator('.task .phrase-row .tile');
      const n = await tiles.count();
      await tap(tiles.nth(n - 1)); // the noun: expect a wondering hint
      assert((await bubble(page)).startsWith('I wonder'), `spot ${i}: expected a wondering hint for the noun`);
      for (let k = 1; k < n - 1; k++) await tap(tiles.nth(k));
      assert((await page.locator('.task .phrase-row .tile.is-found').count()) === n - 2, 'all describing words found');
      assert((await page.locator('.tile--shape-cloud.is-found .tile__icon').count()) === n - 2, 'found tiles show shape + icon');
    }
    await shot(`1-spot-${i + 1}`);
    await tap(page.locator('.next-button'));
    await page.waitForSelector('.next-button', { state: 'detached' });
  }
  await page.waitForSelector('.mascot__img.is-dancing');
  assert((await bubble(page)).includes('You spotted them all!'), 'spot celebration line');
  await shot('2-spot-celebrate');

  // ---- Build it ----
  await tap(page.locator('main').getByRole('button', { name: /^Build it/ }));
  for (let i = 0; i < 4; i++) {
    await page.waitForSelector('.word-bank');
    const label = await page.locator('.task .phrase-row .tile.is-fixed').last().getAttribute('aria-label');
    const item = items[label.split(',')[0]];
    assert(item, `unknown noun in ${label}`);
    const bankTile = (w) => page.locator('.word-bank .tile', { hasText: new RegExp(`^${w}$`) });
    const slot = (id) => page.locator(`[data-slot-id="${id}"]`);
    const notFit = (await page.locator('.word-bank .tile').allTextContents()).find((t) => item.notFits.includes(t));

    if (i === 0 || i === 2) {
      // Drag (mouse on Chromebook/whiteboard, touch on iPad)
      const drag = (from, to) => (cfg.drag === 'touch' ? touchDrag(page, cdp, from, to) : mouseDrag(page, from, to));
      await drag(bankTile(notFit), slot('adj1'));
      await page.waitForTimeout(450);
      assert((await bubble(page)) === item.hint, `build ${i}: non-fitting drag should give the hint`);
      assert((await slot('adj1').getAttribute('class')).includes('slot--empty'), `build ${i}: non-fitting word must not stay`);
      const t = await bankTile(notFit).evaluate((el) => el.style.transform);
      assert(t === '', `build ${i}: tile should glide back (transform "${t}")`);
      await checkWording();
      await drag(bankTile(item.fits[0]), slot('adj1'));
      await page.waitForTimeout(100);
      await drag(bankTile(item.fits[1]), slot('adj2'));
    } else {
      // Tap to place
      await tap(bankTile(notFit));
      await tap(slot('adj1'));
      assert((await bubble(page)) === item.hint, `build ${i}: non-fitting tap should give the hint`);
      await tap(bankTile(item.fits[1]));
      await tap(slot('adj1'));
      await tap(bankTile(item.fits[0]));
      await tap(slot('adj2'));
    }
    await page.waitForSelector('.next-button');
    const said = await bubble(page);
    assert(said.includes(item.noun) && said.includes(item.fits[0]), `build ${i}: completed phrase read out (${said})`);
    await shot(`3-build-${i + 1}`);
    await tap(page.locator('.next-button'));
    await page.waitForSelector('.next-button', { state: 'detached' });
  }
  await page.waitForSelector('.mascot__img.is-dancing');
  assert((await bubble(page)).includes('You built it!'), 'build celebration line');
  await shot('4-build-celebrate');

  // Layout: nothing should overflow the screen sideways.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await context.close();
  return { name: cfg.name, external, errors, overflow };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  let failed = false;
  for (const cfg of CONFIGS) {
    try {
      const r = await run(browser, cfg);
      console.log(
        `PASS ${r.name}: external requests=${r.external.length}${r.external.length ? ' ' + r.external.join(', ') : ''}; console errors=${r.errors.length}${r.errors.length ? ' ' + r.errors.join(' | ') : ''}; horizontal overflow=${r.overflow}`,
      );
      if (r.external.length || r.errors.length || r.overflow) failed = true;
    } catch (e) {
      failed = true;
      console.log(`FAIL ${cfg.name}: ${e.message.split("\n")[0]} @ ${(e.stack.match(/browser-check.cjs:(\d+)/) || [])[1]}`);
    }
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
