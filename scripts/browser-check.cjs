/**
 * Real-browser check of the describing-words game: Stage 1 (Spot it + Build it), Stage 1.5 (rewards and animation)
 * and Stage 2a (levels and in-session adaptation).
 * Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/browser-check.cjs [baseUrl] [outDir]
 * Plays full 6-item rounds at Chromebook, iPad (touch) and whiteboard sizes, using mouse drag, touch drag and
 * tap-to-place, and reports any request that leaves the site's origin.
 * Stage 2a: the child picks the first picture from 3; the level (read from what is on screen: 2 choices, find the words,
 * one space, two spaces, 6-8 tiles) goes up only at the start of the next round after 3 first-time items, comes back
 * at the next item after 2 items that needed hint step 2 or more, never shows a level or "up/down" wording to the child,
 * the strip shows the type of activity and the flag with nothing to press, the teacher panel shows the level and the
 * session log, the start level is kept after a reload while the log is not, and level 5 gives spoken hints only.
 * Also checks: each question is read aloud when it appears, snowflake coins and the round tally,
 * buying and wearing an outfit (kept after a reload), the teacher gate and reset, calm mode, reduced motion,
 * and that nothing repeats faster than 1 s.
 * Also checks the hint ladder (four misses) at every level, that the picture is clipped to the card's rounded corners,
 * and that Pip sits on a soft circle with an outline.
 * Also checks that the miss-3 and miss-4 lines match what faded and glowed, that every tile, slot, choice and
 * picture button has an accessible name, that Dance is an end marker (not a button), and that no child-facing
 * text says "noun phrase" or starts a sentence with a command.
 */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:4173/';
const OUT = process.argv[3] || 'test-results';
const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '../themes/christmas/wordbanks/noun-phrase.json'), 'utf8'));
const FORBIDDEN = /\b(wrong|incorrect|fail|failed|game over|lose|lost)\b/i;
const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/config.json'), 'utf8'));
const { coinsPerItem } = config;
const ROUND = config.adaptation.roundSize;
const levelDefs = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/levels.json'), 'utf8')).levels;
const SETTINGS_KEY = 'learn2u.settings.v1';
const lines = JSON.parse(fs.readFileSync(path.join(__dirname, '../themes/christmas/theme.json'), 'utf8')).lines;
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

const ITEMS_BY_ALT = Object.fromEntries(bank.items.map((i) => [i.alt, i]));
const COMMAND_START = /^\W*(look|tap|find|choose|pick|put|drag|try|press|click|collect)\b/i;
/** Levels are for teachers: a child never sees or hears a level, or that something is harder or easier or going up or down. */
const LEVEL_TALK = /\b(level|levels|harder|easier|moved up|move up|moving up|moved back|move back|moving back|step up|step down)\b/i;

/** Every hint line a child sees must be an invitation or a wondering, with no fail wording. */
function assertGentle(text, where) {
  assert(!FORBIDDEN.test(text), `${where}: forbidden wording in "${text}"`);
  for (const sentence of text.split(/(?<=[.!?…])\s+/)) assert(!COMMAND_START.test(sentence), `${where}: "${text}" has a sentence that starts with a command`);
  assert(!/noun phrase/i.test(text), `${where}: "${text}" uses teacher wording`);
  assert(!LEVEL_TALK.test(text), `${where}: "${text}" talks about levels`);
}

/** Nothing a child can see or hear (page text and accessible names) may use fail wording, teacher wording or talk about levels. */
async function checkWording(page) {
  const text = await page.locator('body').innerText();
  const bad = text.match(FORBIDDEN);
  assert(!bad, `forbidden wording on screen: ${bad && bad[0]}`);
  const labels = (await page.locator('[aria-label]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).join(' | ');
  assert(!/noun phrase/i.test(`${text} ${labels}`), 'child-facing text says "noun phrase"');
  const talk = `${text} ${labels}`.match(LEVEL_TALK);
  assert(!talk, `child-facing text talks about levels: "${talk && talk[0]}"`);
  assert(!/\bL[1-5]\b|\blevel\s*\d/i.test(`${text} ${labels}`), 'child-facing text shows a level number');
}

/**
 * Every tile, slot, choice and picture button needs an accessible name, and it must start with what the child sees
 * (its word, phrase or label). Returns the number of buttons checked.
 */
async function assertNamed(page, where) {
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('.tile:not(.tile--ghost), .slot, .choice, .picture-choice')].map((el) => ({
      cls: el.className,
      name: el.getAttribute('aria-label') || '',
      text: (el.querySelector('.tile__text') || el).textContent.trim(),
    })),
  );
  assert(rows.length > 0, `${where}: found buttons to name`);
  for (const r of rows) {
    assert(r.name.trim(), `${where}: "${r.text}" (${r.cls}) has no accessible name`);
    if (r.text) assert(r.name.toLowerCase().startsWith(r.text.toLowerCase()), `${where}: name "${r.name}" does not start with its text "${r.text}"`);
  }
  return rows.length;
}

