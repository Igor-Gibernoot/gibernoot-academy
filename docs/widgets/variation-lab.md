# `variation-lab`
A curve y(x) between fixed ends and a functional S = integral of f(y, y') dx. The reader drags control points and S updates
live; optional perturbation y + alpha*eta and panels show S(alpha), the Euler-Lagrange residual, the first integral and the
fundamental lemma. Code: `js/widgets/variation-lab.js` (the header lists every option). All wording comes from the config.

**Functionals** (`functional`): `length`; `time` (y measured **downward**, start at y = 0, extremal cycloid);
`area` (revolution about the x axis, extremal catenary, `which: shallow | deep`, `none` when no catenary joins the ends);
`action` (x is time; `m`, `g` with y up, `k`); `index` (n = `n0` + `kn` y, or `n0` exp(`kn` y) with `nType: exp`).

**Config:** `ends [[x0,y0],[x1,y1]]`, `xRange`, `yRange`, `equal` (true except action), `points` (0 to 7) or `at: [x..]`,
`start: line | true | parabola | [values at the control points]`, `sag` (parabola offset at the middle, in y),
`eta: sine | poly | bump | {type, amp, mode, center, width}`, `alpha`, `alphaRange`, `gFunc: el | [values]`,
`panels: [S, el, first, lemma]`, `sRange`, `elRange`, `firstRange`, `sliders: [alpha, center, width, mode, g, m, k, n0, kn]`
(default `[alpha]` with `eta`), `ranges`, `readouts: [S, Strue, diff, slope, integral, H, disks]` (default `[S]`),
`hideTrue`, `presets: [{label, start, sag, alpha, eta, g, m, k, n0, kn, which}]`, `units: {S}`, `digits`, `labels`.

**`show`** (every drawn element): `figure, curve, base, points, ends, endLabels, grid, axes, axisLabels, mirror, trueCurve,
reveal, snap, reset, presets, readouts, sliders, titles, ticks, zero, marker, tangent, gCurve, etaCurve, gEta`. All true
except `mirror` and `snap`. `endLabels` draws `labels.start` and `labels.end`, empty by default.

**Notes.** Dragging adds a spline on top of the starting formula, so `start: 'true'` is the exact extremal (residual zero,
first integral flat) until a point is moved. Residual sign: df/dy - d/dx df/dy', so dS/dalpha = integral of residual*eta.
The residual and first-integral panels skip 1% at each end and clip large values. Set `elRange`/`firstRange` to hold the
scale fixed while the reader drags.

## Presets by use

Shortest path, first contact (drag and watch the length; no S(alpha), line hidden until Reveal):
```smoke
functional: length
start: parabola
sag: 1.2
hideTrue: true
readouts: [S, Strue]
```

Shortest path, wiggle the line (S(alpha) flat at alpha = 0); a preset switches to a bent base curve:
```smoke
functional: length
start: 'true'
eta: sine
points: 0
alpha: 0.6
panels: [S]
readouts: [S, slope]
presets:
  - {label: Around the line, start: line}
  - {label: Around a parabola, start: parabola, sag: 1}
```

Euler-Lagrange: S'(0) and the residual on a right and a wrong curve (here the brachistochrone):
```smoke
functional: time
ends: [[0, 0], [4, 2]]
start: line
points: 0
eta: sine
panels: [S, el]
readouts: [S, slope]
presets:
  - {label: Straight ramp, start: line}
  - {label: Cycloid, start: 'true'}
```

Fundamental lemma: a fixed g and a bump the reader moves and narrows:
```smoke
functional: length
eta: {type: bump, center: 1, width: 0.6}
gFunc: [0, 0.1, 0.9, 0.2, -0.8, -0.3, 0]
panels: [lemma]
sliders: [center, width]
readouts: [integral]
show: {figure: false}
```

First integrals: constant on the catenary, not on the line (soap-film integrand). Use unequal end heights: with equal
ends the flat curve y = const also has a constant first integral without solving Euler-Lagrange (usable as a trap).
```smoke
functional: area
ends: [[0, 1], [1.5, 2]]
xRange: [-0.2, 1.7]
yRange: [0, 2.4]
points: 1
panels: [first]
readouts: [H]
presets:
  - {label: Straight line, start: line}
  - {label: Catenary, start: 'true'}
```

Intuition checks (guess line, catenary or cycloid, then reveal):
```smoke
functional: time
points: 3
hideTrue: true
show: {snap: true}
readouts: [S, Strue]
```

Challenge, soap film between two rings (two catenaries, flat disks; rings too far apart give none):
```smoke
functional: area
ends: [[-0.6, 1], [0.6, 1]]
xRange: [-0.9, 0.9]
yRange: [-1.3, 1.3]
start: [0.8, 0.75, 0.8]
hideTrue: true
show: {mirror: true, snap: true}
readouts: [S, Strue, disks]
presets:
  - {label: Shallow catenary, which: shallow, start: 'true'}
  - {label: Deep catenary, which: deep, start: 'true'}
```

Action and index of refraction:
```smoke
functional: action
g: 10
ends: [[0, 0], [2, 0]]
yRange: [-1, 8]
start: [1, 1.5, 1]
eta: poly
panels: [S, el, first]
sliders: [alpha, g, m, k]
labels: {y: height y}
```
```smoke
functional: index
kn: 0.3
eta: bump
alpha: 0.4
hideTrue: true
panels: [S, el, first, lemma]
sliders: [alpha, center, width, n0, kn]
show: {snap: true}
```
