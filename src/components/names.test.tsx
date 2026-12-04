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

  it('shows the type of activity and progress in the strip, with nothing to press', () => {
    const html = renderToStaticMarkup(<NextStrip activity="spot" current="activity" progress={{ done: 1, total: 6 }} />);
    expect(buttons(html)).toHaveLength(0);
    expect(html).toMatch(/Spot it/);
    expect(html).toMatch(/1 of 6 done/);
    expect(html).not.toMatch(/Build it/);
    expect(renderToStaticMarkup(<NextStrip activity="build" current="activity" />)).toMatch(/Build it/);
  });

  it('never shows a level in the strip', () => {
    for (const activity of ['spot', 'build'] as const) {
      const text = renderToStaticMarkup(<NextStrip activity={activity} current="activity" progress={{ done: 2, total: 6 }} />).replace(/<[^>]*>/g, ' ');
      expect(text).not.toMatch(/level|harder|easier|\bL\d\b/i);
    }
  });

  it('shows Dance as an end marker with a flag, not a button', () => {
    const html = renderToStaticMarkup(<NextStrip activity="build" current="activity" />);
    expect(html).toMatch(/<li class="is-end">.*Dance/);
    const celebrating = renderToStaticMarkup(<NextStrip activity="build" current="dance" />);
    expect(celebrating).toMatch(/is-current is-end[^>]*aria-current="step"/);
    expect(buttons(celebrating)).toHaveLength(0);
  });
});
