// fourier-drive
//
// A periodic drive f(t), its Fourier partial sum, and the steady state of  x'' + 2 beta x' + w0^2 x = f(t)  (Taylor 5.7-5.8), w = 2 pi / tau:
//   f(t) = sum_{n>=0} [a_n cos(n w t) + b_n sin(n w t)]                                                             (5.82)
//   x(t) = sum_{n>=0} [a_n cos(n w t - delta_n) + b_n sin(n w t - delta_n)] / sqrt(D_n)                              (5.94)
//   D_n = (w0^2 - n^2 w^2)^2 + 4 beta^2 n^2 w^2,  delta_n = atan2(2 beta n w, w0^2 - n^2 w^2) in [0, pi]             (5.92-5.93)
//   |A_n| = sqrt(a_n^2 + b_n^2) / sqrt(D_n);   A_0 = a_0 / w0^2.
// The natural period tau0 = 2 pi / w0 is fixed; the drive period is tau = tune * tau0, so tune = w0 tau / 2 pi = w0 / w (harmonic n is on resonance at n = tune).
// Waves (height f = fmax, coefficients for n >= 1):
//   pulse     f = fmax for |t| < duty tau/2, else 0 (Taylor Ex. 5.4):  a_0 = fmax duty, a_n = (2 fmax / pi n) sin(pi n duty)
//   square    +fmax for |t| < tau/4, else -fmax:                       a_n = (4 fmax / pi n) sin(pi n / 2)
//   triangle  +fmax at t = 0, -fmax at tau/2:                          a_n = 8 fmax / (pi n)^2, n odd
//   sawtooth  2 fmax t / tau for |t| < tau/2:                          b_n = 2 fmax (-1)^(n+1) / (pi n)
// Plain SVG + HTML, every word from the config. Reports nothing to the card.
//
//   wave: 'pulse'   fmax: 1   tau0: 1 (natural period)   N: 10 (highest harmonic in the sums)   duty: 0.25 (Delta tau / tau, pulse only)
//   tune: 1 (w0 tau / 2 pi)   ratio: 0.2 / 2 pi (beta / w0; with tau0 = 1 that is Taylor's beta = 0.2)
//   bars: 10 (bar panels show n = 0 ... bars)   periods: 3 (time axis, in t / tau, starting at -0.5)
//   cMax: top of the coefficient bars (default fixed per wave: pulse 0.7, square 1.35, triangle 0.9, sawtooth 0.7, times fmax; 'auto' follows the data)
//   aMax, xMax: top of the |A_n| bars and of the x(t) plot (default 'auto'; with a number the scale is fixed and taller values are clipped)
//   ranges: { N: [0, 30, 1], duty: [0.02, 0.6, 0.01], tune: [0.5, 4, 0.01], ratio: [0.005, 0.3, 0.001] }
//   show: { drivePlot, coeffPlot, respPlot, xPlot, wave, sum, x, faded, w0Line, axes, ticks, axisLabels, legend, readouts, nSlider, dutySlider, tuneSlider, ratioSlider, presets }
//       all default true. drivePlot = panel with f(t) (wave = the exact drive, sum = the partial sum); coeffPlot = a_n / b_n bars; respPlot = |A_n| bars
//       (w0Line = dashed vertical at n = w0/w); xPlot = steady-state x(t) (x = its curve); faded = pale bars for n > N (left out of the sums);
//       ticks = numbers on the axes; axisLabels = panel and axis names; legend = the f / sum key; dutySlider appears only for the pulse.
//   readouts: any of N, terms, duty, tune, ratio, beta, w, w0, a0, coeffs, amps, nMax, aBig, xPeak (default none).
//       terms = number of nonzero terms in the sum; coeffs = a_n (b_n) for n = 0..5; amps = |A_n| x 10^4 for n = 0..5 (as in Taylor Table 5.1);
//       nMax = harmonic n >= 1 (n <= N) with the largest |A_n|; aBig = that |A_n|; xPeak = largest |x(t)|.
//   presets: [{ label, wave, N, duty, tune, ratio }]   only the fields given change
//   labels: { f, sum, coeff, coeffB, resp, x, t, n, w0, nSlider, dutySlider, tuneSlider, ratioSlider, N, terms, duty, tune, ratio, beta, w, w0Read, a0, coeffs, coeffsB,
//             amps, nMax, aBig, xPeak, none }
// Exported for script checks: coefficient(wave, n, {fmax, duty}) -> {a, b};  solve({wave, fmax, duty, tau0, tune, ratio, N}) -> { w, w0, beta, terms: [{n, a, b, A, delta}], f(u), x(u) }, u = t/tau.

