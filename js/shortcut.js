// The shortcut for readers who already know the material: a level challenge or
// an exam passed with enough score marks the covered lessons as known.
import { progress } from './progress.js';

export const PASS = { challenge: 0.5, exam: 0.6 };

// Levels an exam covers: every level since the previous exam (docs/EXAMS.md), never the intro.
export function examLevels(course, examId) {
  let block = [];
  for (const level of course.levels) {
    if ((level.lessons ?? []).some(m => m.kind === 'exam')) {
      if (level.lessons.some(m => m.id === examId)) return block;
      block = [];
    } else if (level.number !== 1) block.push(level);
  }
  return [];
}

export const unfinished = levels => levels.flatMap(l => l.lessons ?? [])
  .filter(m => m.file && m.kind !== 'review' && m.kind !== 'exam' && !progress.lesson(m.id)?.done)
  .map(m => m.id);

// Every built part of the level challenge played with a passing first-try score.
export const challengePassed = level => level.lessons
  .filter(m => m.kind === 'challenge' && m.file)
  .every(m => (progress.lesson(m.id)?.best ?? 0) >= PASS.challenge);

// "Level 3" or "Levels 2 to 5".
export function levelRange(levels) {
  const n = levels.map(l => l.number).filter(x => x != null);
  return n.length > 1 ? `Levels ${n[0]} to ${n.at(-1)}` : `Level ${n[0]}`;
}

// What the box of a challenge or exam says about the shortcut (null: nothing to say).
export function shortcutNote(course, level, meta) {
  if (meta.kind === 'challenge') {
    const parts = level.lessons.filter(m => m.kind === 'challenge').length > 1 ? ' in every part' : '';
    return `Already know ${levelRange([level])}? Score ${PASS.challenge * 100}% or more${parts} and its other lessons are marked as known, without an accuracy score.`;
  }
  if (meta.kind !== 'exam') return null;
  const block = examLevels(course, meta.id);
  return block.length ? `This exam covers ${levelRange(block)}. Score ${PASS.exam * 100}% or more and their unfinished lessons are marked as known, without an accuracy score.` : null;
}
