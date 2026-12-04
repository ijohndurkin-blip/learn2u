import type { CSSProperties } from 'react';

interface InlineSvgProps {
  /** Prepared markup from content.svgs: only the theme's own bundled files are ever passed in. */
  svg: string;
  /** Describes the picture for screen readers. Leave empty for decoration. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/** Draws a theme SVG inline, so CSS can animate its parts (Pip's wings, the robin, the lights). */
export function InlineSvg({ svg, label, className, style }: InlineSvgProps) {
  return (
    <div
      className={`inline-svg${className ? ` ${className}` : ''}`}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