/** Dance is the end of the "what's next" strip: a flag, a dotted line, and nothing to press. */
async function assertDanceMarker(page, where) {
  const end = page.locator('.next-strip li.is-end');
  assert((await end.count()) === 1, `${where}: Dance is the end marker`);
  assert((await end.locator('button, a, [role=button]').count()) === 0, `${where}: Dance is not a button`);
  assert((await end.evaluate((el) => getComputedStyle(el).backgroundColor)) === 'rgba(0, 0, 0, 0)', `${where}: Dance has no button background`);
  assert((await end.evaluate((el) => getComputedStyle(el).pointerEvents)) === 'none', `${where}: Dance cannot be pressed`);
  const line = await end.evaluate((el) => {
    const c = getComputedStyle(el, '::before');
    return { style: c.borderTopStyle, width: parseFloat(c.width) };
  });
  assert(line.style === 'dotted' && line.width > 16, `${where}: a dotted line leads to Dance (${JSON.stringify(line)})`);
  assert((await end.locator('svg').count()) === 1, `${where}: Dance has a finish icon`);
  const next = await end.evaluate((el) => !el.nextElementSibling);
  assert(next, `${where}: Dance is last in the strip`);
}

/**
 * The strip shows the type of activity and the flag, and has nothing to press. Returns the activity label.
 * `done` (optional) is how many items of the round are finished.
 */
async function assertStrip(page, where, expectLabel, done) {
  assert((await page.locator('.next-strip button, .next-strip a, .next-strip [role=button]').count()) === 0, `${where}: nothing in the strip can be pressed`);
  assert((await page.locator('.next-strip li').count()) === 2, `${where}: the strip has the activity and the flag`);
  if (done !== undefined) {
    // The progress text is set just after a screen appears, so give it a moment.
    await page
      .waitForFunction((t) => document.querySelector('.next-strip li')?.textContent.includes(t), `${done} of ${ROUND} done`, { timeout: 2000 })
      .catch(() => undefined);
  }
  const first = (await page.locator('.next-strip li').first().textContent()).trim();
  assert(first.startsWith(expectLabel), `${where}: strip shows "${expectLabel}" (shows "${first}")`);
  if (done !== undefined) assert(first.includes(`${done} of ${ROUND} done`), `${where}: strip says ${done} of ${ROUND} done (says "${first}")`);
  const rest = (await page.locator('.next-strip').innerText()).replace(/\d+ of \d+ done/, '');
  assert(!/\d|level/i.test(rest), `${where}: the strip shows no level number (shows "${rest.trim()}")`);
}

// ---- Reading the level from what is on screen: the check never asks the game for its level ----

/** 1 = two choices, 2 = find the describing words, 3 = one space, 4 = two spaces, 5 = two spaces with 6 to 8 tiles. */
async function levelOnScreen(page) {
  await page.waitForSelector('.choices, .task .phrase-row');
  return page.evaluate(() => {
    if (document.querySelector('.choices')) return 1;
    if (!document.querySelector('.word-bank')) return 2;
    const slots = document.querySelectorAll('.task .phrase-row [data-slot-id]').length;
    const tiles = document.querySelectorAll('.word-bank .tile').length;
    return slots === 1 ? 3 : tiles >= 6 ? 5 : 4;
  });
}

const stepLabel = (level) => (levelDefs[level - 1].activity === 'np-spot' ? 'Spot it' : 'Build it');
const itemOnScreen = async (page) => ITEMS_BY_ALT[await page.locator('.picture__art').getAttribute('aria-label')];

function expectedPrompt(level, item) {
  const key = { 1: 'whichMorePrompt', 2: 'findPrompt', 3: 'buildPromptOne', 4: 'buildPrompt', 5: 'buildPrompt' }[level];
  return lines[key].replace('{noun}', item.noun);
}

/** The wondering hints (rungs 1 and 2) the item should give at this level. */
function expectedHints(level, item) {
  const vars = (t) => t.replace('{noun}', item.noun);
  if (level === 1) return [vars(lines.whichMoreHint), item.hints.specific];
  if (level === 2) return [vars(lines.findHint), item.hints.specific];
  if (level === 5) return [item.hard.hint, item.hard.specific];
  return [item.hint, item.hints.specific];
}

const bankTile = (page, w) => page.locator('.word-bank .tile', { hasText: new RegExp(`^${w}$`) });
const slotEl = (page, id) => page.locator(`[data-slot-id="${id}"]`);

/**
 * Starts a round from the start screen ("Play") or the end of the last round ("Another round"), checks the
 * "which picture first" screen, and picks one of the 3. Returns the alt text of the chosen picture.
 */