import { h } from '../dom.js';
import { mdInline } from '../render.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, a = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...kids); return e; };
const num = (v, d = 2) => { const x = Number((+v).toFixed(d)); return String(Object.is(x, -0) ? 0 : x); };
const nice = v => String(Number((+v).toPrecision(2)));
const TAU = 2 * Math.PI;
const CMAX = { pulse: 0.7, square: 1.35, triangle: 0.9, sawtooth: 0.7 };

export function coefficient(wave, n, { fmax = 1, duty = 0.25 } = {}) {
  let a = 0, b = 0;
  if (n === 0) a = wave === 'pulse' ? fmax * duty : 0;
  else if (wave === 'square') a = n % 2 ? (4 * fmax / (Math.PI * n)) * (n % 4 === 1 ? 1 : -1) : 0;
  else if (wave === 'triangle') a = n % 2 ? 8 * fmax / (Math.PI * n) ** 2 : 0;
  else if (wave === 'sawtooth') b = (n % 2 ? 2 : -2) * fmax / (Math.PI * n);
  else a = (2 * fmax / (Math.PI * n)) * Math.sin(Math.PI * n * duty);
  if (Math.abs(a) < 1e-12 * fmax) a = 0;
  return { a, b };
}

// the exact drive at u = t / tau
function exact(wave, u, fmax, duty) {
  const v = u - Math.round(u); // in [-1/2, 1/2]
  if (wave === 'square') return Math.abs(v) < 0.25 ? fmax : -fmax;
  if (wave === 'triangle') return fmax * (1 - 4 * Math.abs(v));
  if (wave === 'sawtooth') return 2 * fmax * v;
  return Math.abs(v) < duty / 2 ? fmax : 0;
}

export function solve({ wave = 'pulse', fmax = 1, duty = 0.25, tau0 = 1, tune = 1, ratio = 0.2 / TAU, N = 10 } = {}) {
  const w0 = TAU / tau0, w = w0 / tune, beta = ratio * w0;
  const term = n => {
    const { a, b } = coefficient(wave, n, { fmax, duty });
    const re = w0 * w0 - n * n * w * w, im = 2 * beta * n * w;
    return { n, a, b, A: Math.hypot(a, b) / Math.hypot(re, im), delta: Math.atan2(im, re), gain: 1 / Math.hypot(re, im) };
  };
  const terms = Array.from({ length: N + 1 }, (_, n) => term(n));
  const f = u => terms.reduce((y, t) => y + t.a * Math.cos(TAU * t.n * u) + t.b * Math.sin(TAU * t.n * u), 0);
  const x = u => terms.reduce((y, t) => y + t.gain * (t.a * Math.cos(TAU * t.n * u - t.delta) + t.b * Math.sin(TAU * t.n * u - t.delta)), 0);
  return { w, w0, beta, term, terms, f, x };
}

