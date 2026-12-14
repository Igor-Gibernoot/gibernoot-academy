# `linkage-lab`
Side view of a constrained mechanical system: the generalized coordinates q (and t, if the support moves) fix every
position r(q, t). Shows gravity and constraint forces, a virtual displacement δr (time frozen) next to the real one dr
(time runs), and their works. With `dynamics: true` it also integrates the motion and plots it. Code:
`js/widgets/linkage-lab.js` (the header lists every option). Without `dynamics`, play sweeps q or moves the support /
spins the hoop.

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
(default none), `sliders: [omega, m1, m2, M, l, a, v0, A, Omega, alpha, g, c, dt, damping]`, `ranges`, `sweep` (`false` or
`{name: {amp, freq}}`), `presets: [{label, ...any config}]`, `space: 3` (count planar systems in space), `rate`.

**`show`** (all booleans). On by default: `figure, ground, support, rail, links, pulley, wedge, spinAxis, bodies,
bodyLabels, angles, forceLabels, ghost, dispLabels, qsliders, qdsliders, dqsliders, sliders, play, clock, reset,
presets, toggles, readouts`. Off by default (layers): `grid, applied, constraint, virtual, real, cartesian,
transform, equations, dof, work, dalembert, energyFunction`. `toggles: [..layer names]` gives the reader switches for them.
`labels` renames every word.

**Physics.** Constraint forces are lambda times the gradient of each constraint, solved from Newton's laws at the state
(q, qdot, t), so they are the true forces there. Virtual work of all constraint forces sums to zero; the real work
does not when the support moves or the hoop spins. Forces between two bodies (string, rod, wedge normal) do work on
each body that cancels only in the sum, and the readout lists both.

## Dynamics (`dynamics: true`)
RK4 (step 0.01 s) from `q`, `qdot`, which become the initial conditions (q and qdot sliders restart the run). Play,
pause and a time scrub slider (`show.scrub`); `rate` sets the playback speed; `sweep` is ignored. `duration` (default 6 s,
accelerating support 2 s). The run ends early when a body reaches the end of its wire, string, incline or track.
`damping: b` (1/s) is a drag $-b\,m\,v$ relative to the support or hoop (ignored with a free cart or wedge); it leaves
the constraint forces unchanged. Rods stay rigid in compression and contacts are not allowed to separate: a negative
tension or normal means a string would go slack or a block would lift.

Plots are layers (use in `toggles` or `show`): `motion` (q against t, angles and lengths apart), `lambda` (constraint
forces: tension positive when pulling; `lambdaSeries: [rod1, rod2, string, wire, incline, rail, hoop, plane]`),
`energy` (`energyTerms: [T, V, E, h]`, default without `h`, drawn dashed; potential zero at the origin), `momentum` (horizontal; `momentumTerms: [bodies,
total]`; nothing for `atwood`). Parts: `show.chart` (false leaves only the numbers), `legend`, `values`, `cursor`,
`axisValues`, `scrub` (all on by default).

**Energy function.** $h=\sum_j\dot q_j\,\partial L/\partial\dot q_j-L$ with $L=T-V$ (Lemos 2.147), computed as
$T+V-\sum m\,\mathbf v\cdot\partial\mathbf r/\partial t$. List `h` in `energyTerms` for the plot; the layer `energyFunction`
(toggle or `show`, no dynamics needed) prints $h$ and, unless `show.hTotal: false`, $T+V$. $h=E$ when $\mathbf r(q)$
has no $t$ (fixed support, free cart or wedge). $h$ is constant when $L$ has no explicit $t$ and there is no damping:
spinning hoop, support moving at constant velocity (`accelerating` with `a: 0`). Rename with `hf`, `hName`, `eName`.

Checked by script: energy drift below $10^{-5}$ J on the fixed-support systems at moderate amplitude
($7\cdot10^{-4}$ J for a whirling double pendulum); pendulum from 35° has bottom tension
$mg(3-2\cos35^\circ)=13.345$ N; Atwood (1.5, 1 kg) $T=11.76$ N; free wedge $N=7.544$ N with zero total momentum; hoop
($\omega=3.5$, $R=1.2$) oscillates about $\theta^*=48.19^\circ$.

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

`ch08-spinning-hoop` (spin it and watch the bead oscillate, or settle with damping):
```smoke
system: hoop
dynamics: true
duration: 8
sliders: [omega, damping]
ranges: {damping: [0, 2]}
toggles: [motion, lambda, constraint, applied]
show: {motion: true}
presets:
  - {label: Oscillating, omega: 3.5}
  - {label: Settling, omega: 3.5, damping: 1}
  - {label: Slow spin, omega: 2, damping: 1}
```

`ch08-multipliers`, pendulum tension:
```smoke
system: pendulum
dynamics: true
qdsliders: [phi]
ranges: {phidot: [-6, 6]}
sliders: [m, l]
toggles: [applied, constraint, lambda, energy, motion]
show: {constraint: true, lambda: true}
presets:
  - {label: Released at 35°, q: {phi: 35}}
  - {label: Released at 90°, q: {phi: 90}}
```

`ch08-multipliers`, Atwood tension:
```smoke
system: atwood
dynamics: true
sliders: [m1, m2]
toggles: [applied, constraint, equations, lambda, energy, motion]
show: {constraint: true, lambda: true}
presets:
  - {label: Unequal masses, m1: 1.5, m2: 1}
  - {label: Equal masses, m1: 1, m2: 1}
```

Challenge: double pendulum.
```smoke
system: double
dynamics: true
toggles: [constraint, lambda, energy, motion]
show: {lambda: true}
presets:
  - {label: Small swing, q: {phi1: 15, phi2: 25}}
  - {label: Large swing, q: {phi1: 100, phi2: 120}}
```

Challenge: sliding wedge.
```smoke
system: wedge
support: cart
q: {X: 0, s: 0.1}
dynamics: true
sliders: [alpha, M]
toggles: [equations, applied, constraint, lambda, energy, momentum]
show: {constraint: true, momentum: true}
presets:
  - {label: Free wedge, support: cart}
  - {label: Held wedge, support: fixed}
```

Challenge: pendulum on a cart, and moving supports.
```smoke
system: pendulum
support: cart
dynamics: true
sliders: [M, m]
toggles: [constraint, lambda, energy, momentum, motion]
show: {momentum: true, motion: true}
presets:
  - {label: Pendulum on a cart, support: cart}
  - {label: Accelerating support, support: accelerating}
  - {label: Shaken support, support: oscillating, Omega: 3, A: 0.15}
```

`ch09-energy-function`, spinning hoop ($h$ constant, $T+V$ not):
```smoke
system: hoop
dynamics: true
duration: 8
energyTerms: [E, h]
sliders: [omega, damping]
ranges: {damping: [0, 2]}
toggles: [energy, energyFunction, motion, constraint]
show: {energy: true, energyFunction: true}
presets:
  - {label: Spinning hoop, omega: 3.5}
  - {label: Hoop at rest, omega: 0}
  - {label: With drag, omega: 3.5, damping: 0.5}
```

`ch09-energy-function`, supports ($h=E$; $h$ constant but $h\ne E$; both vary):
```smoke
system: pendulum
dynamics: true
duration: 4
energyTerms: [E, h]
toggles: [energy, energyFunction, motion, constraint]
show: {energy: true, energyFunction: true}
presets:
  - {label: Fixed support, support: fixed}
  - {label: Steady support, support: accelerating, a: 0, v0: 1, duration: 2}
  - {label: Accelerating support, support: accelerating, duration: 2}
  - {label: Shaken support, support: oscillating, Omega: 3, A: 0.15}
```
