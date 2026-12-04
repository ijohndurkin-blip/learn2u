/**
 * Real-browser check of Stage 1 (Spot it + Build it) and Stage 1.5 (rewards and animation).
 * Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/browser-check.cjs [baseUrl] [outDir]
 * Plays a full round of each activity at Chromebook, iPad (touch) and whiteboard sizes,
 * using mouse drag, touch drag and tap-to-place, and reports any request that leaves the site's origin.
 * Also checks: each question is read aloud when it appears, snowflake coins and the round tally,
 * choosing from the "what's next" strip, buying and wearing an outfit (kept after a reload),
 * the teacher gate and reset, calm mode, reduced motion, and that nothing repeats faster than 1 s.
 */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:4173/';
const OUT = process.argv[3] || 'test-results';
const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '../themes/christmas/wordbanks/noun-phrase.json'), 'utf8'));
const items = Object.fromEntries(bank.items.map((i) => [i.noun, i]));
const FORBIDDEN = /\b(wrong|incorrect|fail|failed|game over|lose|lost)\b/i;
const { coinsPerItem } = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/config.json'), 'utf8'));
const wardrobe = JSON.parse(fs.readFileSync(path.join(__dirname, '../themes/christmas/wardrobe.json'), 'utf8'));
const GATE_FACTORS = [6, 7, 8, 9];

/** Records every line handed to speech, so the check can confirm lines are read aloud. */
function spyOnSpeech() {
  window.__spoken = [];
  const synth = window.speechSynthesis;
  const speak = synth.speak.bind(synth);
  synth.speak = (u) => {
    if (u.text) window.__spoken.push(u.text);
    speak(u);
  };
}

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
  await page.waitForFunction(() => document.querySelector('.bubble__text')?.textContent.trim());
  return (await page.locator('.bubble__text').first().textContent()).trim();
}

async function coins(page) {
  return Number(await page.locator('.coin-counter__number').textContent());
}

async function noFlights(page) {
  await page.waitForFunction(() => !document.querySelector('.coin-flight'), null, { timeout: 5000 });
}

/** The current question must be handed to speech when it appears. */
async function expectSpoken(page, text, what) {
  try {
    await page.waitForFunction((t) => window.__spoken.includes(t), text, { timeout: 2000 });
  } catch {
    throw new Error(`${what}: "${text}" was not read aloud`);
  }
}

/** Nothing may repeat faster than once a second (flashing rule: well under 3 changes a second). */
async function checkNoFastLoops(page, where) {
  const fast = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => {
        const t = a.effect.getTiming();
        return t.iterations === Infinity && Number(t.duration) < 1000;
      })
      .map((a) => a.animationName || 'unnamed'),
  );
  assert(fast.length === 0, `${where}: endless animation faster than 1 s: ${fast.join(', ')}`);
}

/** Finishes one Spot it item the quick way. */
async function finishSpotItem(page, tap) {
  await page.waitForSelector('.choices, .task .phrase-row');
  if (await page.locator('.choices').count()) {
    const opts = page.locator('.choices .choice');
    const texts = await opts.allTextContents();
    await tap(opts.nth(texts[0].length > texts[1].length ? 0 : 1));
  } else {
    const tiles = page.locator('.task .phrase-row .tile');
    const n = await tiles.count();
    for (let k = 1; k < n - 1; k++) await tap(tiles.nth(k));
  }
  await page.waitForSelector('.next-button');
}

