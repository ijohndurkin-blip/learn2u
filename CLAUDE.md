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

### Short and snappy
- Each activity takes 1–3 minutes. Keep rounds small (around 3–5 items).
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
- Give choices: which activity next, which character, which order.
- No countdown timers and no time pressure.

### Autism-aware
- Keep the structure predictable: show a visual "what's next" strip and keep the layout consistent.
- No sudden loud sounds. Sound can be muted. No flashing effects.

### ADHD-aware
- Give instant feedback, use small chunks and reward often.

### Rewards
- Pupils earn coins and spend them on character costumes (skins) or new worlds.
- Coins are never purchasable with real money. No ads.
- On completion, the character does a silly dance.
- Avoid streaks, loss-aversion mechanics and "come back or lose it" nudges.

### Character
- Use a recurring mascot character, comparable to how Class Dojo uses Dojo Island characters.
- The character speaks in Standard English.

## Curriculum

- Tag every activity with one or more learning objective IDs mapped to the National Curriculum for England. Show each objective to the teacher in plain words: the teacher must see clearly what each activity teaches (needed for Ofsted).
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

## Teacher view

- Progress per child, per objective: attempts, mastery and the adaptations applied.
- Exportable as evidence for planning and inspection.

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
- Build one game properly before starting another. Deferred until after the pilot:
  - augmented reality
  - extra subjects
  - teacher accounts