async function beginRound(page, tap, pick, where, expectLabel, shot) {
  await tap(page.locator('main').getByRole('button', { name: /^(Play|Another round)$/ }));
  await page.waitForSelector('.picture-choices');
  await expectSpoken(page, lines.choosePicture, `${where}: picture choice`);
  assert((await bubble(page)) === lines.choosePicture, `${where}: Pip asks which picture to start with`);
  const names = await page.locator('.picture-choice').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  assert(names.length === config.adaptation.firstPictureChoices, `${where}: ${config.adaptation.firstPictureChoices} pictures to choose from (${names.length})`);
  assert(new Set(names).size === names.length && names.every((n) => ITEMS_BY_ALT[n]), `${where}: the pictures are different, and each has its description as its name`);
  await assertNamed(page, `${where}: picture choice`);
  await assertStrip(page, `${where}: picture choice`, expectLabel, 0);
  await checkWording(page);
  assert((await page.locator('.picture-choice').first().evaluate((el) => el.getBoundingClientRect().height)) >= 96, `${where}: large touch targets`);
  const fits = await page.locator('.picture-choice').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight;
    }),
  );
  assert(fits.every(Boolean), `${where}: all the pictures to choose from fit on the screen without scrolling (${fits})`);
  if (shot) await shot();
  await tap(page.locator('.picture-choice').nth(pick));
  await page.waitForSelector('.choices, .task .phrase-row');
  return names[pick];
}

/**
 * Plays one item at the level expected on screen, with `misses` wrong tries first (up to 3), and leaves it finished
 * (the "Next one?" button is showing). Checks the task looks like the expected level, that it is read aloud, that each
 * wrong try gets the right wondering, and that level 5 never highlights the picture.
 * Options: level (expected), misses, where, done (items finished so far), drag (a function: place by dragging).
 */
async function playItem(page, tap, o) {
  const misses = o.misses ?? 0;
  const level = await levelOnScreen(page);
  assert(level === o.level, `${o.where}: expected the level ${o.level} task, but the task on screen looks like level ${level}`);
  const item = await itemOnScreen(page);
  assert(item, `${o.where}: unknown picture`);
  const prompt = expectedPrompt(level, item);
  await page.waitForFunction((t) => document.querySelector('.bubble__text')?.textContent.trim() === t, prompt, { timeout: 3000 });
  await expectSpoken(page, prompt, o.where);
  assertGentle(prompt, `${o.where} prompt`);
  await assertNamed(page, o.where);
  await assertStrip(page, o.where, stepLabel(level), o.done);
  await checkWording(page);
  const [firstHint, specificHint] = expectedHints(level, item);
  const hintFor = (n) => (n === 1 ? firstHint : n === 2 ? specificHint : null);
  const checkMiss = async (n) => {
    const said = hintFor(n);
    if (said) {
      await page.waitForFunction((t) => document.querySelector('.bubble__text')?.textContent.trim() === t, said, { timeout: 3000 });
      await expectSpoken(page, said.replace(/…/g, '.'), `${o.where} miss ${n}`);
    }
    assertGentle(await bubble(page), `${o.where} miss ${n}`);
    if (n >= 2 && level === 5) {
      await page.waitForTimeout(450);
      assert((await page.locator('.picture .is-hinted').count()) === 0, `${o.where}: level 5 hints are spoken only, so the picture is not highlighted`);
    }
    if (n === 2 && level < 5) {
      assert((await page.locator('.picture [data-hint].is-hinted').count()) === item.hints.focus.length, `${o.where}: the picture is highlighted from the second hint`);
    }
  };

  if (level === 1) {
    const opts = page.locator('.choices .choice');
    const texts = await opts.allTextContents();
    const longer = texts[0].length > texts[1].length ? 0 : 1;
    for (let m = 1; m <= misses; m++) {
      await tap(opts.nth(1 - longer));
      await checkMiss(m);
    }
    await tap(opts.nth(longer));
  } else if (level === 2) {
    const tiles = page.locator('.task .phrase-row .tile');
    const n = await tiles.count();
    for (let m = 1; m <= misses; m++) {
      await tap(tiles.nth(n - 1)); // the noun is not a describing word
      await checkMiss(m);
    }
    for (let k = 1; k < n - 1; k++) await tap(tiles.nth(k));
    assert((await page.locator('.task .phrase-row .tile.is-found').count()) === n - 2, `${o.where}: all describing words found`);
  } else {
    const slots = level === 3 ? 1 : 2;
    const tileCount = await page.locator('.word-bank .tile').count();
    assert(tileCount === { 3: 4, 4: 5 }[level] || (level === 5 && tileCount >= 6 && tileCount <= 8), `${o.where}: ${tileCount} tiles in the bank at level ${level}`);
    const wrong = (await page.locator('.word-bank .tile').allTextContents()).filter((t) => !item.fits.includes(t));
    assert(wrong.length >= 2, `${o.where}: at least 2 wrong words in the bank`);
    if (level === 5) for (const w of [...item.fits, ...item.notFitsHard]) assert((await bankTile(page, w).count()) === 1, `${o.where}: "${w}" is in the bank at level 5`);
    if (o.drag) {
      assert(misses === 0 || misses === 1, `${o.where}: drag check does one miss at most`);
      if (misses === 1) {
        await o.drag(bankTile(page, wrong[0]), slotEl(page, 'adj1'));
        await page.waitForTimeout(450);
        assert((await bubble(page)) === firstHint, `${o.where}: a wrong word dragged in gives the wondering hint`);
        assert((await slotEl(page, 'adj1').getAttribute('class')).includes('slot--empty'), `${o.where}: a wrong word must not stay`);
        assert((await bankTile(page, wrong[0]).evaluate((el) => el.style.transform)) === '', `${o.where}: the tile glides back`);
        await checkWording(page);
      }
      for (let k = 0; k < slots; k++) {
        await o.drag(bankTile(page, item.phrase[k]), slotEl(page, `adj${k + 1}`));
        await page.waitForTimeout(100);
      }
    } else {
      for (let m = 1; m <= misses; m++) {
        await tap(bankTile(page, wrong[(m - 1) % wrong.length]));
        await tap(slotEl(page, 'adj1'));
        await checkMiss(m);
      }
      for (let k = 0; k < slots; k++) {
        await tap(bankTile(page, item.phrase[k]));
        await tap(slotEl(page, `adj${k + 1}`));
      }
    }
    const said = await bubble(page);
    assert(said.includes(item.noun) && item.phrase.slice(0, slots).every((w) => said.includes(w)), `${o.where}: the finished phrase is read out (${said})`);
  }
  await page.waitForSelector('.next-button');
  return { level, item };
}

