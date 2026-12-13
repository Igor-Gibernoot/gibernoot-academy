# Status

## Current (2026-11-20)

- **Course set up (2026-11-20):** trail planned in `course.yaml` (18 chapter levels; exams `exam-partial1` after Level 6, `exam-partial2` after Level 12, `exam-final` after Level 18, all original). Sources: Taylor (Levels 1-13), Goldstein (14-18 and second derivations), Lemos (Noether, integrability, fields); map in `CLAUDE.md`.
- **Sources:** all three converted; level-to-section map confirmed against the contents pages. Taylor and Goldstein are OCR text with per-page markers (`=== PDF page N (book p. B) ===`); verify formulas on the PDF render.
- **Level 1 fully built and audited (2026-11-24):** prediction, least-action, phase-space, traps, map, challenge (27 cards). Widgets `newton-cannon`, `least-action-path`, `phase-portrait` (docs/widgets/).
- **Level 2 fully built and audited (2026-11-25):** space-time, inertia, third-law, cartesian, polar, polar-proof, traps, intuition, map, challenge (32 cards). Widgets `two-body-push`, `incline-block`, `polar-motion`.
- **Widgets built (details in docs/widgets/):** `drag-fall`, `projectile-drag`, `charge-field` (Level 3); `rocket-exhaust`, `cm-toss`, `ang-mom-area` (Level 4).
- **Level 3 content built** (drag, linear-drag, trajectory, quadratic-drag, magnetic, traps, intuition, map, challenge 32 cards); no images.
- **Level 3 audited (2026-11-26):** Taylor 2.2 render-checked (PDF 59-64); raindrop-at-0.6-m/s wording softened; validate and shots clean.
- **Level 4 content built** (rockets, center-of-mass, angular-momentum with Kepler portrait, many-particles guided proof, traps, intuition, map, challenge 32 cards).
- **Level 4 audited (2026-11-27):** Taylor 3.2-3.5 (PDF 98-107) render-checked, no formula fixes; lesson cross-references by title; Kepler portrait caption softened (identification disputed); Level 2 torque symbol aligned (N). Validate clean.
- **Widget `work-path` built (2026-11-27)** (docs/widgets/work-path.md): field uniform / spring / swirl / shear, roads straight / bent / arc / draggable control, dots, running W = integral F.dr, bar per road, spread readout.
- **Built:** `ch05-work` (Level 5, concept, 21 cards, work-path x2, no image). Line integral, work-KE theorem (both derivations), Taylor's F=(y,2x) three roads.
- **Widget `potential-gradient` built (2026-11-27)** (docs/widgets/potential-gradient.md): F = -grad V (spring, uniform, gravity, softened 1/r; swirl and shear have no V), contours and colour map, probe point with F and grad V, roads with V(A) - V(B) against the work, loop circulation, trajectory with T, V, T + V bars.
- **Built:** `ch05-conservative` (Level 5, concept, 24 cards, potential-gradient x3, no image). Two conditions, V = -integral F.dr, W = V1 - V2, E = T + V, F = -grad V, Delta E = W_nc.
- **Widget `curl-loop` built (2026-11-27)** (docs/widgets/curl-loop.md): rectangle loop (draggable corner, width/height/size sliders, shrink), fields swirl / shear / spring / central / push / bend, work on each of the four edges, circulation, curl x area, ratio.
- **Built:** `ch05-curl-proof` (Level 5, guided proof, 25 cards, curl-loop x2, no image). Closed-road equivalence, rectangle edges to curl, tiling, hole counterexample, F = -grad V gives curl 0, central forces.
- **Widget `energy-diagram` built (2026-11-27)** (docs/widgets/energy-diagram.md): V(x) presets (well, hill, double well, spring, Lennard-Jones, slope, polynomial), draggable E line, allowed region, turning points, equilibria stable / unstable / flat, RK4 ball, bars T, V, E, force arrow, tangent, period and small-oscillation period readouts, x(t) trace.
- **Level 5 content built** (one-dimension, time-from-energy, many-bodies, traps, intuition, map, challenge 30 cards; plus the lessons above).
- **Level 5 audited (2026-11-27):** Taylor 4.1-4.6, 4.9-4.10 already render-checked; cross-references by title; terminology consistent (V, "conservative", work-kinetic-energy theorem); validate clean.
- **Built:** `ch06-sho` (Level 6, concept, 20 cards, energy-diagram x2, no image). Hooke, every minimum is a spring, x'' = -omega^2 x, sin/cos solution, period, energy. Split: phase form, complex form and the bottle go to new node `ch06-sho-forms` (Taylor 5.2 rest, 5.4-5.5 ahead).
- **Widget `phasor-wheel` built (2026-11-27)** (docs/widgets/phasor-wheel.md): rotating arrow A e^{i(wt+phi)}, Re (and Im) traces, sliders A, w, phi, sum mode (z1 + z2 tip to tail, resultant amplitude and phase readout), everything hideable.
- **Built:** `ch06-sho-forms` (Level 6, concept, 24 cards, phasor-wheel x3, no image). A cos(wt - delta), C = B1 - iB2 = A e^{-i delta}, sum of two cosines, floating bottle.
- **Widget `lissajous-lab` built (2026-11-27)** (docs/widgets/lissajous-lab.md): x = Ax cos(wx t), y = Ay cos(wy t - delta), dot, fading trail, full closed curve, x(t) and y(t) strips with projection lines, ratio / type / period readouts, everything hideable.
- **Built:** `ch06-two-dimensions` (Level 6, concept, 24 cards, lissajous-lab x3, harmonograph image). Isotropic F = -kr, line/ellipse by relative phase, L and E, anisotropic Lissajous, quasiperiodic.
- **Widget `damped-regimes` built (2026-11-28)** (docs/widgets/damped-regimes.md): x'' + 2 beta x' + w0^2 x = 0, slider on beta/w0 (0 to 3), x(t) sweep, envelope, overdamped exponentials, (x, v/w0) inset, regime label, readouts (beta, w1, decay time 1/beta, period, Q, crossings); everything hideable.
- **Built:** `ch06-damped` (Level 6, concept, 23 cards, damped-regimes x4, no image). beta = b/2m, three regimes from r = -beta +- sqrt(beta^2 - w0^2), w1, decay time 1/beta, overdamped creep, critical (C1 + C2 t) e^{-beta t}, door closer.
- **Built:** `ch06-driven` (Level 6, concept, 24 cards, oscillator-lab x3 in Taylor notation, no image). Steady state, A, delta, omega_2, Q.
- **Widget `resonance-width` built (2026-11-28)** (docs/widgets/resonance-width.md): A^2 against omega for x'' + 2 beta x' + w0^2 x = f0 cos wt, sliders beta/w0 and w0, half-maximum line, FWHM bracket (exact half-max points), Lorentzian overlay, marker (drag or slider), readouts width, 2 beta, Q, peak; everything hideable.
- **Built:** `ch06-resonance-proof` (Level 6, guided proof, 21 cards, resonance-width x2, quartz-fork image). FWHM ~ 2 beta, exact half-maximum points, Q = w0/2 beta = pi (decay time)/period.
- **Widget `fourier-drive` built (2026-12-13)** (docs/widgets/fourier-drive.md): pulse / square / triangle / saw drive, partial sum, a_n bars, |A_n| bars, steady x(t); sliders N, duty, w0 tau/2pi, beta/w0; presets for the four lesson stages in the doc.
- **Built:** `ch06-fourier` (Level 6, concept, 24 cards, fourier-drive x4, Fourier portrait). Fourier series, coefficients, pulse a_n, response harmonic by harmonic, Table 5.1.
- **Built:** `ch06-traps` (Level 6, traps, 20 cards, no widget, no image).
- **Built:** `ch06-intuition` (Level 6, intuition, 22 cards, no widget, no image).
- **Next unit:** `ch06-map`, then the Level 6 challenge; the exam (`exam-partial1`) comes only after Level 6.
- **Exams:** the next unit after Level 6, 12 or 18 is its exam, before the next level's first lesson.
- **Checked facts:** one line per lesson in `VERIFIED.md` (grep, never read whole).
- **Paths:** lessons `courses/classical-mechanics/chNN/`, exams `exams/`.