async function holdGear(page, ms) {
  const c = await centre(page.locator('.gear-button'));
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

async function typeOnPad(page, number) {
  for (const d of String(number)) await page.locator('.numpad button', { hasText: new RegExp(`^${d}$`) }).click();
  await page.locator('.numpad__ok').click();
}

async function gateQuestion(page) {
  const m = (await page.locator('.gate-question').textContent()).match(/(\d+) × (\d+)/);
  const [a, b] = [Number(m[1]), Number(m[2])];
  assert(GATE_FACTORS.includes(a) && GATE_FACTORS.includes(b), `gate question ${a} × ${b} is outside the 6-9 times tables`);
  return a * b;
}

async function calmItem(page, tap, where) {
  const start = await coins(page);
  const snow = await page.locator('.snow-layer--far').evaluate((el) => getComputedStyle(el).animationName);
  assert(snow === 'none', `${where}: snow stands still`);
  await tap(page.locator('main').getByRole('button', { name: 'Spot it' }));
  await finishSpotItem(page, tap);
  assert((await page.locator('.coin-flight').count()) === 0, `${where}: no flying coins`);
  assert((await coins(page)) === start + coinsPerItem, `${where}: snowflakes still earned`);
  await checkNoFastLoops(page, where);
}

/** A device that asks for reduced motion gets calm mode without the teacher doing anything. */
async function runReducedMotion(browser, cfg) {
  const context = await browser.newContext({ ...cfg.options, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const tap = async (loc) => (cfg.drag === 'touch' ? loc.tap() : loc.click());
  await page.goto(BASE);
  await page.waitForSelector('.big-choice');
  assert((await page.locator('.app.is-calm').count()) === 1, 'reduced motion turns calm mode on');
  await calmItem(page, tap, 'reduced motion');
  await context.close();
}

async function run(browser, cfg) {
  const context = await browser.newContext({ ...cfg.options, deviceScaleFactor: 1 });
  await context.addInitScript(spyOnSpeech);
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
  assert((await coins(page)) === 0, 'starts with no snowflakes');
  await checkNoFastLoops(page, 'start');

  // ---- Spot it ----
  await tap(page.locator('main').getByRole('button', { name: 'Spot it' }));
  for (let i = 0; i < 4; i++) {
    await page.waitForSelector('.choices, .task .phrase-row');
    await expectSpoken(page, await bubble(page), `spot ${i}`);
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
    if (i === 0) {
      assert((await page.locator('.coin-flight').count()) > 0, 'snowflakes fly to the counter');
      assert(/react-\d/.test(await page.locator('.picture').getAttribute('class')), 'the pictured animal reacts');
    }
    await shot(`1-spot-${i + 1}`);
    await tap(page.locator('.next-button'));
    await page.waitForSelector('.next-button', { state: 'detached' });
  }
  await page.waitForSelector('.mascot__img.is-dancing');
  assert((await bubble(page)).includes('You spotted them all!'), 'spot celebration line');
  const roundCoins = 4 * coinsPerItem;
  assert((await bubble(page)).includes(`You earned ${roundCoins} snowflakes!`), 'celebration says how many snowflakes');
  assert((await page.locator('.tally').getAttribute('aria-label')) === `You earned ${roundCoins} snowflakes`, 'coin tally');
  assert((await page.locator('.burst').count()) === 1, 'confetti and snow burst');
  await checkNoFastLoops(page, 'celebration');
  await noFlights(page);
  assert((await coins(page)) === roundCoins, `counter shows ${roundCoins} after a round (shows ${await coins(page)})`);
  await page.waitForTimeout(roundCoins * 400 + 500);
  assert((await page.locator('.tally__number').textContent()) === `+${roundCoins}`, 'tally counts up to the total');
  await shot('2-spot-celebrate');

  // ---- Build it ----
  await tap(page.locator('main').getByRole('button', { name: /^Build it/ }));
  for (let i = 0; i < 4; i++) {
    await page.waitForSelector('.word-bank');
    await expectSpoken(page, await bubble(page), `build ${i}`);
    if (i === 0) await checkNoFastLoops(page, 'build');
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
  await noFlights(page);
  assert((await coins(page)) === 2 * roundCoins, 'coins from both rounds are kept');

  // ---- Choosing from the "what's next" strip, part-way through a round ----
  const stripButton = (name) => page.locator('.next-strip__button', { hasText: name });
  await tap(stripButton('Build it'));
  await page.waitForSelector('.word-bank');
  await tap(stripButton('Spot it'));
  await page.waitForSelector('.choices, .task .phrase-row');
  assert((await page.locator('.next-strip li.is-current').textContent()).includes('Spot it'), 'strip shows the chosen activity');
  assert((await coins(page)) === 2 * roundCoins, 'switching activity keeps every snowflake');

  // ---- Pip's wardrobe: buy and wear a scarf ----
  const green = wardrobe.items.find((w) => w.id === 'scarf-green');
  const before = await coins(page);
  await tap(page.locator('.coin-counter'));
  await page.waitForSelector('.wardrobe');
  await expectSpoken(page, 'Want to dress me up? Would you like to try something on?', 'wardrobe welcome');
  await checkNoFastLoops(page, 'wardrobe');
  await checkWording();
  const card = page.locator('.outfit-card', { hasText: green.name });
  await tap(card.locator('.outfit-card__main'));
  assert(
    (await page.locator('.wardrobe .bubble__text').textContent()).includes(`Would you like the ${green.name} for ${green.price} snowflakes?`),
    'buying asks first',
  );
  await shot('5-wardrobe-confirm');
  await tap(card.getByRole('button', { name: 'Yes, please' }));
  await page.waitForSelector('.outfit-card.is-wearing >> text=' + green.name);
  assert((await coins(page)) === before - green.price, 'the price is taken once');
  const scarf = await page.locator('.wardrobe__pip').evaluate((el) => el.style.getPropertyValue('--pip-scarf'));
  assert(scarf.toLowerCase() === green.scarfColour.toLowerCase(), `Pip wears the new scarf (${scarf})`);
  await shot('6-wardrobe-bought');
  await tap(page.getByRole('button', { name: 'Back to playing' }));
  await page.waitForSelector('.wardrobe', { state: 'detached' });
  await page.waitForSelector('.choices, .task .phrase-row'); // back to the same activity

  await page.reload();
  await page.waitForSelector('.big-choice');
  assert((await coins(page)) === before - green.price, 'snowflakes are kept after a reload');
  assert((await page.locator('main .pip').getAttribute('aria-label')).includes(green.name), 'outfit is kept after a reload');

  // ---- Teacher settings: hold 3 s, then a 6-9 times-table question ----
  await holdGear(page, 600);
  assert((await page.locator('.teacher-dialog').count()) === 0, 'a short press does not open teacher settings');
  await holdGear(page, 3300);
  await page.waitForSelector('.gate-question');
  const answer = await gateQuestion(page);
  await typeOnPad(page, answer + 1);
  assert((await page.locator('.teacher-panel').count()) === 0, 'a wrong answer does not open teacher settings');
  await typeOnPad(page, await gateQuestion(page));
  await page.waitForSelector('.teacher-panel');
  await page.getByRole('button', { name: 'Reset coins and outfits on this device' }).click();
  await page.getByRole('button', { name: 'Keep them' }).click();
  assert((await coins(page)) === before - green.price, '"Keep them" keeps everything');
  await page.getByRole('button', { name: 'Reset coins and outfits on this device' }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  assert((await coins(page)) === 0, 'reset after the second confirmation');
  await page.getByRole('switch').click();
  assert((await page.locator('.app.is-calm').count()) === 1, 'calm mode turns on');
  await shot('7-teacher-panel');
  await page.getByRole('button', { name: 'Close' }).click();

  // ---- Calm mode: no flying coins, still snow, still coins ----
  await calmItem(page, tap, 'calm mode');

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
      await runReducedMotion(browser, cfg);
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
