import { useEffect, useMemo, useRef, useState } from 'react';
import type { Content, HintLevel, LevelDef, NounPhraseItem } from '../../data/types';
import { chime, speak } from '../../audio/speak';
import { playSfx } from '../../audio/sfx';
import { Mascot } from '../../components/Mascot';
import { Picture } from '../../components/Picture';
import { Slot } from '../../components/Slot';
import { Tile } from '../../components/Tile';
import { WordBank } from '../../components/WordBank';
import { Icon } from '../../components/Icon';
import { useDrag } from '../../dragdrop/useDrag';
import { useTilePlacement } from '../../dragdrop/useTilePlacement';
import { fadeAfterMiss, glowingTile, hintLine, pictureFocus, useHintLadder } from './hints';
import { bankTilesFor, capitalise, expandedPhrase, fillLine, fitsPicture, isPhraseComplete, slotIdsFor, type SlotId } from './check';

interface BuildItProps {
  content: Content;
  item: NounPhraseItem;
  /** The level decides the number of spaces, which words are in the bank, and which hints are used. */
  levelDef: LevelDef;
  /** Called once when the item is finished, with where the reward should fly from and the highest hint step it took. */
  onComplete: (from: Element | null, hintStep: HintLevel) => void;
  /** The child chose to go on to the next item. */
  onNext: () => void;
}

/** Build it, one item: drag (or tap) describing words into the phrase to match the picture. */
export function BuildIt({ content, item, levelDef, onComplete, onNext }: BuildItProps) {
  const { theme, wordClasses, svgs } = content;
  const slotIds: readonly SlotId[] = useMemo(() => slotIdsFor(levelDef.slots ?? 2), [levelDef.slots]);
  const bank = useMemo(() => bankTilesFor(item, levelDef.bank!), [item, levelDef.bank]);
  // At the closest-choices level the wondering hints are spoken only, so they come from the item's own spoken set.
  const hints = useMemo(
    () => (levelDef.hintSet === 'hard' ? { ...item.hints, specific: item.hard.specific } : item.hints),
    [item, levelDef.hintSet],
  );
  const firstHint = levelDef.hintSet === 'hard' ? item.hard.hint : item.hint;
  const placement = useTilePlacement(slotIds);
  const [line, setLine] = useState('');
  const [nudge, setNudge] = useState<{ tile: string; key: number } | null>(null);
  const [cheer, setCheer] = useState(0);
  const [react, setReact] = useState(0);
  const [faded, setFaded] = useState<Set<string>>(new Set());
  // Also kept in a ref, so two misses in the same moment count what has faded so far.
  const fadedRef = useRef<Set<string>>(new Set());
  const ladder = useHintLadder('build');
  const { level } = ladder;
  const phraseRef = useRef<HTMLDivElement>(null);
  const complete = isPhraseComplete(placement.state.slots, slotIds);
  const vars = { noun: item.noun };
  const glow = complete ? null : glowingTile(level, item, placement.placedTiles, slotIds.length);

  useEffect(() => {
    ladder.reset(item.id, 'build');
    const prompt = fillLine(slotIds.length === 1 ? theme.lines.buildPromptOne : theme.lines.buildPrompt, vars);
    setLine(prompt);
    speak(prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Try to put a tile in a slot. A word that doesn't match the picture glides back, with a wondering hint. */
  function attempt(tile: string, slot: SlotId): boolean {
    if (!fitsPicture(item, tile)) {
      setNudge((n) => ({ tile, key: (n?.key ?? 0) + 1 }));
      placement.select(null);
      // One rung up the hint ladder. Rung 1 is the item's own wondering hint.
      const rung = ladder.miss();
      const nowFaded = fadeAfterMiss(rung, fadedRef.current, bank, item, tile);
      fadedRef.current = nowFaded;
      const said = hintLine(rung, hints, firstHint, theme.lines, 'build', nowFaded.size);
      setFaded(nowFaded);
      setLine(said);
      speak(said, rung === 1 && levelDef.hintSet !== 'hard' ? item.audio : null);
      return false;
    }
    placement.place(tile, slot);
    const slots = { ...placement.state.slots };
    for (const id of slotIds) if (slots[id] === tile) slots[id] = null;
    slots[slot] = tile;
    chime();
    playSfx('place');
    setCheer((c) => c + 1);
    if (isPhraseComplete(slots, slotIds)) {
      const hintStep = ladder.complete();
      const phrase = expandedPhrase(item, slotIds.map((id) => slots[id]!));
      const said = `${theme.lines.praise[Math.floor(Math.random() * theme.lines.praise.length)]} ${capitalise(phrase)}.`;
      setLine(said);
      speak(said);
      playSfx('cheer');
      setReact((r) => r + 1);
      onComplete(phraseRef.current, hintStep);
    } else {
      setLine(tile);
      speak(tile);
    }
    return true;
  }

  const drag = useDrag({
    onDragStart: (tile) => speak(tile),
    onDrop: (tile, slotId) => (slotId ? attempt(tile, slotId as SlotId) : false),
  });

  function tapTile(tile: string) {
    if (complete) return;
    // "Let's do it together": the glowing tile goes straight into the first empty space.
    const open = slotIds.find((id) => !placement.state.slots[id]);
    if (tile === glow && open) {
      attempt(tile, open);
      return;
    }
    if (placement.state.selected === tile) {
      placement.select(null);
      return;
    }
    placement.select(tile);
    speak(tile);
  }

  function tapSlot(slot: SlotId) {
    if (complete) return;
    const selected = placement.state.selected;
    if (selected) {
      attempt(selected, slot);
    } else if (placement.state.slots[slot]) {
      placement.remove(slot); // tap a placed word to send it back to the bank
    } else {
      setLine(theme.lines.buildEmptySlot);
      speak(theme.lines.buildEmptySlot);
    }
  }

  return (
    <div className="stage">
      <Picture svg={svgs[item.picture]} alt={item.alt} reaction={item.reaction} reactKey={react} focus={pictureFocus(level, hints, complete, levelDef.pictureHighlight)} />
      <div className="task">
        <Mascot line={line} icon={<Icon name="blocks" />} cheerKey={cheer} />

        <div className="phrase-row" role="group" aria-label={slotIds.length === 1 ? `Describing word for the ${item.noun}` : `Describing words for the ${item.noun}`} ref={phraseRef}>
          <Tile text={item.determiner} wordClass="determiner" styles={wordClasses} fixed />
          {slotIds.map((id) => (
            <Slot
              key={id}
              id={id}
              tile={placement.state.slots[id]}
              wordClass="adjective"
              styles={wordClasses}
              highlighted={drag.overSlot === id || (!!placement.state.selected && !placement.state.slots[id])}
              onTap={() => tapSlot(id)}
            />
          ))}
          <Tile text={item.noun} wordClass="noun" styles={wordClasses} fixed />
        </div>

        <div className={complete ? 'bank-wrap is-resting' : 'bank-wrap'} aria-hidden={complete}>
          <WordBank
            tiles={bank}
            placed={placement.placedTiles}
            selected={placement.state.selected}
            wordClass="adjective"
            styles={wordClasses}
            drag={drag}
            nudge={nudge}
            faded={faded}
            glowing={glow}
            onTap={tapTile}
          />
        </div>

        <div className="next-row">
          {complete && (
            <button type="button" className="next-button" onClick={onNext}>
              <span>{theme.lines.nextItem}</span>
              <Icon name="arrow" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
