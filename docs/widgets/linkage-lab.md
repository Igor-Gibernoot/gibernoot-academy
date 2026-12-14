# `linkage-lab`
Side view of a constrained mechanical system: the generalized coordinates q (and t, if the support moves) fix every
position r(q, t). Shows gravity and constraint forces, a virtual displacement δr (time frozen) next to the real one dr
(time runs), and their works. Code: `js/widgets/linkage-lab.js` (the header lists every option). No time integration
yet (part 2: dynamics and multiplier plots); play sweeps q or moves the support / spins the hoop.

**`system`** (coordinates): `pendulum` (phi), `double` (phi1, phi2), `bead` (x, on `wire: parabola | line | wave`, `c`),
`atwood` (x = depth of m1 below the pulley axle), `wedge` (s = distance down the incline; `alpha`, `H`),
`hoop` (theta from the bottom; `omega`, `R`, `psi0`).

**`support`:** `fixed`, `accelerating` (`a`, default 2, `v0`; clock restarts at `tMax`, default 1.1 s), `oscillating` (`A`, `Omega`), `cart`
(free, adds coordinate X of mass `M`; for `wedge` it frees the wedge; ignored by `atwood` and `hoop`). `axis: x | y`
(default x; `atwood` and `hoop` move vertically).

**State:** `q`, `qdot`, `dq` as `{name: value}` or lists. Angles in degrees for q and dq, rad/s for qdot, else m.
`dt` (s) is the step of the real displacement, `t` the starting time. Parameters: `m, m1, m2, M, l, l1, l2, rope, g`.
Real dr is zero when `qdot` is zero and nothing else moves: give a `qdot` when the card compares dr with δr.

**Controls:** `qsliders`, `dqsliders` (default all; δ sliders appear while the virtual layer is on), `qdsliders`
(default none), `sliders: [omega, m1, m2, M, l, a, v0, A, Omega, alpha, g, c, dt]`, `ranges`, `sweep` (`false` or
`{name: {amp, freq}}`), `presets: [{label, ...any config}]`, `space: 3` (count planar systems in space), `rate`.

**`show`** (all booleans). On by default: `figure, ground, support, rail, links, pulley, wedge, spinAxis, bodies,
bodyLabels, angles, forceLabels, ghost, dispLabels, qsliders, qdsliders, dqsliders, sliders, play, clock, reset,
presets, toggles, readouts`. Off by default (layers): `grid, applied, constraint, virtual, real, cartesian,
transform, equations, dof, work, dalembert`. `toggles: [..layer names]` gives the reader switches for them.
`labels` renames every word.

**Physics.** Constraint forces are lambda times the gradient of each constraint, solved from Newton's laws at the state
(q, qdot, t), so they are the true forces there. Virtual work of all constraint forces sums to zero; the real work
does not when the support moves or the hoop spins. Forces between two bodies (string, rod, wedge normal) do work on
each body that cancels only in the sum, and the readout lists both.

## Presets by lesson stage

`ch08-generalized` (one number fixes the system; count):
```smoke
system: bead
toggles: [cartesian, transform, equations, dof]
show: {dof: true}
presets:
  - {label: Bead on a wire, system: bead}
  - {label: Pendulum, system: pendulum}
  - {label: Moving support, system: pendulum, support: oscillating}
  - {label: Double pendulum, system: double}
```

`ch08-dalembert` (virtual against real displacement):
```smoke
system: pendulum
support: accelerating
qdot: {phi: 1.2}
toggles: [constraint, applied, virtual, real, work, dalembert]
show: {constraint: true, virtual: true, real: true, work: true}
presets:
  - {label: Moving support, support: accelerating}
  - {label: Fixed support, support: fixed}
```

`ch08-spinning-hoop`:
```smoke
system: hoop
sliders: [omega]
toggles: [constraint, applied, virtual, real, work]
```

`ch08-multipliers` (tension in the Atwood machine):
```smoke
system: atwood
sliders: [m1, m2]
toggles: [applied, constraint, equations, virtual, work]
show: {applied: true, constraint: true}
```

Challenge (double pendulum, sliding wedge, cart):
```smoke
system: wedge
support: cart
sliders: [alpha, M]
toggles: [equations, dof, applied, constraint, virtual, real, work]
presets:
  - {label: Sliding wedge, system: wedge, support: cart}
  - {label: Held wedge, system: wedge, support: fixed}
  - {label: Double pendulum, system: double, support: fixed}
  - {label: Pendulum on a cart, system: pendulum, support: cart}
```