async function nextItem(page, tap) {
  await tap(page.locator('.next-button'));
  await page.waitForSelector('.next-button', { state: 'detached' });
}

/** After the last item: the dance, the celebration line, the snowflake total and the strip pointing at the flag. */
async function checkCelebration(page, where, line, roundNumber) {
  await page.waitForSelector('.mascot__img.is-dancing');
  assert((await bubble(page)).includes(line), `${where}: celebration line "${line}"`);
  await assertDanceMarker(page, where);
  assert((await page.locator('.next-strip li.is-end.is-current').count()) === 1, `${where}: the strip points at the Dance marker`);
  const roundCoins = ROUND * coinsPerItem;
  assert((await bubble(page)).includes(`You earned ${roundCoins} snowflakes!`), `${where}: says how many snowflakes (${roundCoins}, the same however many hints were needed)`);
  assert((await page.locator('.tally').getAttribute('aria-label')) === `You earned ${roundCoins} snowflakes`, `${where}: coin tally`);
  await noFlights(page);
  assert((await coins(page)) === roundNumber * roundCoins, `${where}: counter shows ${roundNumber * roundCoins} (shows ${await coins(page)})`);
  const choices = await page.locator('main .big-choice').allTextContents();
  assert(choices.map((t) => t.trim()).join('|') === `${lines.playAgain}|${lines.wardrobeTitle}`, `${where}: the child can choose another round or the wardrobe (${choices})`);
}

async function openTeacherPanel(page) {
  await holdGear(page, 3300);
  await page.waitForSelector('.gate-question');
  await typeOnPad(page, await gateQuestion(page));
  await page.waitForSelector('.teacher-panel');
}

/** A device that asks for reduced motion, or a teacher who turns calm mode on: one item, no flying coins, still snow, still coins. */
async function calmItem(page, tap, where, level) {
  const start = await coins(page);
  const snow = await page.locator('.snow-layer--far').evaluate((el) => getComputedStyle(el).animationName);
  assert(snow === 'none', `${where}: snow stands still`);
  await beginRound(page, tap, 0, where, stepLabel(level));
  await playItem(page, tap, { level, where });
  assert((await page.locator('.coin-flight').count()) === 0, `${where}: no flying coins`);
  assert((await coins(page)) === start + coinsPerItem, `${where}: snowflakes still earned`);
  await checkNoFastLoops(page, where);
}

