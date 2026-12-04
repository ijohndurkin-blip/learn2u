import { OUTFIT_SLOTS, REACTIONS, type Content } from './types';
import { hasHintTarget, hasPart } from './svg';

/** Parts of the mascot SVG that the animations move. Every theme's mascot needs them. */
export const MASCOT_PARTS = ['pip-body', 'pip-wing-l', 'pip-wing-r', 'pip-eyes', 'pip-lids', 'pip-scarf', 'pip-feet'];

/** Size words may only be used when the picture shows something to compare size against. */
export const SIZE_WORDS = ['big', 'tiny', 'small', 'little', 'huge', 'large', 'giant', 'enormous'];

/** Child-facing lines are invitations or wonderings (PDA-aware). A sentence that starts with one of these is a command. */
export const COMMAND_VERBS = ['look', 'tap', 'find', 'choose', 'pick', 'put', 'drag', 'try', 'press', 'click', 'collect'];

/** No fail or "wrong" wording anywhere a child can see or hear. */
const NEGATIVE_WORDS = /\b(wrong|incorrect|fail|failed|not right)\b/i;

/** The first word of a line, lower-cased, ignoring leading spaces and punctuation. */
function firstWord(line: string): string {
  return (line.match(/[A-Za-z']+/)?.[0] ?? '').toLowerCase();
}

/** The first word of each sentence in a line, so "Can you see it? Tap the fox." is caught as well as a line that starts with "Tap". */
function sentenceStarts(line: string): string[] {
  return line.split(/(?<=[.!?…])\s+/).map(firstWord).filter(Boolean);
}

/** Problems with one line a child sees or hears: fail wording, or a sentence that starts with a command verb. */
export function lineProblems(where: string, field: string, line: string): string[] {
  if (!line.trim()) return [`${where}: ${field} is empty.`];
  if (NEGATIVE_WORDS.test(line)) return [`${where}: ${field} uses fail or "wrong" wording: "${line}".`];
  const command = sentenceStarts(line).find((w) => COMMAND_VERBS.includes(w));
  if (command) return [`${where}: ${field} has a sentence that starts with a command verb ("${command}"). Use a wondering or an invitation: "${line}".`];
  return [];
}

/** Returns a list of problems with the content. An empty list means the content is usable. */
export function validateContent(c: Content): string[] {
  const problems: string[] = [];
  const objectiveIds = new Set(c.objectives.map((o) => o.id));
  const conceptIds = new Set(c.concepts.map((x) => x.id));

  for (const o of c.objectives) {
    if (!o.verified) problems.push(`Objective ${o.id} has not been verified against the source.`);
  }
  for (const concept of c.concepts) {
    for (const id of concept.objectiveIds) {
      if (!objectiveIds.has(id)) problems.push(`Concept ${concept.id} tags unknown objective ${id}.`);
    }
  }
  for (const a of c.activities) {
    if (!conceptIds.has(a.concept)) problems.push(`Activity ${a.id} uses unknown concept ${a.concept}.`);
    if (a.objectiveIds.length === 0) problems.push(`Activity ${a.id} has no objective tags.`);
    for (const id of a.objectiveIds) {
      if (!objectiveIds.has(id)) problems.push(`Activity ${a.id} tags unknown objective ${id}.`);
    }
    if (!c.wordbanks[a.wordbank]) {
      problems.push(`Activity ${a.id} needs word bank "${a.wordbank}", which theme "${c.theme.id}" does not have.`);
    }
  }
  for (const [key, value] of Object.entries(c.theme.lines)) {
    for (const line of Array.isArray(value) ? value : [value]) {
      problems.push(...lineProblems(`Theme ${c.theme.id}`, `line ${key}`, line));
    }
  }
  if (!c.assets[c.theme.mascot.image]) problems.push(`Mascot image ${c.theme.mascot.image} is missing.`);
  const mascotSvg = c.svgs[c.theme.mascot.image];
  if (!mascotSvg) problems.push(`Mascot ${c.theme.mascot.image} must be an SVG.`);
  else {
    for (const part of MASCOT_PARTS) {
      if (!hasPart(mascotSvg, part)) problems.push(`Mascot SVG has no element with class "${part}".`);
    }
  }
  if (!Number.isInteger(c.coinsPerItem) || c.coinsPerItem < 1) problems.push('coinsPerItem must be a whole number of 1 or more.');

  const wardrobeIds = new Set<string>();
  const defaults = c.wardrobe.items.filter((w) => w.default);
  if (defaults.length !== 1 || defaults[0].slot !== 'neck' || defaults[0].price !== 0) {
    problems.push('Wardrobe needs exactly one default item: a free neck item.');
  }
  for (const w of c.wardrobe.items) {
    const where = `Wardrobe item ${w.id}`;
    if (wardrobeIds.has(w.id)) problems.push(`${where}: id is used twice.`);
    wardrobeIds.add(w.id);
    if (!OUTFIT_SLOTS.includes(w.slot)) problems.push(`${where}: unknown slot "${w.slot}".`);
    if (!Number.isInteger(w.price) || w.price < 0) problems.push(`${where}: price must be a whole number of 0 or more.`);
    if (w.slot === 'neck' && !w.scarfColour) problems.push(`${where}: neck items need a scarfColour.`);
    if (w.slot !== 'neck' && (!w.asset || !c.svgs[w.asset])) problems.push(`${where}: SVG asset ${w.asset} is missing.`);
  }

  for (const [name, bank] of Object.entries(c.wordbanks)) {
    for (const item of bank.items) {
      const where = `Word bank ${name}, item ${item.id}`;
      if (!c.assets[item.picture]) problems.push(`${where}: picture ${item.picture} is missing.`);
      else if (!c.svgs[item.picture] || !hasPart(c.svgs[item.picture], 'critter')) {
        problems.push(`${where}: picture must be an SVG with the animal or object in a group with class "critter".`);
      }
      if (!REACTIONS.includes(item.reaction)) problems.push(`${where}: reaction must be one of ${REACTIONS.join(', ')}.`);
      if (item.fits.length < 2) problems.push(`${where}: needs at least 2 fitting words.`);
      if (item.notFits.length < 2) problems.push(`${where}: needs at least 2 non-fitting words.`);
      if (item.phrase.length < 1) problems.push(`${where}: phrase is empty.`);
      for (const w of item.phrase) {
        if (!item.fits.includes(w)) problems.push(`${where}: phrase word "${w}" is not in fits.`);
      }
      const lines: [string, string][] = [
        ['hint', item.hint],
        ['hints.specific', item.hints?.specific ?? ''],
        ['alt', item.alt],
      ];
      for (const [field, line] of lines) problems.push(...lineProblems(where, field, line));
      if (!item.hints?.focus?.length) problems.push(`${where}: hints.focus needs at least one part of the picture.`);
      for (const part of item.hints?.focus ?? []) {
        if (c.svgs[item.picture] && !hasHintTarget(c.svgs[item.picture], part)) {
          problems.push(`${where}: hints.focus "${part}" has no data-hint marker in ${item.picture}.`);
        }
      }
      for (const w of item.fits) {
        if (item.notFits.includes(w)) problems.push(`${where}: "${w}" is in both fits and notFits.`);
      }
      if (!item.sizeComparison) {
        for (const w of [...item.fits, ...item.notFits]) {
          if (SIZE_WORDS.includes(w.toLowerCase())) {
            problems.push(`${where}: size word "${w}" used, but the picture has no size comparison.`);
          }
        }
      }
    }
  }
  return problems;
}
