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
