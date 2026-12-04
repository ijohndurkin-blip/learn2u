import { speak } from '../audio/speak';
import { Icon } from './Icon';

export function SpeakButton({ text, label = 'Hear it again' }: { text: string; label?: string }) {
  return (
    <button type="button" className="speak-button" aria-label={label} onClick={() => speak(text)}>
      <Icon name="speaker" size="1.6em" />
    </button>
  );
}
