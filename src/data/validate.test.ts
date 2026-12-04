import { describe, expect, it } from 'vitest';
import { loadContent } from './load';
import { validateContent } from './validate';
import type { Content } from './types';

const c: Content = loadContent();
const problems = (changed: Partial<Content>) => validateContent({ ...c, ...changed }).join(' ');

describe('Stage 1.5 content rules', () => {
  it('needs the mascot parts that the animations move', () => {
    const svgs = { ...c.svgs, [c.theme.mascot.image]: c.svgs[c.theme.mascot.image].replace('pip-lids', 'lids') };
    expect(problems({ svgs })).toMatch(/class "pip-lids"/);
  });

  it('needs each picture to mark its animal or object', () => {
    const svgs = { ...c.svgs, 'robin.svg': c.svgs['robin.svg'].replace('class="critter"', '') };
    expect(problems({ svgs })).toMatch(/item robin: picture must be an SVG/);
  });

  it('only allows known reactions', () => {
    const bank = c.wordbanks['noun-phrase'];
    const items = bank.items.map((i) => (i.id === 'fox' ? { ...i, reaction: 'spin' as never } : i));
    expect(problems({ wordbanks: { 'noun-phrase': { items } } })).toMatch(/item fox: reaction must be one of/);
  });

  it('needs whole-number prices and one free default scarf', () => {
    const items = c.wardrobe.items.map((w) => (w.id === 'antlers' ? { ...w, price: 2.5 } : { ...w, default: false }));
    const out = problems({ wardrobe: { items } });
    expect(out).toMatch(/antlers: price must be a whole number/);
    expect(out).toMatch(/exactly one default item/);
  });

  it('needs an outfit picture for hats and glasses', () => {
    const items = c.wardrobe.items.map((w) => (w.id === 'sunglasses' ? { ...w, asset: 'missing.svg' } : w));
    expect(problems({ wardrobe: { items } })).toMatch(/sunglasses: SVG asset missing.svg is missing/);
  });

  it('needs a fixed whole number of coins per item', () => {
    expect(problems({ coinsPerItem: 0 })).toMatch(/coinsPerItem/);
  });

  it('needs hint lines and a picture part to highlight for every item', () => {
    const bank = c.wordbanks['noun-phrase'];
    const edit = (patch: (i: (typeof bank.items)[number]) => object) => ({
      'noun-phrase': { items: bank.items.map((i) => (i.id === 'fox' ? { ...i, ...patch(i) } : i)) },
    });
    expect(problems({ wordbanks: edit((i) => ({ hints: { ...i.hints, specific: '' } })) })).toMatch(/item fox: hints.specific is empty/);
    expect(problems({ wordbanks: edit((i) => ({ hints: { ...i.hints, focus: [] } })) })).toMatch(/hints.focus needs at least one/);
    expect(problems({ wordbanks: edit((i) => ({ hints: { ...i.hints, focus: ['wings'] } })) })).toMatch(/"wings" has no data-hint marker/);
  });

  it('rejects fail wording in hint lines', () => {
    const bank = c.wordbanks['noun-phrase'];
    const items = bank.items.map((i) => (i.id === 'fox' ? { ...i, hints: { ...i.hints, specific: 'I wonder, was that wrong?' } } : i));
    expect(problems({ wordbanks: { 'noun-phrase': { items } } })).toMatch(/hints.specific uses fail or "wrong" wording/);
  });

  const COMMANDS = ['look', 'tap', 'find', 'choose', 'pick', 'put', 'drag', 'try', 'press', 'click', 'collect'];

  it.each(COMMANDS)('rejects item text with a sentence that starts with the command "%s"', (verb) => {
    const bank = c.wordbanks['noun-phrase'];
    const line = `${verb[0].toUpperCase()}${verb.slice(1)} at the fox.`;
    for (const field of ['hint', 'specific', 'alt'] as const) {
      const items = bank.items.map((i) => {
        if (i.id !== 'fox') return i;
        return field === 'hint' ? { ...i, hint: line } : field === 'alt' ? { ...i, alt: line } : { ...i, hints: { ...i.hints, specific: line } };
      });
      const name = field === 'specific' ? 'hints\\.specific' : field;
      expect(problems({ wordbanks: { 'noun-phrase': { items } } })).toMatch(new RegExp(`item fox: ${name} has a sentence that starts with a command verb \\("${verb}"\\)`));
    }
  });

  it.each(COMMANDS)('rejects a theme line with a sentence that starts with the command "%s"', (verb) => {
    const line = `Can you see it? ${verb[0].toUpperCase()}${verb.slice(1)} the words.`;
    const theme = { ...c.theme, lines: { ...c.theme.lines, buildPrompt: line, praise: ['Yes!', line] } };
    const out = problems({ theme });
    expect(out).toMatch(new RegExp(`line buildPrompt has a sentence that starts with a command verb \\("${verb}"\\)`));
    expect(out).toMatch(new RegExp(`line praise has a sentence that starts with a command verb \\("${verb}"\\)`));
  });

  it('accepts every child-facing line in the Christmas theme as it is', () => {
    expect(problems({})).toBe('');
  });

  it('keeps "noun phrase" out of child-facing lines: it is for teachers only', () => {
    const everyLine = [
      ...Object.values(c.theme.lines).flat(),
      ...c.wordbanks['noun-phrase'].items.flatMap((i) => [i.alt, i.hint, i.hints.specific]),
    ];
    for (const line of everyLine) expect(line).not.toMatch(/noun phrase/i);
    expect(c.theme.lines.buildPrompt).toBe('Would you like to build the {noun}? Which two describing words tell us about it?');
  });

  it('accepts a hint that starts with a wondering or an invitation', () => {
    const bank = c.wordbanks['noun-phrase'];
    const items = bank.items.map((i) => (i.id === 'fox' ? { ...i, hints: { ...i.hints, specific: '“Can you see the fur?”', together: 'Shall we try it together?' } } : i));
    expect(problems({ wordbanks: { 'noun-phrase': { items } } })).toBe('');
  });
});

