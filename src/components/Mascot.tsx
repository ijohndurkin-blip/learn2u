import type { ReactNode } from 'react';
import { SpeakButton } from './SpeakButton';

interface MascotProps {
  image: string;
  alt: string;
  line: string;
  icon?: ReactNode;
  dancing?: boolean;
  big?: boolean;
}

/** The mascot with a speech bubble. Every line can be heard again with the speaker button. */
export function Mascot({ image, alt, line, icon, dancing, big }: MascotProps) {
  return (
    <div className={`mascot${big ? ' mascot--big' : ''}`}>
      <img className={`mascot__img${dancing ? ' is-dancing' : ''}`} src={image} alt={alt} draggable={false} />
      <div className="bubble" aria-live="polite">
        {icon && <span className="bubble__icon">{icon}</span>}
        <p className="bubble__text">{line}</p>
        <SpeakButton text={line} />
      </div>
    </div>
  );
}
