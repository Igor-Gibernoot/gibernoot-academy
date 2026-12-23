# Option audit (guessable answers, unnamed views)

Rewrites one level's questions to the rules in root `CLAUDE.md` (point 4,
"The right answer must not be guessable from its form", and rule 15, "Name
who holds a view"). One level per session. Pilot: `science-faith-mind`
Level 2 (commit 77959d8), read and approved by Igor; use it as the model.

## Blocks
Split the level's lessons into three blocks of similar size, one agent each.
Every card with options is in scope, plus `own:` or card text that says
"some/many ..." with no name. Card ids, types, numeric answers, option count
and which option is correct do not change.

## Pass rule per block
- `node tools/validate.mjs <course> chNN`: 0 errors, no standout-option or
  unnamed-attribution warning in the block's files.
- `node tools/same-structure.mjs courses/<course>/chNN`: `structure ok`.
- `node tools/shots.mjs` on each changed lesson: no problems.
- Every added name or work is web-checked and logged in `VERIFIED.md`.

## Tell the writing agents (the pilot's first review failed on these)
- A wrong option must be clearly wrong for a careful reader of the lesson,
  not a view a serious thinker defends.
- The correct option is not the only hedged one, the only one with
  "since/because", or the only one without "only/nothing/never/proves".
  Vary which option hedges; do not write wrong ones with "proved".
- Shortening must not drop the nuance that makes the answer right ("likely,
  but not proof" keeps both halves). Read every option aloud: plain,
  natural prose, not telegraphic.
- No loaded wording in the correct option that a fair reader could reject.
- Attribute only what the source says the person argued.

## Review (after all blocks pass)
A fresh Opus agent gets the task, pass rule and changed files. It tries to
guess the answers from form alone (longest option; hedges, absolutes,
length) on every MCQ of the level and reports the score against chance,
lists defensible wrong options, lost nuance and awkward sentences, and spot
checks attributions. It edits nothing. Fix what it confirms, then have the
fixes re-reviewed.

## End
Validate, shots, `STATUS.md` Current bullet, `STATUS.log.md` entry, commit
and push, with scores before and after in the report.
