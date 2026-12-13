# `fourier-drive`
A periodic drive f(t), its Fourier partial sum, and the steady state of x'' + 2 beta x' + w0^2 x = f(t) (Taylor 5.7-5.8).
`js/widgets/fourier-drive.js`, plain SVG + HTML, all wording from the config. Reports nothing to the card.
Four panels, each hideable: f(t) with the partial sum, coefficient bars a_n (b_n for the sawtooth), response bars |A_n| (dashed line at n = w0/w), steady-state x(t).
The natural period `tau0` (1) is fixed and the drive period is tau = `tune` x tau0, so `tune` = w0 tau / 2pi and harmonic n is on resonance at n = tune. Time axes are in t/tau (the two time panels line up).
`duty` = Delta tau / tau stays fixed while `tune` moves, so the coefficients do not change, only the response. **Taylor Table 5.1** (fixed Delta tau = 0.25 tau0, beta = 0.2) is reproduced by the pairs (tune, duty) = (1, 0.25), (1.5, 1/6), (2, 0.125), (2.5, 0.1) with the default `ratio` 0.2/2pi.
|A_n| is the magnitude: a negative a_n shows as a negative coefficient bar and a positive response bar (Taylor's table also prints magnitudes).
`N` is the highest harmonic in both sums (Taylor's "3 terms" = N 2, "11 terms" = N 10); bars with n > N are pale.
Waves: `pulse` (height fmax, duration duty x tau, centred on t = 0), `square` (+-fmax, even), `triangle` (even, peak at t = 0), `sawtooth` (odd, 2 fmax t/tau). The duty slider shows only for `pulse`.
Config: `wave` pulse, `fmax` 1, `tau0` 1, `N` 10, `duty` 0.25, `tune` 1, `ratio` 0.0318 (beta/w0), `bars` 10, `periods` 3,
`cMax` (coefficient scale; default fixed per wave, `'auto'` follows the data), `aMax`, `xMax` (response scales; default auto, so set a number when the reader must compare heights while dragging; taller bars are clipped and marked with a triangle),
`ranges` {N [0, 30, 1], duty [0.02, 0.6, 0.01], tune [0.5, 4, 0.01], ratio [0.005, 0.3, 0.001]},
`show` {drivePlot, coeffPlot, respPlot, xPlot, wave, sum, x, faded, w0Line, axes, ticks, axisLabels, legend, readouts, nSlider, dutySlider, tuneSlider, ratioSlider, presets} (all true),
`readouts` (N, terms, duty, tune, ratio, beta, w, w0, a0, coeffs, amps, nMax, aBig, xPeak; default none; `amps` = 10^4 |A_n| for n = 0..5), `presets: [{label, wave, N, duty, tune, ratio}]` (given fields only).
`labels`: f, sum, coeff, coeffB, resp, x, t, n, w0, nSlider, dutySlider, tuneSlider, ratioSlider, N, terms, duty, tune, ratio, beta, w, w0Read, a0, coeffs, coeffsB, amps, nMax, aBig, xPeak, none.
Exported: `coefficient(wave, n, {fmax, duty})` -> `{a, b}`; `solve({wave, fmax, duty, tau0, tune, ratio, N})` -> `{w, w0, beta, term(n), terms, f(u), x(u)}`, u = t/tau.

The four stages of a lesson:
1. `{N: 2, show: {coeffPlot: false, respPlot: false, xPlot: false, dutySlider: false, tuneSlider: false, ratioSlider: false}}`
2. `{N: 10, show: {respPlot: false, xPlot: false, tuneSlider: false, ratioSlider: false}, readouts: [a0, coeffs]}`
3. `{N: 30, aMax: 0.2, xMax: 0.21, show: {drivePlot: false, coeffPlot: false, nSlider: false, dutySlider: false, ratioSlider: false}, readouts: [tune, nMax, amps]}`
4. `{N: 30, tune: 2, aMax: 0.9, xMax: 1, show: {drivePlot: false, coeffPlot: false, nSlider: false, dutySlider: false}, readouts: [ratio, nMax, aBig, xPeak]}`

```smoke
N: 6
tune: 2
duty: 0.125
aMax: 0.1
readouts: [N, terms, duty, tune, ratio, beta, w, w0, a0, coeffs, amps, nMax, aBig, xPeak]
presets: [{ label: Square, wave: square }, { label: Triangle, wave: triangle }, { label: Saw, wave: sawtooth, N: 20 }, { label: Pulse, wave: pulse, tune: 1, duty: 0.25, ratio: 0.01 }]
```
