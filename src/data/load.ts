import objectivesFile from '../../data/objectives.json';
import conceptsFile from '../../data/concepts.json';
import activitiesFile from '../../data/activities.json';
import levelsFile from '../../data/levels.json';
import config from '../../data/config.json';
import type { Activity, AdaptationConfig, Concept, Content, LevelDef, Objective, Theme, Wardrobe, WordBank, WordClass, WordClassStyle } from './types';
import { validateContent } from './validate';
import { prepareSvg } from './svg';

const themeFiles = import.meta.glob<Theme>('/themes/*/theme.json', { eager: true, import: 'default' });
const wordbankFiles = import.meta.glob<WordBank>('/themes/*/wordbanks/*.json', { eager: true, import: 'default' });
const assetFiles = import.meta.glob<string>('/themes/*/assets/*', { eager: true, query: '?url', import: 'default' });
/** SVG markup, so Pip, the pictures and outfits can be drawn inline and animated with CSS. */
const svgFiles = import.meta.glob<string>('/themes/*/assets/*.svg', { eager: true, query: '?raw', import: 'default' });
const wardrobeFiles = import.meta.glob<Wardrobe>('/themes/*/wardrobe.json', { eager: true, import: 'default' });

function filesFor<T>(files: Record<string, T>, prefix: string): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [path, value] of Object.entries(files)) {
    if (path.startsWith(prefix)) out[path.slice(prefix.length).replace(/\.json$/, '')] = value;
  }
  return out;
}

export function loadContent(themeId: string = config.activeTheme): Content {
  const theme = themeFiles[`/themes/${themeId}/theme.json`];
  if (!theme) throw new Error(`Theme "${themeId}" not found in /themes.`);

  const content: Content = {
    objectives: objectivesFile.objectives as Objective[],
    concepts: conceptsFile.concepts as Concept[],
    wordClasses: conceptsFile.wordClasses as Record<WordClass, WordClassStyle>,
    activities: activitiesFile.activities as Activity[],
    levels: levelsFile.levels as LevelDef[],
    adaptation: config.adaptation as AdaptationConfig,
    theme,
    wordbanks: filesFor(wordbankFiles, `/themes/${themeId}/wordbanks/`),
    assets: filesFor(assetFiles, `/themes/${themeId}/assets/`),
    svgs: Object.fromEntries(
      Object.entries(filesFor(svgFiles, `/themes/${themeId}/assets/`)).map(([name, svg]) => [name, prepareSvg(svg, name)]),
    ),
    wardrobe: wardrobeFiles[`/themes/${themeId}/wardrobe.json`] ?? { items: [] },
    coinsPerItem: config.coinsPerItem,
  };

  const problems = validateContent(content);
  if (problems.length > 0) {
    const message = `Content problems:\n- ${problems.join('\n- ')}`;
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') throw new Error(message);
    console.warn(message);
  }
  return content;
}
