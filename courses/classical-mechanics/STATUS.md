# Status

## Current (2026-12-14)

- **Course set up (2026-11-20):** trail planned in `course.yaml` (18 chapter levels; exams `exam-partial1` after Level 6, `exam-partial2` after Level 12, `exam-final` after Level 18, all original). Sources: Taylor (Levels 1-13), Goldstein (14-18 and second derivations), Lemos (Noether, integrability, fields); map in `CLAUDE.md`.
- **Sources:** all three converted; level-to-section map confirmed against the contents pages. Taylor and Goldstein are OCR text with per-page markers (`=== PDF page N (book p. B) ===`); verify formulas on the PDF render.
- **Levels 1-5 built and audited** (last audit 2026-11-27). Images: Kepler portrait (Level 4); Level 3 has none.
- **Level 6 built and light-audited (2026-12-14):** sho, sho-forms, two-dimensions, damped, driven, resonance-proof, fourier, traps, intuition, map, challenge parts 1 and 2.
- **Partial Exam 1 built (2026-12-14):** `exams/partial1.yaml`, Levels 2-6, 5 questions, 10 points, 60 min.
- **Level 7 built (2026-12-14):** shortest-path, euler-lagrange, brachistochrone, first-integrals, traps, intuition, map, challenge parts 1 and 2; light-audited.
- **Widgets:** one doc per widget in `docs/widgets/` (index in its `README.md`).
- **Widget `linkage-lab` built (2026-12-14):** kinematics, forces, virtual work; `dynamics: true` adds motion, constraint-force, energy and momentum plots (Level 8 presets in its doc).
- **Widget `energy-diagram` extended (2026-12-14):** `type: hoop` with `w` slider and equilibria-against-`w` plot (presets `hoop-*` in its doc, for `ch08-spinning-hoop`).
- **Level 8 built and light-audited (2026-12-14):** hamilton-principle, generalized, dalembert, spinning-hoop, multipliers, velocity-potential, traps, intuition, map, challenge parts 1 and 2.
- **Level 9 started:** `ch09-cyclic` (22 cards), `ch09-energy-function` (23 cards, `ch09/energy-function.yaml`), `ch09-equivalent-lagrangians` (22 cards, `ch09/equivalent-lagrangians.yaml`) `ch09-noether` (24 cards, `ch09/noether.yaml`), `ch09-noether-proof` (22 cards, `ch09/noether-proof.yaml`) `ch09-galilean-boost` (21 cards, `ch09/galilean-boost.yaml`) `ch09-traps` (17 cards, `ch09/traps.yaml`), `ch09-intuition` (16 cards, `ch09/intuition.yaml`) and `ch09-map` (7 boxes, `ch09/map.yaml`) built.
- **Widget `symmetry-lab` built (2026-12-14):** transformation, ghost copy, δL verdict, conserved-quantity and q(t) views; presets per Level 9 stage in its doc.
- **Widget `linkage-lab` extended (2026-12-14):** energy function h (`energyTerms` `h`, layer `energyFunction`); `ch09-energy-function` presets in its doc.
- **Widget `least-action-path` extended (2026-12-14):** second action S′ (added dF/dt via `addTerm`, or Galilean boost with `u` slider); `ch09-equivalent-lagrangians` and `ch09-galilean-boost` presets in its doc.
- **`ch09-challenge` part 1 built** (23 cards, `ch09/challenge.yaml`; problems 1-3).
- **Next unit:** `ch09-challenge-2` (problems 4: two bodies with all space symmetries in uniform gravity; 5: scale symmetry of $V\propto1/r^2$).
- **Exams:** the next unit after Level 6, 12 or 18 is its exam, before the next level's first lesson.
- **Checked facts:** one line per lesson in `VERIFIED.md` (grep, never read whole).
- **Paths:** lessons `courses/classical-mechanics/chNN/`, exams `exams/`.
