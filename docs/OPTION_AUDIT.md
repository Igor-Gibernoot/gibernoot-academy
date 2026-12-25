# Option audit (guessable answers, unnamed views)

Rewrites one level's questions to the rules in root `CLAUDE.md` (point 4,
"The right answer must not be guessable from its form", and rule 15, "Name
who holds a view"). Pilot: `science-faith-mind`
Level 2 (commit 77959d8), read and approved by Igor; use it as the model.

## Course run
A session may cover the whole course, one level at a time in order, then the
exams (each only after all the levels it covers). The next level is the one
named in the `STATUS.md` Current bullet; finish each level (all steps below,
including commit and push) before starting the next, so any stop loses at
most the level in progress. If that level has uncommitted changes from a
stopped session, continue from them. Stop when the course is done, a level is
blocked, or usage is close to its limit, and end the report with the prompt
for the next session (the same prompt works, since the state is in
`STATUS.md`).

## Blocks
Split the level's lessons into three blocks of similar size, one agent each.
Every card with options is in scope, plus `own:` or card text that says
"some/many ..." with no name. Card ids, types, numeric answers, option count
and which option is correct do not change.

## Pass rule per block
- `node tools/validate.mjs <course> chNN`: 0 errors, no standout-option or
  unnamed-attribution warning in the block's files.
- `node tools/same-structure.mjs courses/<course>/chNN`: `structure ok`.
- `node tools/form-cues.mjs <course>/chNN <the block's files>`: `form ok`.
  It guesses by reason clauses, trailing clauses, "while/but/yet", hedges,
  absolute words, length and commas, so removing one cue cannot quietly
  create another. It also checks options that are the only one in a question
  to have, or to lack: "not"/n't; "no/never/nothing/none"; open-question words
  ("open", "depends", "disputed"); "separate matter" wording; an "and". It
  lists the questions behind each failure. Fix by rewording wrong and right
  options alike, not by adding filler to reach the number.
- The standard is no clear giveaway. Exact chance rates are not required.
- **Most cautious option.** The reviewer picks, in each question, the option
  that sounds most careful (hedged, limited, open, "not by itself", "a further
  step is needed"), from form and tone alone, ties split, and reports the share
  correct against chance. It passes if at most chance + 0.12 (about 45% with
  three options). To fix, make some correct options flat claims where the
  lesson supports that, and give some wrong options a cautious wording of a
  real mistake (claims too little, leaves open what the lesson settles). Do not
  drop a qualifier that makes the answer true.
- **Fixed order.** Options are always shuffled. Never write `shuffle: false`,
  and word options so that none depends on its position ("the first option",
  "all of the above").
- `form ok` is not enough. Every level still needs a hand review, for cues the
  tool cannot see, stiff "X being / X having" tails, and garbled or
  over-shortened wording. Fixing one cue often creates another.
- The read-back below, done for every changed question.
- `node tools/shots.mjs` on each changed lesson: no problems.
- Every added name or work is web-checked and logged in `VERIFIED.md`.

## Read-back (writers, before reporting)
Read `git diff` for each changed question, old against new:
- **Nothing lost:** every part of the old correct option (both halves of a
  two-part answer, its conditions) is in the new one, or was a reason now
  stated in the `explanation`.
- **No defensible distractor:** for each wrong option, say in one line why it
  is false according to the lesson. If it takes "arguably" or "it depends",
  rewrite it.
- **Feedback matches:** read each option directly followed by its own
  feedback. Moved, reordered or replaced options are where texts get swapped.
- **Prompt still fits:** each option answers the prompt as asked.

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
- Balance reasons: stripping them only from the correct option makes a new
  cue (wrong ones keep "since/because/as", a colon tail or a trailing
  "-ing/which" phrase, the correct one is bare). Within a question, all
  options have such a tail or none do, or the correct one is among those
  that do. The same holds for "while/but/yet" and for qualifiers
  ("depends", "separate", "leaves open").
- Map decoys overlap: if each differs from the correct text in its own
  place, majority wording rebuilds the answer.

## Review (after all blocks pass)
A fresh Opus agent gets the task, pass rule and changed files. It runs
`form-cues` on the whole level and repeats the read-back from `git diff`
(old against new, not only the new text). It tries to
guess the answers from form alone (longest option; hedges, absolutes,
most cautious) on every MCQ of the level and reports the score against chance,
lists defensible wrong options, lost nuance and awkward sentences, and spot
checks attributions. It edits nothing. Fix what it confirms, then have the
fixes re-reviewed.

## End of each level
Validate, `form-cues` on the whole level, shots, `STATUS.md` Current bullet, `STATUS.log.md` entry, commit
and push, with scores before and after in the report.