describe('Stage 2a: levels, adaptation numbers and level content', () => {
  const bank = c.wordbanks['noun-phrase'];
  const withItem = (id: string, patch: object) => ({ 'noun-phrase': { items: bank.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) } });
  const adapt = (patch: object) => problems({ adaptation: { ...c.adaptation, ...patch } });

  it('has 8 pictures, each with content for all five levels', () => {
    expect(bank.items).toHaveLength(8);
    expect(c.levels).toHaveLength(5);
    expect(problems({})).toBe('');
  });

  it('needs levels in order, with known activities and tasks', () => {
    expect(problems({ levels: [c.levels[1], ...c.levels.slice(1)] })).toMatch(/levels must run 1, 2, 3 in order/);
    expect(problems({ levels: c.levels.map((l, i) => (i === 0 ? { ...l, activity: 'nope' } : l)) })).toMatch(/Level 1: unknown activity nope/);
    expect(problems({ levels: c.levels.map((l, i) => (i === 2 ? { ...l, slots: 3 as never } : l)) })).toMatch(/Level 3: a build level has 1 or 2 slots/);
  });

  it('keeps every number in the config sensible', () => {
    expect(adapt({ upMaxHintStep: 3 })).toMatch(/hint step 3 or 4 never count towards moving up/);
    expect(adapt({ upMaxHintStep: 2, downMinHintStep: 2 })).toMatch(/cannot count towards both/);
    expect(adapt({ maxLevel: 6 })).toMatch(/minLevel and maxLevel must sit inside levels 1 to 5/);
    expect(adapt({ defaultStartLevel: 9 })).toMatch(/defaultStartLevel/);
    expect(adapt({ roundSize: 9 })).toMatch(/roundSize 9 needs at least that many different pictures/);
    expect(adapt({ firstPictureChoices: 7 })).toMatch(/firstPictureChoices/);
    expect(adapt({ upAfterInARow: 0 })).toMatch(/1 or more/);
    expect(adapt({ roundSize: 2.5 })).toMatch(/whole number/);
  });

  it('needs a bank of 6 to 8 tiles at the closest-choices level, and closer wrong words that do not fit', () => {
    expect(problems({ wordbanks: withItem('fox', { notFitsHard: ['smooth'] }) })).toMatch(/item fox: the bank at level 5 has 3 words, but needs 6 to 8/);
    expect(problems({ wordbanks: withItem('fox', { notFitsHard: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }) })).toMatch(/item fox: the bank at level 5 has 9 words/);
    expect(problems({ wordbanks: withItem('fox', { notFitsHard: ['smooth', 'spotty', 'grey', 'purple', 'orange'] }) })).toMatch(/item fox: "orange" is in both fits and notFitsHard/);
    expect(problems({ wordbanks: withItem('fox', { notFitsHard: [] }) })).toMatch(/item fox: notFitsHard is empty/);
  });

  it('applies the size-word rule to the closer wrong words too', () => {
    expect(problems({ wordbanks: withItem('fox', { notFitsHard: ['huge', 'spotty', 'grey', 'purple', 'pink'] }) })).toMatch(/item fox: size word "huge" used/);
    expect(problems({ wordbanks: withItem('hedgehog', { notFitsHard: ['big', 'huge', 'smooth', 'fluffy', 'grey'] }) })).toBe('');
  });

  it('needs spoken hints for the closest-choices level, written as wonderings', () => {
    expect(problems({ wordbanks: withItem('fox', { hard: { hint: '', specific: 'x' } }) })).toMatch(/item fox: hard.hint is empty/);
    expect(problems({ wordbanks: withItem('fox', { hard: { hint: 'Look at the fox.', specific: 'I wonder…' } }) })).toMatch(/item fox: hard.hint has a sentence that starts with a command verb \("look"\)/);
    expect(problems({ wordbanks: withItem('fox', { hard: { hint: 'I wonder…', specific: 'Tap the tail.' } }) })).toMatch(/item fox: hard.specific has a sentence that starts with a command verb \("tap"\)/);
  });

  it('keeps levels out of everything a child sees or hears', () => {
    for (const line of ['I wonder which level this is…', 'Shall we try a harder one?', 'Would an easier one be nice?']) {
      const theme = { ...c.theme, lines: { ...c.theme.lines, nextItem: line } };
      expect(problems({ theme })).toMatch(/line nextItem mentions levels or says something is harder or easier/);
      expect(problems({ wordbanks: withItem('fox', { hint: line }) })).toMatch(/item fox: hint mentions levels/);
    }
    const everyLine = [...Object.values(c.theme.lines).flat(), ...bank.items.flatMap((i) => [i.alt, i.hint, i.hints.specific, i.hard.hint, i.hard.specific])];
    for (const line of everyLine) expect(line).not.toMatch(/\b(level|levels|harder|easier)\b/i);
  });

  it('says "describing word" to children in the new lines too', () => {
    expect(c.theme.lines.buildPromptOne).toBe('Would you like to build the {noun}? Which describing word tells us about it?');
    expect(c.theme.lines.choosePicture).toMatch(/^Which picture would you like/);
  });

  it('the level names and help are for teachers: they may say noun phrase, and are not in theme lines', () => {
    for (const l of c.levels) expect(Object.values(c.theme.lines).flat().join(' ')).not.toContain(l.teacherName);
  });
});

