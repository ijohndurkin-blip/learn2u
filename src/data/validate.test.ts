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
});
