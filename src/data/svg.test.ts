import { describe, expect, it } from 'vitest';
import { hasPart, prepareSvg, scopeIds } from './svg';

describe('scopeIds', () => {
  it('prefixes ids and every reference to them', () => {
    const svg = '<svg><defs><linearGradient id="sky"/></defs><rect fill="url(#sky)"/><use href="#sky"/></svg>';
    expect(scopeIds(svg, 'robin')).toBe(
      '<svg><defs><linearGradient id="robin-sky"/></defs><rect fill="url(#robin-sky)"/><use href="#robin-sky"/></svg>',
    );
  });

  it('leaves SVGs without ids alone', () => {
    expect(scopeIds('<svg><circle r="2"/></svg>', 'x')).toBe('<svg><circle r="2"/></svg>');
  });
});

describe('prepareSvg', () => {
  it('scopes by file name and hides the inner SVG from screen readers', () => {
    const out = prepareSvg('<svg viewBox="0 0 1 1" role="img"><g id="a"/></svg>', 'fox.svg');
    expect(out).toBe('<svg viewBox="0 0 1 1" aria-hidden="true" focusable="false"><g id="fox-a"/></svg>');
  });
});

describe('hasPart', () => {
  it('finds a class among several', () => {
    expect(hasPart('<path class="pip-scarf pip-scarf-tail"/>', 'pip-scarf-tail')).toBe(true);
    expect(hasPart('<path class="pip-scarf pip-scarf-tail"/>', 'pip-scarf')).toBe(true);
    expect(hasPart('<path class="pip-scarf-tail"/>', 'pip-scarf')).toBe(false);
  });
});
