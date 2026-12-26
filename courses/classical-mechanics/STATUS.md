# Status

## Current (2026-12-14)

- **Course set up (2026-11-20):** trail planned in `course.yaml` (18 chapter levels; exams `exam-partial1` after Level 6, `exam-partial2` after Level 12, `exam-final` after Level 18, all original). Sources: Taylor (Levels 1-13), Goldstein (14-18 and second derivations), Lemos (Noether, integrability, fields); map in `CLAUDE.md`.
- **Sources:** all three converted; level-to-section map confirmed against the contents pages. Taylor and Goldstein are OCR text with per-page markers (`=== PDF page N (book p. B) ===`); verify formulas on the PDF render.
- **Levels 1-5 built and audited**; the Levels 2-5 re-audit is done (2026-12-14). Images: Kepler portrait (Level 4); Level 3 has none.
- **Level 6 built and audited (2026-12-14):** sho, sho-forms, two-dimensions, damped, driven, resonance-proof, fourier, traps, intuition, map, challenge parts 1 and 2.
- **Partial Exam 1 built and audited (2026-12-14):** `exams/partial1.yaml`, Levels 2-6, 5 questions, 10 points, 60 min.
- **Level 7 built (2026-12-14):** shortest-path, euler-lagrange, brachistochrone, first-integrals, traps, intuition, map, challenge parts 1 and 2; audited.
- **Widgets:** one doc per widget in `docs/widgets/` (index in its `README.md`).
- **Widget `linkage-lab` built (2026-12-14):** kinematics, forces, virtual work; `dynamics: true` adds motion, constraint-force, energy and momentum plots (Level 8 presets in its doc).
- **Widget `energy-diagram` extended (2026-12-14):** `type: hoop` with `w` slider and equilibria-against-`w` plot (presets `hoop-*` in its doc, for `ch08-spinning-hoop`).
- **Level 8 built and audited (2026-12-14):** hamilton-principle, generalized, dalembert, spinning-hoop, multipliers, velocity-potential, traps, intuition, map, challenge parts 1 and 2.
- **Level 9 built and audited (2026-12-14):** cyclic, energy-function, equivalent-lagrangians, noether, noether-proof, galilean-boost, traps, intuition, map, challenge parts 1 and 2.
- **Widget `symmetry-lab` built (2026-12-14):** transformation, ghost copy, δL verdict, conserved-quantity and q(t) views; presets per Level 9 stage in its doc.
- **Widget `linkage-lab` extended (2026-12-14):** energy function h (`energyTerms` `h`, layer `energyFunction`); `ch09-energy-function` presets in its doc.
- **Widget `least-action-path` extended (2026-12-14):** second action S′ (added dF/dt via `addTerm`, or Galilean boost with `u` slider); `ch09-equivalent-lagrangians` and `ch09-galilean-boost` presets in its doc.
- **Next unit:** `ch10` (Central Forces and Orbits), first widget planning (which widget cards the level needs, which existing widgets fit), then widget units, then lessons.
- **Option rewrite** (`docs/OPTION_AUDIT.md`, started 2026-12-25): Levels 1-9, then `exams/partial1.yaml`. Done: Levels 1-9. Next: `exams/partial1.yaml`.
- **Exams:** the next unit after Level 6, 12 or 18 is its exam, before the next level's first lesson.
- **Checked facts:** one line per lesson in `VERIFIED.md` (grep, never read whole).
- **Paths:** lessons `courses/classical-mechanics/chNN/`, exams `exams/`.