export function fourierDrive(el, cfg = {}) {
  const Lb = { f: 'f(t)', sum: 'partial sum', coeff: 'coefficients aₙ', coeffB: 'coefficients bₙ', resp: 'response amplitudes |Aₙ|', x: 'steady state x(t)', t: 't / τ', n: 'n', w0: 'ω₀',
    nSlider: 'Highest harmonic N', dutySlider: 'Pulse duration Δτ/τ', tuneSlider: 'Tuning ω₀τ/2π', ratioSlider: 'Damping β/ω₀',
    N: 'N', terms: 'Nonzero terms', duty: 'Δτ/τ', tune: 'ω₀τ/2π', ratio: 'β/ω₀', beta: 'β', w: 'ω = 2π/τ', w0Read: 'ω₀', a0: 'a₀', coeffs: 'a₀ … a₅', coeffsB: 'b₀ … b₅',
    amps: '10⁴ × |Aₙ|, n = 0 … 5', nMax: 'Strongest harmonic', aBig: 'Its amplitude |Aₙ|', xPeak: 'Largest |x|', none: '–',
    ...(cfg.labels ?? {}) };
  const show = { drivePlot: true, coeffPlot: true, respPlot: true, xPlot: true, wave: true, sum: true, x: true, faded: true, w0Line: true, axes: true, ticks: true, axisLabels: true,
    legend: true, readouts: true, nSlider: true, dutySlider: true, tuneSlider: true, ratioSlider: true, presets: true, ...(cfg.show ?? {}) };
  const fmax = cfg.fmax ?? 1, tau0 = cfg.tau0 ?? 1, bars = cfg.bars ?? 10, periods = cfg.periods ?? 3;
  const R = { N: [0, 30, 1], duty: [0.02, 0.6, 0.01], tune: [0.5, 4, 0.01], ratio: [0.005, 0.3, 0.001], ...(cfg.ranges ?? {}) };
  const st = { wave: cfg.wave ?? 'pulse', N: cfg.N ?? 10, duty: cfg.duty ?? 0.25, tune: cfg.tune ?? 1, ratio: cfg.ratio ?? 0.2 / TAU };
  const reads = cfg.readouts ?? [];

  const W = 360, L = 40, Rr = 352;
  const figure = (name, H) => s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fs-svg', role: 'img', 'aria-label': name });
  const figs = [
    show.drivePlot && { svg: figure('periodic drive', 140), paint: paintDrive },
    show.coeffPlot && { svg: figure('Fourier coefficients', 134), paint: paintCoeff },
    show.respPlot && { svg: figure('response amplitudes', 134), paint: paintResp },
    show.xPlot && { svg: figure('steady-state motion', 150), paint: paintX },
  ].filter(Boolean);

  const text = (g, x, y, txt, o = {}) => g.append(s('text', { x, y, 'font-size': 10, fill: 'var(--muted)', ...o }, txt));
  const line = (g, x1, y1, x2, y2, o = {}) => g.append(s('line', { x1, y1, x2, y2, stroke: 'var(--muted)', 'stroke-width': 1, ...o }));

  // time panels: u = t / tau from -0.5
  const U0 = -0.5, X = u => L + (u - U0) / periods * (Rr - L);
  const trace = (fn, Y) => { const n = 320 * periods; let d = ''; for (let i = 0; i <= n; i++) { const u = U0 + periods * i / n; d += (i ? ' L' : 'M') + X(u).toFixed(1) + ',' + Y(fn(u)).toFixed(1); } return d; };
  const clip = (g, top, bot) => {
    const id = 'fd' + Math.random().toString(36).slice(2, 8), c = s('g', { 'clip-path': `url(#${id})` });
    g.append(s('defs', {}, s('clipPath', { id }, s('rect', { x: L, y: top - 2, width: Rr - L + 2, height: bot - top + 4 }))), c);
    return c;
  };
  function timeAxes(g, top, bot, Y, yTicks, name) {
    if (show.axes) { line(g, L, Y(0), Rr, Y(0), { opacity: 0.6 }); line(g, L, top, L, bot, { opacity: 0.6 }); }
    if (show.ticks) {
      for (const v of yTicks) { line(g, L - 3, Y(v), L, Y(v)); text(g, L - 5, Y(v) + 3.5, nice(v), { 'text-anchor': 'end' }); }
      for (let k = 0; k <= U0 + periods; k++) { line(g, X(k), bot, X(k), bot + 3); text(g, X(k), bot + 13, String(k), { 'text-anchor': 'middle' }); }
    }
    if (show.axisLabels) { text(g, L + 4, top - 7, name, { 'font-size': 11 }); text(g, Rr, bot + 13, Lb.t, { 'text-anchor': 'end', 'font-size': 11 }); }
  }

  function paintDrive(g, m) {
    const top = 20, bot = 122, hi = 1.3 * fmax, lo = st.wave === 'pulse' ? -0.3 * fmax : -1.3 * fmax;
    const Y = v => bot - (v - lo) / (hi - lo) * (bot - top);
    timeAxes(g, top, bot, Y, st.wave === 'pulse' ? [0, fmax] : [-fmax, 0, fmax], show.wave ? Lb.f : Lb.sum);
    const c = clip(g, top, bot);
    if (show.wave) c.append(s('path', { d: trace(u => exact(st.wave, u, fmax, st.duty), Y), fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.6, opacity: 0.85 }));
    if (show.sum) c.append(s('path', { d: trace(m.f, Y), fill: 'none', stroke: 'var(--basis)', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    if (show.legend && show.wave && show.sum) {
      line(g, Rr - 138, 10, Rr - 122, 10, { 'stroke-width': 1.6 }); text(g, Rr - 118, 13.5, Lb.f);
      line(g, Rr - 78, 10, Rr - 62, 10, { stroke: 'var(--basis)', 'stroke-width': 2 }); text(g, Rr - 58, 13.5, Lb.sum);
    }
  }

  // bar panels: n = 0 .. bars
  const step = (Rr - L) / (bars + 1), BX = n => L + step * (n + 0.5);
  function barPanel(g, values, { top, bot, hi, signed, color, name }) {
    const lo = signed ? -hi * 0.5 : 0, Y = v => bot - (v - lo) / (hi - lo) * (bot - top);
    if (show.axes) { line(g, L, Y(0), Rr, Y(0), { opacity: 0.6 }); line(g, L, top, L, bot, { opacity: 0.6 }); }
    if (show.ticks) {
      for (const v of [0, hi]) { line(g, L - 3, Y(v), L, Y(v)); text(g, L - 5, Y(v) + 3.5, v ? nice(v) : '0', { 'text-anchor': 'end' }); }
      const every = bars > 16 ? 5 : 1;
      for (let n = 0; n <= bars; n += every) text(g, BX(n), bot + 12, String(n), { 'text-anchor': 'middle' });
    }
    if (show.axisLabels) { text(g, L + 4, top - 7, name, { 'font-size': 11 }); text(g, Rr, bot + 24, Lb.n, { 'text-anchor': 'end', 'font-size': 11 }); }
    const bw = Math.min(16, step * 0.6);
    values.forEach((v, n) => {
      const inSum = n <= st.N;
      if (!inSum && !show.faded) return;
      const c = Math.max(lo, Math.min(hi, v)), y = Y(c), y0 = Y(0);
      g.append(s('rect', { x: BX(n) - bw / 2, y: Math.min(y, y0), width: bw, height: Math.abs(y - y0), fill: color, opacity: inSum ? 1 : 0.25 }));
      if (v > hi || v < lo) text(g, BX(n), v > hi ? top - 1 : bot, v > hi ? '▲' : '▼', { 'text-anchor': 'middle', 'font-size': 8, fill: color });
    });
  }

  function paintCoeff(g, m) {
    const sine = st.wave === 'sawtooth', values = Array.from({ length: bars + 1 }, (_, n) => m.term(n)[sine ? 'b' : 'a']);
    const big = Math.max(...values.map(Math.abs));
    const hi = cfg.cMax === 'auto' ? (big || 1) * 1.1 : cfg.cMax ?? CMAX[st.wave] * fmax;
    barPanel(g, values, { top: 22, bot: 108, hi, signed: true, color: 'var(--basis)', name: sine ? Lb.coeffB : Lb.coeff });
  }

  function paintResp(g, m) {
    const values = Array.from({ length: bars + 1 }, (_, n) => m.term(n).A);
    const hi = typeof cfg.aMax === 'number' ? cfg.aMax : (Math.max(...values) || 1) * 1.15;
    const top = 22, bot = 108;
    if (show.w0Line && st.tune <= bars + 0.5) {
      line(g, BX(st.tune), top, BX(st.tune), bot, { stroke: 'var(--ink)', 'stroke-dasharray': '3 3', opacity: 0.7 });
      text(g, BX(st.tune) + 3, top + 8, Lb.w0, { fill: 'var(--ink)' });
    }
    barPanel(g, values, { top, bot, hi, signed: false, color: 'var(--accent)', name: Lb.resp });
  }

  const xPeakOf = m => { let p = 0; for (let i = 0; i < 600; i++) p = Math.max(p, Math.abs(m.x(i / 600))); return p; };
  function paintX(g, m) {
    const top = 20, bot = 130, hi = typeof cfg.xMax === 'number' ? cfg.xMax : (xPeakOf(m) || 1) * 1.15;
    const Y = v => bot - (v + hi) / (2 * hi) * (bot - top);
    timeAxes(g, top, bot, Y, [-hi, 0, hi], Lb.x);
    if (show.x) clip(g, top, bot).append(s('path', { d: trace(m.x, Y), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }));
  }

  // ---- readouts and controls
  const rd = {}, rdLab = {};
  const names = { N: Lb.N, terms: Lb.terms, duty: Lb.duty, tune: Lb.tune, ratio: Lb.ratio, beta: Lb.beta, w: Lb.w, w0: Lb.w0Read, a0: Lb.a0, coeffs: Lb.coeffs, amps: Lb.amps,
    nMax: Lb.nMax, aBig: Lb.aBig, xPeak: Lb.xPeak };
  const readEl = h('div', { class: 'fs-reads' }, reads.map(key => h('div', { class: 'fs-cell' }, rdLab[key] = h('div', { class: 'fs-lab' }, mdInline(names[key] ?? key)), rd[key] = h('div', { class: 'fs-num', role: 'status' }))));
  const syncs = [], rows = [];
  const slider = (flag, key, label, fmt) => {
    if (!flag) return null;
    const [min, max, stp] = R[key], inp = h('input', { type: 'range', min, max, step: stp, 'aria-label': label }), val = h('span', { class: 'fs-num' });
    inp.addEventListener('input', () => { st[key] = +inp.value; update(); });
    const row = h('label', { class: 'fs-slide stack' }, h('span', { class: 'fs-lab' }, mdInline(label)), inp, val);
    rows.push(row); syncs.push(() => { inp.value = st[key]; val.textContent = fmt(st[key]); });
    return row;
  };
  slider(show.nSlider, 'N', Lb.nSlider, v => String(v));
  const dutyRow = slider(show.dutySlider, 'duty', Lb.dutySlider, v => num(v, 3));
  slider(show.tuneSlider, 'tune', Lb.tuneSlider, v => num(v, 2));
  slider(show.ratioSlider, 'ratio', Lb.ratioSlider, v => num(v, 3));
  const apply = pr => { for (const k of ['wave', 'N', 'duty', 'tune', 'ratio']) if (pr[k] != null) st[k] = pr[k]; update(); };
  const presets = show.presets ? cfg.presets ?? [] : [];
  const btns = presets.length ? h('div', { class: 'wbtns' }, presets.map(pr => h('button', { class: 'btn ghost', type: 'button', onclick: () => apply(pr) }, mdInline(pr.label)))) : '';
  el.append(...figs.map(f => h('div', { class: 'fs-fig' }, f.svg)), show.readouts && reads.length ? readEl : '', rows.length ? h('div', { class: 'fs-sliders' }, rows) : '', btns);

  function update() {
    const m = solve({ ...st, fmax, tau0 });
    for (const fig of figs) { const g = s('g'); fig.paint(g, m); fig.svg.replaceChildren(g); }
    for (const sync of syncs) sync();
    if (dutyRow) dutyRow.style.display = st.wave === 'pulse' ? '' : 'none';
    if (!show.readouts || !reads.length) return;
    const sine = st.wave === 'sawtooth', first = Array.from({ length: 6 }, (_, n) => m.term(n));
    let best = null;
    for (const t of m.terms) if (t.n >= 1 && t.A > 0 && (!best || t.A > best.A)) best = t;
    const val = { N: String(st.N), terms: String(m.terms.filter(t => t.a || t.b).length), duty: st.wave === 'pulse' ? num(st.duty, 3) : Lb.none, tune: num(st.tune, 2),
      ratio: num(st.ratio, 3), beta: num(m.beta, 3), w: num(m.w, 3), w0: num(m.w0, 3), a0: num(first[0].a, 3),
      coeffs: first.map(t => num(sine ? t.b : t.a, 3)).join(', '), amps: first.map(t => num(t.A * 1e4, 0)).join(', '),
      nMax: best ? `n = ${best.n}` : Lb.none, aBig: best ? nice(best.A) : Lb.none, xPeak: reads.includes('xPeak') ? nice(xPeakOf(m)) : '' };
    for (const key of reads) if (rd[key]) rd[key].textContent = val[key] ?? '';
    if (rdLab.coeffs) rdLab.coeffs.replaceChildren(h('span', { html: mdInline(sine ? Lb.coeffsB : Lb.coeffs) }));
  }
  update();
}
