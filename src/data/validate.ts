import type { Content } from './types';

/** Size words may only be used when the picture shows something to compare size against. */
export const SIZE_WORDS = ['big', 'tiny', 'small', 'little', 'huge', 'large', 'giant', 'enormous'];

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
  if (!c.assets[c.theme.mascot.image]) problems.push(`Mascot image ${c.theme.mascot.image} is missing.`);

  for (const [name, bank] of Object.entries(c.wordbanks)) {
    for (const item of bank.items) {
      const where = `Word bank ${name}, item ${item.id}`;
      if (!c.assets[item.picture]) problems.push(`${where}: picture ${item.picture} is missing.`);
      if (item.fits.length < 2) problems.push(`${where}: needs at least 2 fitting words.`);
      if (item.notFits.length < 2) problems.push(`${where}: needs at least 2 non-fitting words.`);
      if (item.phrase.length < 1) problems.push(`${where}: phrase is empty.`);
      for (const w of item.phrase) {
        if (!item.fits.includes(w)) problems.push(`${where}: phrase word "${w}" is not in fits.`);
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