async function runReducedMotion(browser, cfg) {
  const context = await browser.newContext({ ...cfg.options, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await context.addInitScript(spyOnSpeech);
  const page = await context.newPage();
  const tap = async (loc) => (cfg.drag === 'touch' ? loc.tap() : loc.click());
  await page.goto(BASE);
  await page.waitForSelector('.big-choice');
  assert((await page.locator('.app.is-calm').count()) === 1, 'reduced motion turns calm mode on');
  await calmItem(page, tap, 'reduced motion', 1);
  await context.close();
}

/**
 * The hint ladder at one level: four misses on one item, then the child finishes it themselves for the usual snowflakes.
 * Starts the game at that level through the teacher's saved start level.
 */
async function runLadder(browser, cfg, level) {
  const where = `ladder level ${level}`;
  const context = await browser.newContext({ ...cfg.options, deviceScaleFactor: 1 });
  await context.addInitScript(spyOnSpeech);
  await context.addInitScript(([k, v]) => window.localStorage.setItem(k, v), [SETTINGS_KEY, JSON.stringify({ calm: false, startLevel: level })]);
  const page = await context.newPage();
  const tap = async (loc) => (cfg.drag === 'touch' ? loc.tap() : loc.click());
  const shot = async (n) => page.screenshot({ path: path.join(OUT, `${cfg.name}-ladder-L${level}-${n}.png`) });
  const hinted = (part) => page.locator(`.picture [data-hint="${part}"].is-hinted`);
  const say = async (text, w) => {
    await page.waitForFunction((t) => document.querySelector('.bubble__text')?.textContent.trim() === t, text, { timeout: 3000 });
    await expectSpoken(page, text.replace(/…/g, '.'), w); // speech turns … into a pause
    assertGentle(text, w);
  };
  const focusVisible = async (item, w) => {
    for (const part of item.hints.focus) {
      assert((await hinted(part).count()) === 1, `${w}: "${part}" is highlighted`);
      await page.waitForTimeout(400); // the one fade in
      assert(Number(await hinted(part).evaluate((el) => getComputedStyle(el).opacity)) > 0.5, `${w}: "${part}" can be seen`);
      assert((await hinted(part).evaluate((el) => getComputedStyle(el).animationName)) === 'none', `${w}: highlight is static`);
    }
  };

  await page.goto(BASE);
  await page.waitForSelector('.big-choice');
  await beginRound(page, tap, 0, where, stepLabel(level));
  assert((await levelOnScreen(page)) === level, `${where}: the saved start level is where the game starts`);
  const item = await itemOnScreen(page);
  const [first, specific] = expectedHints(level, item);

  if (level === 1) {
    // Picture card: clipped to the rounded corners. Pip: on a soft circle, with an outline.
    await page.waitForSelector('.picture__art svg');
    assert((await page.locator('.picture__art svg').evaluate((el) => getComputedStyle(el).overflow)) === 'hidden', 'picture is clipped to the card');
    const circle = await page.locator('.mascot .pip').evaluate((el) => {
      const c = getComputedStyle(el, '::before');
      return { radius: c.borderTopLeftRadius, bg: c.backgroundColor, anim: c.animationName, filter: c.filter, shadow: c.boxShadow };
    });
    assert(circle.radius === '50%' && circle.bg !== 'rgba(0, 0, 0, 0)' && circle.bg !== 'rgb(255, 255, 255)', `Pip sits on a soft circle (${JSON.stringify(circle)})`);
    assert(circle.anim === 'none' && circle.filter === 'none' && circle.shadow === 'none', 'the circle is static: no animation, filter or shadow');
    assert((await page.locator('.mascot .pip .pip-outline').count()) === 1, 'Pip has an outline');
    await shot('0-pip-and-picture');
  }
  const start = await coins(page);

  if (level === 1) {
    const opts = page.locator('.choices .choice');
    const texts = await opts.allTextContents();
    const plain = opts.nth(texts[0].length > texts[1].length ? 1 : 0);
    const right = opts.nth(texts[0].length > texts[1].length ? 0 : 1);
    await tap(plain);
    await say(first, `${where} rung 1`);
    assert((await page.locator('.picture .is-hinted').count()) === 0, `${where} rung 1: nothing highlighted yet`);
    await tap(plain);
    await say(specific, `${where} rung 2`);
    await focusVisible(item, `${where} rung 2`);
    await shot('1-rung2');
    await tap(plain);
    await say(lines.spotFadedOne, `${where} rung 3`);
    assert((await page.locator('.choices .choice.is-faded').count()) === 1 && (await plain.getAttribute('class')).includes('is-faded'), `${where} rung 3: the plain phrase fades`);
    assert(!(await right.getAttribute('class')).includes('is-faded'), `${where} rung 3: the right phrase stays clear`);
    await tap(plain); // the faded option can still be tapped
    await say(lines.hintTogether, `${where} rung 4`);
    assert((await right.getAttribute('class')).includes('is-glowing'), `${where} rung 4: the right phrase glows`);
    await assertNamed(page, `${where} rung 4`);
    await checkNoFastLoops(page, `${where} rung 4`);
    await shot('2-rung4');
    await tap(right);
  } else if (level === 2) {
    const tiles = page.locator('.task .phrase-row .tile');
    const n = await tiles.count();
    const noun = tiles.nth(n - 1);
    await tap(noun);
    await say(first, `${where} rung 1`);
    await tap(noun);
    await say(specific, `${where} rung 2`);
    await focusVisible(item, `${where} rung 2`);
    await shot('1-rung2');
    await tap(noun);
    await say(lines.spotFadedSome, `${where} rung 3`);
    assert((await page.locator('.task .phrase-row .tile.is-faded').count()) === 2, `${where} rung 3: the and the noun fade`);
    assert((await page.locator('.task .phrase-row .tile.is-glowing').count()) === 0, `${where} rung 3: nothing glows yet`);
    await tap(noun);
    await say(lines.hintTogether, `${where} rung 4`);
    assert((await tiles.nth(1).getAttribute('class')).includes('is-glowing'), `${where} rung 4: the first describing word glows`);
    await shot('2-rung4');
    await tap(tiles.nth(1));
    assert((await tiles.nth(2).getAttribute('class')).includes('is-glowing'), `${where} rung 4: the next describing word glows`);
    await tap(tiles.nth(2));
  } else {
    const slots = level === 3 ? 1 : 2;
    const wrong = (await page.locator('.word-bank .tile').allTextContents()).filter((t) => !item.fits.includes(t));
    const miss = async (w) => {
      await tap(bankTile(page, w));
      await tap(slotEl(page, 'adj1'));
    };
    await miss(wrong[0]);
    await say(first, `${where} rung 1`);
    assert((await page.locator('.picture .is-hinted').count()) === 0, `${where} rung 1: nothing highlighted yet`);
    await miss(wrong[0]);
    await say(specific, `${where} rung 2`);
    if (level === 5) {
      await page.waitForTimeout(500);
      assert((await page.locator('.picture .is-hinted').count()) === 0, `${where} rung 2: spoken only, so the picture is not highlighted`);
      assert((await page.locator('.picture [data-hint]').evaluateAll((els) => els.filter((e) => Number(getComputedStyle(e).opacity) > 0.01).length)) === 0, `${where} rung 2: no part of the picture can be seen highlighted`);
    } else {
      await focusVisible(item, `${where} rung 2`);
    }
    await shot('1-rung2');
    await miss(wrong[1]);
    await say(lines.buildFadedOne, `${where} rung 3`);
    assert((await page.locator('.word-bank .tile.is-faded').count()) === 1, `${where} rung 3: one wrong tile fades`);
    assert((await bankTile(page, wrong[1]).getAttribute('class')).includes('is-faded'), `${where} rung 3: the tile just tried fades`);
    for (const w of item.fits) {
      if ((await bankTile(page, w).count()) === 0) continue; // the bank at levels 3 and 4 does not always hold every fitting word
      assert(!(await bankTile(page, w).getAttribute('class')).includes('is-faded'), `${where} rung 3: "${w}" stays clear`);
    }
    await miss(wrong[1]); // a faded tile still gets a gentle redirect
    await say(lines.hintTogether, `${where} rung 4`);
    assert((await page.locator('.word-bank .tile.is-faded').count()) === wrong.length, `${where} rung 4: every wrong tile fades (${wrong.length})`);
    assert((await page.locator('.word-bank .tile.is-glowing').count()) === 1, `${where} rung 4: one tile glows`);
    assert((await bankTile(page, item.phrase[0]).getAttribute('class')).includes('is-glowing'), `${where} rung 4: the first phrase word glows`);
    await assertNamed(page, `${where} rung 4`);
    await checkNoFastLoops(page, `${where} rung 4`);
    await shot('2-rung4');
    await tap(page.locator('.word-bank .tile.is-glowing'));
    if (slots === 2) {
      assert(
        (await page.locator('.task .phrase-row .slot--filled').count()) === 1 && (await bankTile(page, item.phrase[1]).getAttribute('class')).includes('is-glowing'),
        `${where} rung 4: the first tap places the word and the next one glows`,
      );
      await tap(page.locator('.word-bank .tile.is-glowing'));
    }
  }
  await page.waitForSelector('.next-button');
  assert((await page.locator('.picture .is-hinted').count()) === 0, `${where}: highlight clears when the item is finished`);
  await noFlights(page);
  assert((await coins(page)) === start + coinsPerItem, `${where}: same snowflakes after the whole ladder`);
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
  const drag = (from, to) => (cfg.drag === 'touch' ? touchDrag(page, cdp, from, to) : mouseDrag(page, from, to));
  const roundCoins = ROUND * coinsPerItem;
  let overflow = false;
  const checkOverflow = async () => {
    overflow = overflow || (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth));
  };

  await page.goto(BASE);
  await page.waitForSelector('.big-choice');
  await shot('0-start');
  await checkWording(page);
  await assertDanceMarker(page, 'start');
  await assertStrip(page, 'start', 'Spot it');
  const startChoices = (await page.locator('main .big-choice').allTextContents()).map((t) => t.trim());
  assert(startChoices.join('|') === `${lines.play}|${lines.wardrobeTitle}`, `start: the child can play or visit the wardrobe (${startChoices})`);
  assert((await page.locator('main').getByRole('button', { name: /^(Spot it|Build it)/ }).count()) === 0, 'start: the child does not choose the type of activity');
  assert((await coins(page)) === 0, 'starts with no snowflakes');
  await checkNoFastLoops(page, 'start');

  // ---- Round 1, at the first level: 3 items right first time plan a move up, which waits for the next round ----
  const chosen = await beginRound(page, tap, 1, 'round 1', 'Spot it', () => shot('1-pictures'));
  await checkOverflow();
  assert((await itemOnScreen(page)).alt === chosen, 'round 1: the picture the child picked comes first');
  const seen = new Set();
  for (let i = 0; i < ROUND; i++) {
    const where = `round 1 item ${i + 1}`;
    const { item } = await playItem(page, tap, { level: 1, misses: i === 3 ? 1 : 0, where, done: i });
    seen.add(item.id);
    if (i === 0) {
      assert((await page.locator('.coin-flight').count()) > 0, 'snowflakes fly to the counter');
      assert(/react-\d/.test(await page.locator('.picture').getAttribute('class')), 'the pictured animal reacts');
      await shot('2-spot-1');
    }
    await nextItem(page, tap);
  }
  assert(seen.size === ROUND, `round 1: ${ROUND} different pictures (${[...seen]})`);
  await checkCelebration(page, 'round 1', 'You spotted them all!', 1);
  assert((await page.locator('.burst').count()) === 1, 'confetti and snow burst');
  await checkNoFastLoops(page, 'celebration');
  await page.waitForTimeout(roundCoins * 400 + 500);
  assert((await page.locator('.tally__number').textContent()) === `+${roundCoins}`, 'tally counts up to the total');
  await shot('3-celebrate');

  // ---- Round 2: the move up starts now (find the describing words). Two items needing hint step 2 move back at once. ----
  await beginRound(page, tap, 0, 'round 2', 'Spot it');
  const plan2 = [
    { level: 2, misses: 2 }, // hint step 2
    { level: 2, misses: 2 }, // hint step 2: back at the very next item
    { level: 1 },
    { level: 1 },
    { level: 1 }, // three first-time items in a row: a move up is planned for round 3
    { level: 1 }, // it waits for the next round
  ];
  for (let i = 0; i < ROUND; i++) {
    await playItem(page, tap, { ...plan2[i], where: `round 2 item ${i + 1}`, done: i });
    if (i === 0) await shot('4-find');
    await nextItem(page, tap);
  }
  await checkCelebration(page, 'round 2', 'You spotted them all!', 2);

  // ---- Teacher panel: current level and this session's log; choose the start level ----
  await openTeacherPanel(page);
  await shot('5-teacher-panel');
  assert((await page.locator('.level-option').count()) === levelDefs.length, 'teacher: every level can be chosen as the start level');
  assert(await page.locator('.level-option input').first().isChecked(), 'teacher: the start level is level 1 until the teacher changes it');
  const panelText = await page.locator('.teacher-panel').innerText();
  assert(/Now at level 1:/.test(panelText) && /Moving up one level at the start of the next round/.test(panelText), `teacher: shows where the game is now and the planned move up (${panelText.slice(0, 200)})`);
  assert(/after 3 pictures in a row finished with no hints/.test(panelText) && /hint step 2 or more/.test(panelText), 'teacher: the rules are explained in plain words');
  assert(/Kept in memory only/.test(panelText), 'teacher: the log says it is not stored');
  const itemRows = page.locator('.session-log tbody tr:not(.session-log__note)');
  assert((await itemRows.count()) === 2 * ROUND, `teacher: ${2 * ROUND} items in the log (${await itemRows.count()})`);
  const cells = async (i) => (await itemRows.nth(i).locator('td').allTextContents()).map((t) => t.trim());
  const rowOf = async (i) => {
    const c = await cells(i);
    return { n: Number(c[0]), level: Number(c[2]), hint: Number(c[3]), change: c[4] };
  };
  assert(JSON.stringify(await Promise.all([0, 1, 2].map(async (i) => (await rowOf(i)).level + ':' + (await rowOf(i)).hint))) === JSON.stringify(['1:0', '1:0', '1:0']), 'teacher: round 1 items 1 to 3 were level 1, hint step 0');
  const r3 = await rowOf(2);
  assert(/^Will move up to .* at the start of the next round: 3 pictures in a row finished with no hints\.$/.test(r3.change), `teacher: why the move up was planned (${r3.change})`);
  assert((await rowOf(3)).hint === 1, 'teacher: the item with one wrong try reached hint step 1');
  const r7 = await rowOf(6);
  const r8 = await rowOf(7);
  assert(r7.level === 2 && r7.hint === 2 && r7.n === 7, `teacher: round 2 item 1 was level 2, hint step 2 (${JSON.stringify(r7)})`);
  assert(/^Moved back to .*: 2 pictures in a row needed hint step 2 or more\.$/.test(r8.change) && r8.level === 2, `teacher: why it moved back (${r8.change})`);
  assert((await rowOf(8)).level === 1, 'teacher: the item after that was level 1');
  const notes = await page.locator('.session-log__note td').allTextContents();
  assert(notes.some((t) => /^Round 1 started at/.test(t)) && notes.some((t) => /^Round 2 started at/.test(t)) && notes.some((t) => /^Moved up to .* for this round, as planned\.$/.test(t)), `teacher: round notes (${notes})`);
  await page.locator('.level-option', { hasText: 'Level 5:' }).locator('input').check();
  await page.waitForFunction(() => /Now at level 5:/.test(document.querySelector('.level-now')?.textContent ?? ''));
  assert(!/Moving up/.test(await page.locator('.level-now').textContent()), 'teacher: choosing a start level clears a planned move up');
  assert((await page.locator('.session-log__note td').allTextContents()).some((t) => /^The teacher set the level to/.test(t)), 'teacher: the change is logged');
  assert(JSON.parse(await page.evaluate((k) => window.localStorage.getItem(k), SETTINGS_KEY)).startLevel === 5, 'teacher: the start level is saved on this device');
  assert(!/pupil|name|code|date/i.test(await page.evaluate((k) => window.localStorage.getItem(k), SETTINGS_KEY)), 'nothing about a pupil is saved');
  await page.getByRole('button', { name: 'Close' }).click();

  // ---- Round 3, from level 5: spoken hints only, then back one level at the next item (Build it) ----
  await beginRound(page, tap, 2, 'round 3', 'Build it', () => shot('6-pictures-l5'));
  const plan3 = [
    { level: 5, misses: 2 },
    { level: 5, misses: 2 }, // back to level 4 for the next item
    { level: 4, misses: 1, drag },
    { level: 4 },
    { level: 4 },
    { level: 4 },
  ];
  for (let i = 0; i < ROUND; i++) {
    await playItem(page, tap, { ...plan3[i], where: `round 3 item ${i + 1}`, done: i });
    if (i === 0) await shot('7-level5');
    await nextItem(page, tap);
  }
  await checkCelebration(page, 'round 3', 'You built it!', 3);
  await shot('8-build-celebrate');
  await checkOverflow();

  // ---- Pip's wardrobe: buy and wear a scarf ----
  const green = wardrobe.items.find((w) => w.id === 'scarf-green');
  const before = await coins(page);
  await tap(page.locator('.coin-counter'));
  await page.waitForSelector('.wardrobe');
  await expectSpoken(page, 'Want to dress me up? Would you like to try something on?', 'wardrobe welcome');
  await checkNoFastLoops(page, 'wardrobe');
  await checkWording(page);
  const card = page.locator('.outfit-card', { hasText: green.name });
  await tap(card.locator('.outfit-card__main'));
  assert(
    (await page.locator('.wardrobe .bubble__text').textContent()).includes(`Would you like the ${green.name} for ${green.price} snowflakes?`),
    'buying asks first',
  );
  await shot('9-wardrobe-confirm');
  await tap(card.getByRole('button', { name: 'Yes, please' }));
  await page.waitForSelector('.outfit-card.is-wearing >> text=' + green.name);
  assert((await coins(page)) === before - green.price, 'the price is taken once');
  const scarf = await page.locator('.wardrobe__pip').evaluate((el) => el.style.getPropertyValue('--pip-scarf'));
  assert(scarf.toLowerCase() === green.scarfColour.toLowerCase(), `Pip wears the new scarf (${scarf})`);
  await shot('10-wardrobe-bought');
  await tap(page.getByRole('button', { name: 'Back to playing' }));
  await page.waitForSelector('.wardrobe', { state: 'detached' });
  await page.waitForSelector('.big-choices'); // back to the same screen

  await page.reload();
  await page.waitForSelector('.big-choice');
  assert((await coins(page)) === before - green.price, 'snowflakes are kept after a reload');
  assert((await page.locator('main .pip').getAttribute('aria-label')).includes(green.name), 'outfit is kept after a reload');
  await assertStrip(page, 'after reload', 'Build it'); // the saved start level is level 5: a Build it activity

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
  assert(await page.locator('.level-option', { hasText: 'Level 5:' }).locator('input').isChecked(), 'the start level is kept after a reload');
  assert(/Now at level 5:/.test(await page.locator('.level-now').textContent()), 'the game starts at the saved level after a reload');
  assert(/Nothing yet/.test(await page.locator('.teacher-panel').innerText()) && (await page.locator('.session-log').count()) === 0, "this session's log is not kept after a reload");
  await page.getByRole('button', { name: 'Reset coins and outfits on this device' }).click();
  await page.getByRole('button', { name: 'Keep them' }).click();
  assert((await coins(page)) === before - green.price, '"Keep them" keeps everything');
  await page.getByRole('button', { name: 'Reset coins and outfits on this device' }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  assert((await coins(page)) === 0, 'reset after the second confirmation');
  assert(await page.locator('.level-option', { hasText: 'Level 5:' }).locator('input').isChecked(), 'resetting coins and outfits leaves the start level alone');
  await page.getByRole('switch').click();
  assert((await page.locator('.app.is-calm').count()) === 1, 'calm mode turns on');
  assert(JSON.parse(await page.evaluate((k) => window.localStorage.getItem(k), SETTINGS_KEY)).startLevel === 5, 'calm mode keeps the start level');
  await shot('11-teacher-panel');
  await page.getByRole('button', { name: 'Close' }).click();

  // ---- Calm mode: no flying coins, still snow, still coins ----
  await calmItem(page, tap, 'calm mode', 5);

  await checkOverflow();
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
      for (const level of [1, 2, 3, 4, 5]) await runLadder(browser, cfg, level);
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
