export type IconName =
  | 'sparkle'
  | 'star'
  | 'none'
  | 'speaker'
  | 'speakerOff'
  | 'magnifier'
  | 'blocks'
  | 'arrow'
  | 'tick'
  | 'dance'
  | 'hand'
  | 'snowflake'
  | 'gear'
  | 'hanger'
  | 'flag';

/** Small inline icons, so nothing is fetched from elsewhere and emoji never vary by device. */
export function Icon({ name, size = '1em' }: { name: IconName; size?: string }) {
  if (name === 'none') return null;
  const common = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, focusable: false } as const;
  switch (name) {
    case 'sparkle':
      return (
        <svg {...common}>
          <path d="M12 2 L14.2 9.8 L22 12 L14.2 14.2 L12 22 L9.8 14.2 L2 12 L9.8 9.8 Z" fill="currentColor" />
        </svg>
      );
    case 'star':
      return (
        <svg {...common}>
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="currentColor" />
        </svg>
      );
    case 'speaker':
    case 'speakerOff':
      return (
        <svg {...common}>
          <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
          {name === 'speaker' ? (
            <path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
          ) : (
            <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
      );
    case 'magnifier':
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="6" stroke="currentColor" strokeWidth="2.5" fill="none" />
          <path d="M14.5 14.5L21 21" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'blocks':
      return (
        <svg {...common}>
          <rect x="3" y="13" width="8" height="8" rx="1.5" fill="currentColor" />
          <rect x="13" y="13" width="8" height="8" rx="1.5" fill="currentColor" opacity="0.7" />
          <rect x="8" y="3" width="8" height="8" rx="1.5" fill="currentColor" opacity="0.85" />
        </svg>
      );
    case 'arrow':
      return (
        <svg {...common}>
          <path d="M4 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'tick':
      return (
        <svg {...common}>
          <path d="M5 12.5l4.5 4.5L19 7" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'dance':
      return (
        <svg {...common}>
          <circle cx="12" cy="5" r="2.5" fill="currentColor" />
          <path d="M12 8v6l-4 6M12 14l4 6M6 9l6 2 6-4" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'snowflake':
      return (
        <svg {...common}>
          <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none">
            <path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" />
            <path d="M9.5 4l2.5 2.5L14.5 4M9.5 20l2.5-2.5 2.5 2.5" />
            <path d="M4.2 10.4l3.4-.9-.9-3.4M19.8 13.6l-3.4.9.9 3.4" />
            <path d="M4.2 13.6l3.4.9-.9 3.4M19.8 10.4l-3.4-.9.9-3.4" />
          </g>
        </svg>
      );
    case 'gear':
      return (
        <svg {...common}>
          <path
            d="M10.3 2h3.4l.5 2.6 1.9.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.9 2.6.5v3.4l-2.6.5-.8 1.9 1.5 2.2-2.4 2.4-2.2-1.5-1.9.8-.5 2.6h-3.4l-.5-2.6-1.9-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.9L2 13.7v-3.4l2.6-.5.8-1.9-1.5-2.2 2.4-2.4 2.2 1.5 1.9-.8z"
            fill="currentColor"
          />
          <circle cx="12" cy="12" r="3.4" fill="var(--icon-hole, #fff)" />
        </svg>
      );
    case 'hanger':
      return (
        <svg {...common}>
          <path
            d="M12 8.5V7.6a2.3 2.3 0 10-2.3-2.3M12 8.5l9 6.4a1.6 1.6 0 01-.9 2.9H3.9a1.6 1.6 0 01-.9-2.9z"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'flag':
      return (
        <svg {...common}>
          <path d="M6 21V3" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M6.5 4.5h12l-3 4.2 3 4.2h-12z" fill="currentColor" />
        </svg>
      );
    case 'hand':
      return (
        <svg {...common}>
          <path
            d="M9 11V4.5a1.5 1.5 0 013 0V10m0-1.5a1.5 1.5 0 013 0V11m0-1a1.5 1.5 0 013 0v4.5A6.5 6.5 0 0111.5 21h-.4a6 6 0 01-4.6-2.2L3.6 15a1.6 1.6 0 012.3-2.2L9 15.5"
            stroke="currentColor"
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
