/**
 * Gets a theme SVG ready to be placed inline in the page, so CSS can animate its parts.
 * Ids are prefixed with the file name, so two SVGs on screen never share an id,
 * and the SVG is hidden from screen readers (the wrapper carries the description).
 */
export function scopeIds(svg: string, prefix: string): string {
  return svg
    .replace(/\bid="([^"]+)"/g, (_, id: string) => `id="${prefix}-${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id: string) => `url(#${prefix}-${id})`)
    .replace(/href="#([^"]+)"/g, (_, id: string) => `href="#${prefix}-${id}"`);
}

export function prepareSvg(svg: string, fileName: string): string {
  const prefix = fileName.replace(/\.svg$/, '').replace(/[^a-zA-Z0-9-]/g, '-');
  return scopeIds(svg, prefix).replace(/<svg\b([^>]*?)\s*role="img"/, '<svg$1 aria-hidden="true" focusable="false"');
}

/** Does the SVG have a highlight marker with this name (data-hint="...")? */
export function hasHintTarget(svg: string, name: string): boolean {
  return svg.includes(`data-hint="${name}"`);
}

/** Does the SVG have an element with this class? */
export function hasPart(svg: string, className: string): boolean {
  return new RegExp(`class="([^"]*\\s)?${className}(\\s[^"]*)?"`).test(svg);
}
