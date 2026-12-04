import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadContent } from '../data/load';
import { NextStrip } from './NextStrip';
import { Slot } from './Slot';
import { Tile } from './Tile';

const { wordClasses } = loadContent();

/** Every `<button …>` in some markup, as its attribute text. */
const buttons = (html: string) => [...html.matchAll(/<button\b([^>]*)>/g)].map((m) => m[1]);
const nameOf = (attrs: string) => attrs.match(/aria-label="([^"]*)"/)?.[1];

describe('accessible names', () => {
  it('names a tile after its word, and says what kind of word it is', () => {
    expect(nameOf(buttons(renderToStaticMarkup(<Tile text="fluffy" wordClass="adjective" styles={wordClasses} />))[0])).toBe('fluffy, describing word');
    expect(nameOf(buttons(renderToStaticMarkup(<Tile text="fox" styles={wordClasses} />))[0])).toBe('fox');
  });

  it('names filled and empty slots', () => {
    const empty = renderToStaticMarkup(<Slot id="adj1" tile={null} wordClass="adjective" styles={wordClasses} highlighted={false} onTap={() => {}} />);
    expect(nameOf(buttons(empty)[0])).toBe('Empty space for a describing word');
    const filled = renderToStaticMarkup(<Slot id="adj1" tile="fluffy" wordClass="adjective" styles={wordClasses} highlighted={false} onTap={() => {}} />);
    expect(nameOf(buttons(filled)[0])).toBe('fluffy, describing word');
  });

  it('names each strip button, with progress on the current one', () => {
    const html = renderToStaticMarkup(<NextStrip current="spot" progress={{ done: 1, total: 4 }} onChoose={() => {}} />);
    expect(buttons(html).map(nameOf)).toEqual(['Spot it, 1 of 4 done', 'Build it']);
  });

  it('shows Dance as an end marker with a flag, not a button', () => {
    const html = renderToStaticMarkup(<NextStrip current="build" onChoose={() => {}} />);
    expect(buttons(html)).toHaveLength(2);
    expect(html).toMatch(/<li class="is-end">.*Dance/);
    const celebrating = renderToStaticMarkup(<NextStrip current="dance" onChoose={() => {}} />);
    expect(celebrating).toMatch(/is-current is-end[^>]*aria-current="step"/);
    expect(buttons(celebrating)).toHaveLength(2);
  });
});
