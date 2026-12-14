# symmetry-lab

Apply a transformation to a mechanical system, test whether L is invariant, and watch the conserved quantity. The full list of
config keys is in the header of `js/widgets/symmetry-lab.js`.

- **Signs (Lemos 2.7, Eq. 2.160-2.172):** `t' = t + eps X`, `q'(t') = q(t) + eps Psi`, `C = sum p (qdot X - Psi) - L X`,
  `C + G` when `dL = eps dG/dt`. So a translation has `C = -p`, a time shift `C = h`, a rotation `C = -L_z`, the screw
  `C = -(L_z + beta p_z)`, and the boost `r' = r - eps n t` has `C + G = P.n t - M R.n` with `G = -M R.n`.
  The quantity `boost` is `M R.n - P.n t`, that is **minus** Lemos's `C + G`; do not call it `G` in a lesson
  (`G` is the function in `dL = eps dG/dt`).
- **Verdict** (infinitesimal, tested at random states): invariant, invariant up to a total derivative, or not a symmetry.
  `dL` (readout and plot) is the finite difference at the slider's `eps`, so it can vanish for special values
  (anisotropic spring rotated by 180 degrees).
- **Systems:** `uniform` (`m`, `g`; `g: 0` is a free particle), `central` (`kappa`, `soft`), `aniso` (`kx`, `ky`),
  `helix` (3D, `k`, `c`, `b`; oblique view, gold line = floor of the helical valley), `two` (`m1`, `m2`, `k`, `l0`, `anchor`,
  `g`). `drive`, `Omega` multiply V by `1 + drive sin(Omega t)` (breaks time shifts). `q0`, `v0`, `duration`, `range`.
- **Transforms:** `translate` (`dir`), `rotate`, `screw` (`pitch`, default b), `time`, `boost` (`dir`), `none`. `transforms: [..]`
  gives buttons. `X` adds a time shift to any of them. `eps` and `epsRange` are in degrees for rotate and screw
  (`epsRange` only with a single transform).
- **Views** `[plane, paths]`; **plots** `[dL, Q]`; **quantity** `auto | px | py | pz | Lz | screw | h | boost | C | Cbar`,
  `quantities: [..]` gives buttons; **readouts** `verdict, dL, quantity, noether, gauge, momenta, lagrangian, transform`;
  `guess: true` hides verdict, plots and numbers until Reveal (do not use it with `momenta` if the answer is in them).
- **`show` flags:** `figure, grid, axes, axisLabels, field, path, body, links, cm` (false), `ghost, ghostPath, arrows,
  replay` (false: dotted motion launched from the transformed start), `clock, play, pick, quantityPick, coordPick, presets,
  sliders, readouts, verdict, plotDL, plotQ, titles, ticks, marker, shift, shiftT, shiftQ, delta, interval, shiftLabels,
  legend`. In the paths view `shift` draws εX (gold) and εΨ (purple) and `delta` the same-time difference δq (green).

## Presets by lesson stage

`ch09-noether`, hook (guess which number stays fixed):

```smoke
system: central
transform: rotate
guess: true
quantities: [px, py, Lz, h]
readouts: [verdict, dL, quantity]
```

`ch09-noether`, translate, test, watch (presets for gravity, central, spring):

```smoke
system: uniform
transforms: [translate, time, rotate]
sliders: [eps, dir, time]
readouts: [lagrangian, transform, verdict, dL, quantity]
presets:
  - { label: Gravity, system: uniform }
  - { label: Central, system: central }
  - { label: Two springs, system: aniso }
```

`ch09-noether`, screw on the helical potential, and the replay test:

```smoke
system: helix
transforms: [screw, rotate, translate, time]
sliders: [eps, pitch]
show: { replay: true }
readouts: [transform, verdict, dL, quantity]
```

`ch09-noether`, time shift and a modulated potential (energy function):

```smoke
system: aniso
transform: time
sliders: [eps, drive]
quantities: [h, px, Lz]
```

`ch09-noether-proof`, paths view (space and time together):

```smoke
system: aniso
views: [paths]
plots: []
transform: translate
X: 0.6
eps: 0.8
sliders: [eps, X, time]
coords: [x, y]
readouts: [transform]
```

`ch09-noether-proof`, rotation combined with a time shift, `C` flat:

```smoke
system: central
views: [plane, paths]
plots: [Q]
transform: rotate
X: 1
quantity: C
sliders: [eps, X, time]
readouts: [transform, verdict, noether]
```

`ch09-galilean-boost`, two bodies with a spring: `MR - Pt` stays constant:

```smoke
system: two
transform: boost
sliders: [eps, dir, time]
show: { cm: true }
quantities: [boost, px, py, h]
readouts: [lagrangian, transform, verdict, dL, quantity, gauge]
presets:
  - { label: No gravity, g: 0 }
  - { label: Gravity, g: 1, dir: 90 }
  - { label: Anchored, anchor: 1 }
```

`ch09-galilean-boost`, gravity: `M Y - P t` drifts, `C + G` is flat:

```smoke
system: uniform
transform: boost
dir: 90
quantity: Cbar
quantities: [boost, Cbar]
readouts: [verdict, noether, gauge]
```

`ch09-traps`: a momentum that is not conserved although "nothing depends on t"; a finite symmetry that is not continuous;
a symmetry with the wrong pitch.

```smoke
system: two
transform: translate
anchor: 1
guess: true
sliders: [eps]
```

```smoke
system: aniso
transform: rotate
eps: 180
guess: true
```

```smoke
system: helix
transform: screw
pitch: 0.3
sliders: [eps, pitch]
```

`ch09-challenge`: all transforms on one system, verdict hidden.

```smoke
system: two
transforms: [translate, rotate, time, boost]
sliders: [eps, dir, anchor, g, drive]
guess: true
quantities: [px, py, Lz, h, boost, Cbar]
readouts: [verdict, dL, quantity, noether]
```
