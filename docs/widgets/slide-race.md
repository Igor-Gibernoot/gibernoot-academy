# `slide-race`
Beads slide without friction on curves leaving A = (0, 0); depth is measured downward, B = `end` is `[X, drop]` in metres.
Three modes: `race` (one bead per curve, timers and places), `wheel` (a rolling wheel draws the cycloid), `release`
(beads let go at different heights run to the lowest point). Code: `js/widgets/slide-race.js` (the header lists every
option). All wording comes from the config (`labels`).

**Curves** (`curves`, race): `line`, `parabola` (level at B; `parabola: start` makes it vertical at A), `circle` (arc
through B, vertical at A), `cycloid` (through B), `custom` (spline through points dragged up and down; `at` = fractions of X,
`custom` = starting depths). `hidden: [..]` draws and names a curve only after Reveal.

**Guessing.** `guess: true` adds a Reveal button; before it nothing moves and no time shows. `times: always` prints the final
times at once (default `arrive`: each timer stops when its bead lands).

**Other keys:** `g`, `rate` (animation speed, 0.5 = half speed), `r` (wheel/release radius; wheel without `r` solves it from
`end`), `thetaMax`, `release` (heights above the lowest point as fractions of 2r), `releaseCurve: cycloid | circle | line`,
`drag: false` (release beads not draggable), `sliders: [g, x, y, r]`, `ranges`, `presets: [{label, ...overrides}]`.

**`show`** (every drawn element): `figure, grid, ceiling, curves, guide, trace, wheel, spoke, rimPoint, contact, centre,
points, endLabels, curveLabels, finishLine, releaseMarks, beads, speed, handles, play, scrub, clock, legend, times, ranking,
readouts, reveal, reset, presets, sliders`. All true except `curveLabels`.

**Physics.** Speed from energy, v = sqrt(2g x drop). Each curve is 1200 straight pieces, each crossed with uniform
acceleration. A curve that asks the bead to climb above its release height reads "does not arrive". For B = (4, 2),
g = 9.8: line 1.429 s, parabola 1.220 s, circle 1.175 s, cycloid 1.140 s. Release on the cycloid, r = 1: 1.004 s from
every height; on the circle 1.077 s (top) to 1.007 s (low); on the chute 1.190 s to 0.264 s.

## Presets by lesson stage

`race` (guess which slide wins; the cycloid stays hidden until Reveal; drag your own curve):
```smoke
guess: true
curves: [line, parabola, circle, cycloid, custom]
hidden: [cycloid]
presets:
  - {label: "B far and low", end: [4, 2]}
  - {label: "B level with A", end: [4, 0]}
  - {label: "B steeply below", end: [2, 2.5]}
```

`wheel` (which path does a point on a rolling rim draw?):
```smoke
mode: wheel
r: 1
sliders: [r]
```

`release` (beads from three heights; the chute and the pendulum arc do not tie):
```smoke
mode: release
guess: true
presets:
  - {label: Cycloid, releaseCurve: cycloid}
  - {label: Circle arc, releaseCurve: circle}
  - {label: Straight chute, releaseCurve: line}
```
