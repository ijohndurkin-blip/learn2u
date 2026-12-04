# CLAUDE.md — Animates Learning Games (working name)

Adaptive learning games for UK primary pupils with special educational needs (SEND).
Built to be used in classrooms, with a teacher view of each child's progress.

## Pilot target (build for this first)

- **Class:** Year 3 SEND class, working at Year 2 level, low attainment.
- **Common needs in the class:** ADHD, autism, pathological demand avoidance (PDA).
- **Pilot subject:** English — sentence work, punctuation and grammar (the class's weakest area).
- **First release theme:** Christmas. The theme must be a swappable layer (config + assets), so the same game can be re-skinned after Christmas without code changes.
- **Pilot tester:** a teacher friend, using it with her class and sharing it with colleagues. She sees every build before anyone else.

## Current class unit (Autumn 2, Dec 2026)

- Literacy Counts, Read to Write, Year 2: *The Night Gardener* (The Fan Brothers).
- Writing outcome: setting narrative. Purpose: to narrate.
- The unit's focus, from the scheme's Year 2 progression overview:
  - Punctuation:
    - capital letters, full stops, question marks and exclamation marks to demarcate sentences
    - apostrophes for missing letters (contractions)
    - commas in lists
  - Sentence structure:
    - subordination (when, if, that, because)
    - co-ordination (or, and, but)
    - statements, questions and commands
    - expanded noun phrases for description
  - Words: the suffix –ly to turn adjectives into adverbs
  - Text: correct and consistent past and present tense
- Where the class is now (from the teacher, 3 Dec):
  - They have just written the opening of a diary entry about feelings and actions, using similes, subordinating conjunctions and expanded noun phrases.
  - They do not remember what these are. Retention is the problem, not first teaching.
  - They love word banks.
- **Core mechanic: word banks.** Pupils build sentences by dragging colour-coded word tiles from a bank into slots, next to a picture. No typing. Every finished sentence is read aloud.
- **Retrieval, not one-off teaching:**
  - Each concept comes back in short bursts across sessions (spaced repetition), and the adaptive engine re-surfaces whatever a child is shaky on.
  - Each concept has the same visual cue and child-friendly name every time.
  - TODO: get the class's own names and colour codes from the teacher.
- **First game: diary sentence builder**, in this order:
  1. **Noun phrase builder:** pick describing words for a noun to match the picture.
  2. **Simile maker:** complete "as ___ as a ___" from tiles.
  3. **Conjunction joiner:** join two picture cards with when / because / if / that.
  4. **Diary sentence:** combine all three into a first-person, past-tense diary sentence about a feeling or action.

  Do each stage as a "spot it" (recognise) step first, then a "build it" (use) step.
- **Stage 2a (built): five levels for the describing-words stage, with in-session adaptation.** See "Levels and in-session adaptation" under Adaptive learning. The diary sentence (level 6) and the other stages are not built yet.
- **Curriculum note:** "simile" is not a named Year 2 objective in the national curriculum grammar appendix. Tag simile activities to the relevant composition and vocabulary objectives, and verify the mapping against the source before tagging.
- Remaining pilot priorities, after the first game:
  1. sentence demarcation
  2. statement / question / command
  3. commas in lists
  4. contractions
  5. –ly adverbs
  6. tense
- Setting for the pilot content: an original snowy garden at night with Christmas lights. Choose this so the class's setting-description vocabulary (night, moonlight, leaves, shapes, creatures) carries over.
- **Copyright:** do not use the book's title, text, illustrations, characters, place names or art style. Do not use Literacy Counts materials, which are licensed to schools and not for commercial use. All sentences, art and characters in the game must be original.

## Non-negotiable design rules

### No losing, no "wrong"
- No fail states, lives, game-over screens, red crosses, buzzers or "incorrect" messages.
- A wrong answer leads to a gentle redirect or hint and another try, repeated until the child gets it right.
- No winners or losers. No leaderboards. Never compare one pupil with another.

### Hint ladder
Each wrong try on an item moves up one step, and the child always finishes the item themselves:
1. A wondering hint ("I wonder what colour the fox's fur is…").
2. A more specific hint, and a gentle, static highlight on the relevant part of the picture.
3. Easier: wrong options fade, and Pip says what faded ("one" or "some"; "choice" in Spot it, "word" in Build it).
4. "Shall we do it together?": the right one glows ("the glowing one") and the child taps it.

- Faded options stay in place and stay tappable. Nothing is removed.
- The reward is the same at every step: finishing an item earns the same snowflakes whether or not hints were needed.
- The highest step reached on each item is recorded (in memory only, for now) and is the signal the adaptive engine reads.
- **Exception: the closest-choices level (level 5) uses spoken hints only.** Steps 1 and 2 are the item's own `hard` lines, and the picture is never highlighted (`pictureHighlight: false` in `data/levels.json`). Steps 3 and 4 (fade, glow) work as at every other level.

### Short and snappy
- Each activity takes 1–3 minutes. Keep rounds small: a describing-words round is 6 items (`adaptation.roundSize` in `data/config.json`).
- One activity per screen ("widget style"), with large touch targets.

### Minimal writing
- Tap, drag, sort, match and select. No typing for pupils.

### Visual first
- Every instruction has a picture or icon and an audio read-aloud, because pupils read at Year 2 level or below.
- All speech and on-screen text uses Standard English.

### Physical learning
- Add optional movement prompts that tie to the content, e.g. "stand up for a capital letter", "clap for each word". The teacher can switch them on or off.

### Brain breaks and regulation
- Offer short breathing and movement breaks, linked to self-regulation.
- Offer them automatically every few activities, and let the child ask for one at any time.

### PDA-aware
- Use invitational language, not commands ("Want to try this one?" rather than "Do this now").
- **Every child-facing line is an invitation or a wondering, never a command.** That covers theme lines, activity prompts, hints, picture descriptions and accessible names. The content validator (`src/data/validate.ts`) rejects any sentence that starts with a command verb (look, tap, find, choose, pick, put, drag, try, press, click, collect) and any fail or "wrong" wording. Content that fails validation stops the dev server and fails the tests (in production it logs a warning).
- **Say "describing words" to children. "Noun phrase" is for teacher-facing text only** (objectives, teacher panel, reports). The same applies to other terms: give each concept one child-friendly name and use it everywhere a child can see or hear it.
- Give choices: which character, which order, which picture first. The game picks the type of activity from the level (see Adaptive learning), so the child's choices are Play or Pip's wardrobe, "Another round" or Pip's wardrobe, and which of 3 pictures to start a round with.
- No countdown timers and no time pressure.

### Autism-aware
- Keep the structure predictable: show a visual "what's next" strip and keep the layout consistent. The strip shows the type of activity now (Spot it or Build it, with progress dots for the 6 items) and the Dance flag at the end. Nothing in it can be pressed, and it never shows a level.
- No sudden loud sounds. Sound can be muted. No flashing effects. Nothing repeats faster than once a second.

### Calm mode
For children who find movement or noise hard. It switches on when the teacher turns it on (teacher panel, saved on the device) or when the device asks for reduced motion. It changes:
- Falling snow stops and the nearer snow layer is hidden.
- Pip and the pictured animals stop idle movement; a cheer becomes a small tilt and the dance becomes a gentle wiggle.
- No confetti, and snowflake coins do not fly to the counter. The round tally shows its total straight away.
- Glows and highlights are still, not pulsing.
- Sound effects play at half volume and only the snowflake sound plays. Speech is unchanged.
- Snowflakes are earned exactly as before.

### ADHD-aware
- Give instant feedback, use small chunks and reward often.

### Rewards
- Coins are **snowflakes** in the Christmas theme (the coin name comes from the theme). Pupils earn them and spend them on Pip's wardrobe (costumes), or later on new worlds.
- **A fixed number per finished item** (`coinsPerItem` in `data/config.json`), the same whatever the hints or tries. Nothing random.
- Wardrobe prices are fixed whole numbers. Pip always asks before a purchase ("Would you like the green scarf for 6 snowflakes?"). Bought outfits are kept for good. One free neck item (the red scarf) is the default.
- Snowflakes only go down when the child chooses to buy. No streaks, no leaderboards, no loss or "come back or lose it" mechanics, no expiry, no random rewards, no comparison between pupils.
- Never purchasable with real money. No ads.
- Snowflakes and outfits are stored on the device only (localStorage). Only the teacher can reset them, and reset needs a second confirmation.
- On completion of a round, Pip does a silly dance.

### Character
- Use a recurring mascot character, comparable to how Class Dojo uses Dojo Island characters.
- The mascot is **Pip, a small white owl** with a red scarf. The name and design are placeholders until agreed.
- The character speaks in Standard English, in invitations and wonderings.
- **SVG part-naming contract.** All art is inline SVG so CSS can animate its parts. The validator checks these names:
  - Mascot: elements with classes `pip-body`, `pip-wing-l`, `pip-wing-r`, `pip-eyes`, `pip-lids`, `pip-scarf` and `pip-feet` (all required). `pip-outline`, `pip-scarf-tail` and `pip-scarf-wrap` are used by the styles.
  - Pictures for activities: the animal or object sits in a group with class `critter`, and each part a hint can highlight has a `data-hint="name"` marker, which the item's `hints.focus` refers to.
  - Outfits (head and face items) are drawn in the mascot's viewBox (`0 0 200 220`). Scarves only change `--pip-scarf`.
  - All art is original. Ids are scoped by file name when inlined.

## Open questions for the teacher

- **Shared or individual devices?** This decides whether we need the "Who's playing?" picker and per-child rewards, or whether one device is one child.
- **The class's own names and colours for word types** (describing word, naming word, and so on). The current ones are placeholders in `data/concepts.json`.

## Open items

- Wardrobe will run out (about 64 snowflakes total vs 12 per round); add more outfits or a reward world before a multi-week pilot.

## Curriculum

- Tag every activity with one or more learning objective IDs mapped to the National Curriculum for England. Show each objective to the teacher in plain words: the teacher must see clearly what each activity teaches (needed for Ofsted).
- Levels inherit their objective tags from their activity (`data/levels.json` points at an activity in `data/activities.json`), so a level never needs its own tags. The teacher panel shows each level in plain words.
- Keep objectives in a data file (e.g. `/data/objectives.json`), never hard-coded in game logic. A revised national curriculum is due to be published in 2027 for first teaching from September 2028, so objectives must be re-mappable.
- The school's current schemes:
  - Literacy Counts (English)
  - White Rose (maths and science)
  - Read Write Inc (phonics)

  Align vocabulary and sequencing with these schemes where sensible, but never copy their content, characters or materials.
- Source of truth: https://www.gov.uk/government/collections/national-curriculum (English programme of study, Year 2, and Appendix 2: vocabulary, grammar and punctuation). Verify every objective against this source before tagging content.

### Pilot objectives (Year 2 grammar and punctuation — verify against the source)
- Capital letters, full stops, question marks and exclamation marks to demarcate sentences
- Capital letters for names and for the personal pronoun "I"
- Commas to separate items in a list
- Apostrophes for contracted forms and singular possession
- Sentence types: statement, question, exclamation, command
- Expanded noun phrases (e.g. "the big red sleigh")
- Present and past tense used correctly and consistently, including progressive forms
- Joining words: coordination (and, or, but) and subordination (when, if, that, because)

## Adaptive learning

- **Teacher profile questionnaire per child, covering:**
  - working level
  - preferred presentation (visual, audio, movement)
  - session length
  - how often to offer breaks
  - sound on or off
  - things to avoid
  - reward preferences
- **The engine adjusts:**
  - item difficulty
  - how items are presented (fewer choices, more visuals, audio-first)
  - hint timing
  - session length
  - how often breaks are offered
- **The engine uses as signals:**
  - accuracy
  - number of attempts
  - time on task
  - break requests
- **v1 adaptation is rules-based and explainable.** The teacher dashboard shows what the engine changed for each child and why. No black-box decisions about children.

### Levels and in-session adaptation (describing words, Stage 2a: built)
Levels are defined in data (`data/levels.json`, structure only; the words are in the theme's word bank). The numbers are in `data/config.json` under `adaptation`. Both are checked by the content validator.

| Level | Task | Teacher's name |
|---|---|---|
| 1 | Spot it: which tells us more (2 choices) | Which tells us more? (2 choices) |
| 2 | Spot it: find the describing words | Find the describing words |
| 3 | Build it: one space ("the [ ] fox"), bank of 4 | Build with one space |
| 4 | Build it: two spaces, bank of 5 | Build with two spaces |
| 5 | Build it: two spaces, 6 to 8 closer tiles, spoken hints only | Two spaces, closer choices, spoken hints only |

Level 6 (the diary sentence) is not built yet.

- **Start** at level 1, or at the start level the teacher sets in the teacher panel (saved on the device with calm mode). It is a learning *setting*, not a diagnosis.
- **Round:** 6 items at the current level. The child picks which of 3 pictures to start with; the game picks the task type for each item from the level.
- **Up** one level after 3 items in a row finished first time (hint step 0). It is earned during the round and **starts at the next round**. A hint step of 1 or more breaks the run, and **items finished at hint step 3 or 4 never count towards moving up** (the validator rejects an `upMaxHintStep` above 2).
- **Down** one level after 2 items in a row that needed hint step 2 or more. It **starts at the next item**, and it cancels a planned move up.
- Only ever one level at a time, never below level 1 or above level 5. A planned move up never stacks, and a run of items carries on across rounds.
- **No level numbers, no level names and no "up" or "down" messages for children.** They only see the next activity. The validator rejects any child-facing line that says "level", "harder" or "easier", and the browser check looks for level talk on screen and in accessible names.
- **Memory only, no pupil identity.** The level, the runs and the session log live in memory (`src/adaptive/`) and are gone on reload. Only the teacher's start level is saved. The engine adapts to whoever is playing the device.
- **Each item supplies content for levels 1 to 5:** `fits`, `notFits` (levels 3 and 4), `notFitsHard` (level 5), a `phrase`, `hint`, `hints.specific` and `hints.focus` (levels 1 to 4), and `hard.hint` and `hard.specific` (level 5, spoken only). Level 5 distractors are the same kind of word as the right ones, and each is visibly contradicted by the picture; fits plus `notFitsHard` gives a bank of 6 to 8. Never use a word the picture shows on the subject, and avoid colour words that match the string of lights unless the word is a fitting word. Check every distractor against the finished drawing.
- **There are 8 pictures** in the snowy night garden: fox, robin, hedgehog, lantern, cat, snowman, dog and hat. A round uses 6 different ones.
- The teacher panel shows the current level (and a planned move up), the rules in plain words, and this session's log: item, level, hint step reached, any level change and why.

### Adaptive engine plan (per pupil: not built yet)
- Each child has a **level per concept** (not one level overall). Today the level is per device session.
- A concept is **secure** when the child got most of their recent tries right first time, across two or more days.
- **Items finished at hint step 3 or 4 never count towards moving up, and items finished at hint step 4 never count towards secure.** Hints help the child finish, but they are not evidence of retention.
- Spaced retrieval: concepts that are not secure come back in short bursts in later sessions.
- Needs a **"Who's playing?" picker** (teacher-assigned code or nickname, no real names) so progress belongs to a child. Today there is no pupil identity: rewards are per device.
- The teacher sees what changed and why, in plain words.

## Teacher view

- Progress per child, per objective: attempts, mastery and the adaptations applied.
- Exportable as evidence for planning and inspection.
- **Teacher gate** (the gear in the top bar), kept out of pupils' way: press and hold for 3 seconds, then answer a times-table question from the 6, 7, 8 and 9 times tables (pupils may know the 2, 5 and 10 times tables).
- Inside: calm mode, the describing-words start level and this session's log (see Levels and in-session adaptation), and reset of snowflakes and outfits on this device. **Reset needs a second confirmation** ("Reset" or "Keep them").

## Data protection (hard constraints)

- **No real pupil names, dates of birth, photos or addresses.** The teacher assigns a code or nickname to each pupil.
- **Never store diagnoses** (ADHD, autism, PDA or any medical or health information). Store learning-need *settings* instead. Diagnoses are special category health data.
- **No third-party analytics, tracking pixels, ads, social logins or external links reachable by pupils.**
- **Pilot phase:** no accounts and no backend. All profile and progress data stays on the device (localStorage) and can be cleared by the teacher.
- **Before any server-side storage of pupil data:**
  - ICO registration
  - a DPIA
  - a data processing agreement with each school (the school is the controller; we are the processor)
  - UK/EU hosting
  - design reviewed against the ICO Children's Code

## Tech and deployment

- Stack: React + Vite + TypeScript, built as a static site (no backend), deployed to Vercel.
- Deployed to Vercel by John.
- Must run on school Chromebooks, iPads and interactive whiteboards, at whiteboard resolution and on low-spec devices.
- School web filters: self-host all assets (fonts, audio, video). No reliance on YouTube or third-party CDNs.
- Aim for offline-capable after the first load.

## Working rules

- Make minimal change-sets only. No refactoring of unrelated code, no scope creep.
- In Claude Code, edit and commit files directly. Do not paste file contents into chat.
- The ground truth is a real browser check, not tool fetch results.
- When a change introduces a new design rule or decision, update CLAUDE.md in the same pull request.
- Build one game properly before starting another. Deferred until after the pilot:
  - augmented reality
  - extra subjects
  - teacher accounts
