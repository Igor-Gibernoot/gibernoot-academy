# Exams (`kind: exam`)

Moved from root `CLAUDE.md`. Read when planning or building an exam. Card format: `docs/LESSON_FORMAT.md`.

6. **Exam** (`exam`, own level, played by `js/exam.js`; format in
`docs/LESSON_FORMAT.md`). **No exam covers more than 6 chapter
levels** (Level 1, the intro, is never covered). With N chapter levels a
course has E = max(2, ⌈(N-1)/6⌉) exams: partial exams after the last
level of each block (its map, review, challenge come first) and the
**final** right after the **last chapter level**. Pick block boundaries
at planning time, as even as the topics allow, each ≤ 6 levels (N ≤ 13:
one partial after ⌈N/2⌉ covering Levels 2 to ⌈N/2⌉, the final covering
the rest; N = 14 to 19: two partials and a final, e.g. after Levels 7,
13, 19). Each exam covers the levels since the previous one. All are
planned in `course.yaml` from the start (levels `exam-partial`, or
`exam-partial1`, `exam-partial2`, … and `exam-final`; no `file:` until
built). **The next unit after such a level is always its exam**, before
the next chapter's first lesson; Current blocks must say so. Built from the professor's exam in `sources/` when there is
one; otherwise **write an original exam** from the course's lessons (same
format and rules, fresh numbers and setting, never a copy of a lesson
example or challenge; check every number twice by script). One session
per exam (its figure widgets first, in their own session). Rules:
- **Faithful** (professor's exam): same questions, point weights
  (`points:` per card, same total), numbers; adapt only the format.
  Original exam: 10 points, ~5 questions of 2 points, 60 minutes (final:
  90 to 180), each question one setting combining concepts of several
  levels, mixing numeric, mcq, build, order cards.
- **Own level** between chapters (`eyebrow`, `hue`), never inside one.
- **Setting card first** (not a question; objects and notation,
  self-contained). Then one card per sub-question, tagged
  `Question N · …`, ids `qN-…`.
- **Written answers become gradable cards**: mcq (also multi-select),
  numeric, build, order. Each wrong option encodes a real mistake with
  `feedback` (shown only in review). Every card has an `explanation`;
  the debrief lists the skills tested.
- **No hints, feedback, or answer-revealing widgets** while answering;
  figures as in the original (static or display-only widgets).
- **`rules:` written for the app** (timer, no feedback until submit, can
  go back, empty counts as wrong, no notes), not copied from paper.
  `minutes:` = the original time.
- Verify every number twice; review shows the right answer per card.
- **No leaks between cards.** The player lets the reader go back, so no
  card may print the answer (or a value that fixes it) of another card. A
  follow-up restates the *given* data, or brings its own fresh data; it
  never says "it takes 2.99 s" after asking for that time.
- Check: validate, shots, and `node tools/exam-check.mjs
  <id>/exams/<file>.yaml` (leak scan; headless run of intro, answering,
  submit, time-up, results, review, exit, with a full score from the key).

## Audit

An exam is audited like a level, in the session that builds it (before the
commit) and again in any audit that touches it: **auditing a course, or a
range of levels, includes every exam covering those levels**; a fix in a
lesson to a formula, convention or wording an exam uses is checked in that
exam too. Card by card:
1. Solve each question from its prompt alone, before reading the answer;
   recompute every number by script, including each `wrong:` value, which
   must follow from the mistake its feedback names.
2. Check every formula in options, feedback and explanations (signs
   included), and that exactly the marked options are true.
3. Check the leaks by reading, not only the scan (it sees numbers, not
   formulas or words, and small integers slip through).
4. Coverage: points and minutes add up, every level of the block is tested,
   nothing from later levels, no number copied from a lesson or challenge,
   and the debrief matches the questions.
5. Run the three checks above, then log one `audit <exam-id>` line in
   `VERIFIED.md` (or the course's log if it has none) and say in
   `STATUS.md` that the exam is audited.
