// variation-lab
//
// A curve y(x) between two fixed ends and a functional S[y] = integral of f(y, y') dx. The reader drags control points and
// sees S update live; a perturbation y + alpha*eta and four optional panels show how S responds. Every word comes from the
// config; every drawn element has a switch in `show`.
//
//   functional: 'length' | 'time' | 'area' | 'action' | 'index'
//       length  f = sqrt(1+y'^2)                         extremal: straight line
//       time    f = sqrt((1+y'^2)/(2 g y)), y DOWNWARD   extremal: cycloid (needs y0 = 0, x1 > x0, y1 >= 0)
//       area    f = 2 pi y sqrt(1+y'^2) (about the x axis, y > 0)  extremal: catenary, if one joins the ends
//       action  f = m y'^2/2 - m g y - k y^2/2 (x is time)         extremal: the Newtonian path
//       index   f = n(y) sqrt(1+y'^2), n = n0 + kn*y (nType 'linear') or n0*exp(kn*y) ('exp')  extremal: by shooting
//   ends: [[x0, y0], [x1, y1]]
//   xRange, yRange: [lo, hi] of the picture;  equal: true (same scale on both axes; default false for action only)
//   points: 3 (0 to 7 control points, equally spaced in x)  |  at: [x, ..] to place them
//   start: 'line' | 'true' | 'parabola' | [y at each control point];  sag: offset of the parabola at mid-interval (in y)
//   g, m, k, n0, kn, nType: parameters;  which: 'shallow' (default) | 'deep' catenary
//   eta: null | 'sine' | 'poly' | 'bump' | { type, amp: 1, mode: 1, center, width }   width = half-width of the bump
//   alpha: 0, alphaRange: [-1, 1]
//   gFunc: 'el' (default: the Euler-Lagrange residual of the curve) | [values equally spaced over [x0, x1], splined]
//   panels: ['S', 'el', 'first', 'lemma']   (default none), in this order on screen
//       S      S(alpha) with a marker at alpha and the tangent at alpha = 0
//       el     residual df/dy - d/dx df/dy'          first   f - y' df/dy'
//       lemma  g, eta (drawn to its own scale) and the area g*eta
//   sRange, elRange, firstRange: [lo, hi] fixed vertical range of a panel (default automatic)
//   sliders: ['alpha','center','width','mode','g','m','k','n0','kn'] (default ['alpha'] when eta is set);  ranges: { alpha: [lo,hi,step], .. }
//   readouts: ['S','Strue','diff','slope','integral','H','disks'] (default ['S'])
//       S value of the drawn curve, Strue of the extremal, diff = S - Strue, slope = dS/dalpha at 0, integral = integral of
//       g*eta, H = smallest and largest f - y' df/dy' along the curve, disks = area of two flat end disks (area only)
//   hideTrue: false            extremal and its value hidden until the Reveal button
//   presets: [{ label, start, sag, alpha, eta, g, m, k, n0, kn, which }]
//   show: { figure, curve, base, points, ends, endLabels, grid, axes, axisLabels, mirror, trueCurve, reveal, snap, reset,
//           presets, readouts, sliders, titles, ticks, zero, marker, tangent, gCurve, etaCurve, gEta }
//       all true except mirror and snap. base = the unperturbed y (dotted) when alpha != 0; mirror = -y, the other side of
//       a surface of revolution.
//   units: { S: '' };  digits: 3
//   labels: { S, Strue, diff, slope, integral, H, disks, none, undef, x, y, start, end, alpha, center, width, mode, g, m, k,
//             n0, kn, snap, reveal, hide, reset, panelS, panelEl, panelFirst, panelLemma, figure }

import { h } from '../dom.js';
import { mdInline } from '../render.js';

// ---------------------------------------------------------------------------
// Pure model (exported for script checks). A curve is a function x -> [y, y', y''].
// ---------------------------------------------------------------------------
export const lineCurve = ([x0, y0], [x1, y1]) => { const p = (y1 - y0) / (x1 - x0); return x => [y0 + p * (x - x0), p, 0]; };

// Natural cubic spline through the knots.
export function spline(xs, ys) {
  const n = xs.length, M = new Array(n).fill(0), c = new Array(n).fill(0), d = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const a = xs[i] - xs[i - 1], b = xs[i + 1] - xs[i], r = 6 * ((ys[i + 1] - ys[i]) / b - (ys[i] - ys[i - 1]) / a);
    const den = 2 * (a + b) - a * c[i - 1];
    c[i] = b / den; d[i] = (r - a * d[i - 1]) / den;
  }
  for (let i = n - 2; i > 0; i--) M[i] = d[i] - c[i] * M[i + 1];
  return x => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const hh = xs[i + 1] - xs[i], A = (xs[i + 1] - x) / hh, B = 1 - A;
    return [A * ys[i] + B * ys[i + 1] + ((A ** 3 - A) * M[i] + (B ** 3 - B) * M[i + 1]) * hh * hh / 6,
      (ys[i + 1] - ys[i]) / hh + ((1 - 3 * A * A) * M[i] + (3 * B * B - 1) * M[i + 1]) * hh / 6,
      A * M[i] + B * M[i + 1]];
  };
}

// The perturbation eta, zero at both ends.
export function etaCurve(e, x0, x1) {
  if (!e) return () => [0, 0, 0];
  const L = x1 - x0, amp = e.amp ?? 1;
  if (e.type === 'poly') return x => { const u = (x - x0) / L; return [amp * 4 * u * (1 - u), amp * 4 * (1 - 2 * u) / L, -amp * 8 / (L * L)]; };
  if (e.type === 'bump') {
    const c = e.center ?? x0 + L / 2, w = e.width ?? 0.2 * L;
    return x => {
      const r = (x - c) / w, q = 1 - r * r;
      if (q <= 1e-3) return [0, 0, 0];
      const v = amp * Math.exp(1 - 1 / q), a = -2 * r / (q * q), b = -2 * (1 + 3 * r * r) / (q * q * q);
      return [v, v * a / w, v * (a * a + b) / (w * w)];
    };
  }
  const k = (e.mode ?? 1) * Math.PI / L;
  return x => [amp * Math.sin(k * (x - x0)), amp * k * Math.cos(k * (x - x0)), -amp * k * k * Math.sin(k * (x - x0))];
}

// Integrand f(y, p) with its derivatives: [f, f_y, f_p, f_pp, f_py]. NaN where it is not defined.
export function integrand(kind, P) {
  const root = p => Math.sqrt(1 + p * p);
  if (kind === 'time') return (y, p) => {
    if (!(y > 0)) return [NaN, NaN, NaN, NaN, NaN];
    const q = root(p), r = Math.sqrt(2 * P.g * y);
    return [q / r, -q / (2 * y * r), p / (q * r), 1 / (q ** 3 * r), -p / (2 * y * q * r)];
  };
  if (kind === 'area') return (y, p) => { const q = root(p), c = 2 * Math.PI; return [c * y * q, c * q, c * y * p / q, c * y / q ** 3, c * p / q]; };
  if (kind === 'action') return (y, p) => [0.5 * P.m * p * p - P.m * P.g * y - 0.5 * P.k * y * y, -P.m * P.g - P.k * y, P.m * p, P.m, 0];
  if (kind === 'index') {
    const exp = P.nType === 'exp';
    return (y, p) => {
      const n = exp ? P.n0 * Math.exp(P.kn * y) : P.n0 + P.kn * y, dn = exp ? P.kn * n : P.kn, q = root(p);
      return [n * q, dn * q, n * p / q, n / q ** 3, dn * p / q];
    };
  }
  return (y, p) => { const q = root(p); return [q, 0, p / q, 1 / q ** 3, 0]; };
}

// Composite 5-point Gauss rule on [x0, x1]. For 'time', x = x0 + L w(u) with w = u^3 (10 - 15u + 6u^2) removes the
// integrable singularities where the curve leaves or returns to the starting height.
const GN = [-0.906179845938664, -0.538469310105683, 0, 0.538469310105683, 0.906179845938664];
const GW = [0.236926885056189, 0.478628670499366, 0.568888888888889, 0.478628670499366, 0.236926885056189];
export function integrate(fn, x0, x1, ease = false, N = 60) {
  const L = x1 - x0; let sum = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) {
    const u = (i + 0.5 + GN[j] / 2) / N;
    sum += GW[j] / 2 / N * (ease ? fn(x0 + L * u ** 3 * (10 - 15 * u + 6 * u * u)) * 30 * L * (u * (1 - u)) ** 2 : fn(x0 + L * u) * L);
  }
  return sum;
}
export function valueOf(kind, curve, P, [[x0], [x1]]) {
  const f = integrand(kind, P);
  return integrate(x => { const [y, p] = curve(x); return f(y, p)[0]; }, x0, x1, kind === 'time');
}
// Euler-Lagrange residual f_y - d/dx f_p, and the first integral f - p f_p.
export function residualAt(kind, curve, P, x) { const [y, p, pp] = curve(x), [, fy, , fpp, fpy] = integrand(kind, P)(y, p); return fy - fpy * p - fpp * pp; }
export function firstAt(kind, curve, P, x) { const [y, p] = curve(x), [f, , fp] = integrand(kind, P)(y, p); return f - p * fp; }

function cycloid([x0, y0], [x1, y1]) {
  const X = x1 - x0, Y = y1 - y0;
  if (Math.abs(y0) > 1e-9 || X <= 0 || Y < 0) return null;
  // (theta - sin theta) / (1 - cos theta) = X / Y increases on (0, 2 pi).
  let th = 2 * Math.PI;
  if (Y > 1e-9) {
    let a = 1e-6, b = 2 * Math.PI - 1e-9;
    for (let i = 0; i < 80; i++) { const c = (a + b) / 2; (c - Math.sin(c)) / (1 - Math.cos(c)) > X / Y ? b = c : a = c; }
    th = (a + b) / 2;
  }
  const R = Y > 1e-9 ? Y / (1 - Math.cos(th)) : X / (2 * Math.PI);
  return x => {
    const s = Math.max(0, (x - x0) / R);
    let a = 0, b = th, t = Math.min(th, Math.cbrt(6 * s));
    for (let i = 0; i < 60; i++) {
      const F = t - Math.sin(t) - s;
      F > 0 ? b = t : a = t;
      let next = t - F / (1 - Math.cos(t));
      if (!(next > a && next < b)) next = (a + b) / 2;
      if (Math.abs(next - t) < 1e-13) { t = next; break; }
      t = next;
    }
    const d = 1 - Math.cos(t);
    return [y0 + R * d, Math.sin(t) / d, -1 / (R * d * d)];
  };
}

function catenary([x0, y0], [x1, y1], which) {
  const X = x1 - x0, top = Math.min(y0, y1);
  if (!(top > 0) || X <= 0) return null;
  const found = [];
  for (const s0 of [-1, 1]) for (const s1 of [-1, 1]) {
    const F = a => a * (s1 * Math.acosh(Math.max(1, y1 / a)) - s0 * Math.acosh(Math.max(1, y0 / a))) - X;
    let pa = top * 1e-4, pf = F(pa);
    for (let i = 1; i <= 2000; i++) {
      const a = top * (1e-4 + (1 - 1e-4) * i / 2000), v = F(a);
      if (v === 0 || pf * v < 0) {
        let lo = pa, hi = a;
        for (let j = 0; j < 60; j++) { const c = (lo + hi) / 2; F(lo) * F(c) <= 0 ? hi = c : lo = c; }
        const r = (lo + hi) / 2, b = x0 - s0 * r * Math.acosh(Math.max(1, y0 / r));
        if (!found.some(q => Math.abs(q.a - r) < 1e-6 && Math.abs(q.b - b) < 1e-6)) found.push({ a: r, b });
      }
      pa = a; pf = v;
    }
  }
  if (!found.length) return null;
  found.sort((p, q) => q.a - p.a); // the shallow catenary has the larger neck radius
  const { a, b } = which === 'deep' ? found[found.length - 1] : found[0];
  return x => { const u = (x - b) / a; return [a * Math.cosh(u), Math.sinh(u), Math.cosh(u) / a]; };
}

function newtonPath([x0, y0], [x1, y1], { m, g, k }) {
  const T = x1 - x0;
  if (k <= 1e-12) { const v = (y1 - y0) / T + g * T / 2; return x => { const u = x - x0; return [y0 + v * u - g * u * u / 2, v - g * u, -g]; }; }
  const w = Math.sqrt(k / m), ye = -m * g / k, sn = Math.sin(w * T);
  if (Math.abs(sn) < 1e-6) return null;
  const A = y0 - ye, B = (y1 - ye - A * Math.cos(w * T)) / sn;
  return x => { const c = Math.cos(w * (x - x0)), s = Math.sin(w * (x - x0)), d = A * c + B * s; return [ye + d, w * (B * c - A * s), -w * w * d]; };
}

function shoot(ends, P) {
  const [[x0, y0], [x1, y1]] = ends, f = integrand('index', P), N = 200, hh = (x1 - x0) / N;
  const acc = (y, p) => { const [F, Fy] = f(y, 0); return F > 0 ? Fy / F * (1 + p * p) : NaN; };
  const run = p0 => {
    let y = y0, p = p0; const ys = [y], ps = [p];
    for (let i = 0; i < N; i++) {
      const a1 = acc(y, p), a2 = acc(y + hh / 2 * p, p + hh / 2 * a1), v2 = p + hh / 2 * a1,
        a3 = acc(y + hh / 2 * v2, p + hh / 2 * a2), v3 = p + hh / 2 * a2, v4 = p + hh * a3, a4 = acc(y + hh * v3, v4);
      y += hh / 6 * (p + 2 * v2 + 2 * v3 + v4); p += hh / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
      if (!Number.isFinite(y) || Math.abs(p) > 1e4) return null;
      ys.push(y); ps.push(p);
    }
    return { ys, ps };
  };
  const miss = th => { const r = run(Math.tan(th)); return r ? r.ys[N] - y1 : NaN; };
  let best = null, bestS = Infinity, pt = -1.54, pm = miss(pt);
  for (let i = 1; i <= 160; i++) {
    const t = -1.54 + 3.08 * i / 160, v = miss(t);
    if (Number.isFinite(pm) && Number.isFinite(v) && pm * v <= 0) {
      let lo = pt, hi = t, flo = pm;
      for (let j = 0; j < 50; j++) { const c = (lo + hi) / 2, fc = miss(c); flo * fc <= 0 ? hi = c : (lo = c, flo = fc); }
      const r = run(Math.tan((lo + hi) / 2));
      if (r && Math.abs(r.ys[N] - y1) < 1e-6) {
        const herm = (v0, d0, v1, d1, u) => (2 * u ** 3 - 3 * u * u + 1) * v0 + (u ** 3 - 2 * u * u + u) * hh * d0 + (3 * u * u - 2 * u ** 3) * v1 + (u ** 3 - u * u) * hh * d1;
        const curve = x => {
          const s = Math.max(0, Math.min(N - 1e-9, (x - x0) / hh)), j = Math.floor(s), u = s - j;
          const y = herm(r.ys[j], r.ps[j], r.ys[j + 1], r.ps[j + 1], u);
          const p = herm(r.ps[j], acc(r.ys[j], r.ps[j]), r.ps[j + 1], acc(r.ys[j + 1], r.ps[j + 1]), u);
          return [y, p, acc(y, p)];
        };
        const S = valueOf('index', curve, P, ends);
        if (S < bestS) { bestS = S; best = curve; }
      }
    }
    pt = t; pm = v;
  }
  return best;
}

// The curve that makes S stationary between the ends, or null.
export function extremal(kind, ends, P) {
  if (kind === 'time') return cycloid(ends[0], ends[1]);
  if (kind === 'area') return catenary(ends[0], ends[1], P.which);
  if (kind === 'action') return newtonPath(ends[0], ends[1], P);
  if (kind === 'index') return shoot(ends, P);
  return lineCurve(ends[0], ends[1]);
}
export const sum = (a, b, s = 1) => x => { const u = a(x), v = b(x); return [u[0] + s * v[0], u[1] + s * v[1], u[2] + s * v[2]]; };

// ---------------------------------------------------------------------------
// Widget
// ---------------------------------------------------------------------------
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, a = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...kids); return e; };
const DEFAULTS = {
  length: { ends: [[0, 0], [4, 2]], xRange: [-0.4, 4.4], yRange: [-0.8, 3], S: 'Length of the curve', unit: '' },
  time: { ends: [[0, 0], [4, 2]], xRange: [-0.4, 4.4], yRange: [-0.4, 3.2], S: 'Travel time', unit: 's' },
  area: { ends: [[-1, 1.6], [1, 1.6]], xRange: [-1.4, 1.4], yRange: [0, 2.2], S: 'Surface area', unit: '' },
  action: { ends: [[0, 0], [2, 0]], xRange: [-0.2, 2.2], yRange: [-1, 7], S: 'Action S', unit: 'J s' },
  index: { ends: [[0, 1], [4, 1]], xRange: [-0.4, 4.4], yRange: [0, 3], S: 'Optical length', unit: '' },
};

export function variationLab(el, cfg) {
  const kind = DEFAULTS[cfg.functional] ? cfg.functional : 'length', D = DEFAULTS[kind];
  const show = { figure: true, curve: true, base: true, points: true, ends: true, endLabels: true, grid: true, axes: true, axisLabels: true, mirror: false, trueCurve: true, reveal: true, snap: false,
    reset: true, presets: true, readouts: true, sliders: true, titles: true, ticks: true, zero: true, marker: true, tangent: true, gCurve: true, etaCurve: true, gEta: true, ...(cfg.show ?? {}) };
  const ends = cfg.ends ?? D.ends, [[x0, y0], [x1, y1]] = ends, L = x1 - x0;
  const [xlo, xhi] = cfg.xRange ?? D.xRange, [ylo, yhi] = cfg.yRange ?? D.yRange;
  const down = kind === 'time', equal = cfg.equal ?? kind !== 'action', digits = cfg.digits ?? 3;
  const Lb = { S: D.S, Strue: 'Value on the extremal curve', diff: 'Excess over the extremal', slope: 'Slope $dS/d\\alpha$ at $\\alpha=0$', integral: '$\\int g\\,\\eta\\,dx$',
    H: "$f-y'\\,\\partial f/\\partial y'$ (smallest to largest)", disks: 'Two flat end disks', none: 'no smooth curve', undef: 'undefined',
    x: kind === 'action' ? 't' : 'x', y: down ? 'y (downward)' : 'y', start: '', end: '', alpha: '$\\alpha$', center: 'Bump center', width: 'Bump half-width', mode: 'Half waves',
    g: 'Gravity g', m: 'Mass m', k: 'Spring k', n0: '$n_0$', kn: 'Index gradient', snap: 'Snap to the extremal', reveal: 'Show the extremal', hide: 'Hide the extremal', reset: 'Reset',
    panelS: '$S(\\alpha)$', panelEl: "$\\partial f/\\partial y-\\dfrac{d}{dx}\\,\\partial f/\\partial y'$ along the curve", panelFirst: "$f-y'\\,\\partial f/\\partial y'$ along the curve",
    panelLemma: null, figure: 'Curve between two fixed ends', ...(cfg.labels ?? {}) };
  const unit = cfg.units?.S ?? D.unit;
  const P0 = { g: cfg.g ?? (kind === 'time' ? 9.8 : 0), m: cfg.m ?? 1, k: cfg.k ?? 0, n0: cfg.n0 ?? 1, kn: cfg.kn ?? 0.3, nType: cfg.nType ?? 'linear', which: cfg.which ?? 'shallow' };
  const asEta = e => e == null ? null : { amp: 1, mode: 1, center: x0 + L / 2, width: 0.2 * L, ...(typeof e === 'string' ? { type: e } : e) };
  const npts = cfg.at ? cfg.at.length : Math.max(0, Math.min(7, cfg.points ?? 3));
  const at = cfg.at ?? Array.from({ length: npts }, (_, i) => x0 + L * (i + 1) / (npts + 1));
  const st = { P: { ...P0 }, eta: asEta(cfg.eta), alpha: cfg.alpha ?? 0, start: cfg.start ?? 'line', sag: cfg.sag ?? 1, delta: at.map(() => 0), revealed: !cfg.hideTrue };
  const aRange = cfg.alphaRange ?? [-1, 1];
  const panels = (cfg.panels ?? []).filter(p => ['S', 'el', 'first', 'lemma'].includes(p));
  const reads = cfg.readouts ?? ['S'];
  const sliderKeys = cfg.sliders ?? (st.eta ? ['alpha'] : []);
  const R = { alpha: [...aRange, (aRange[1] - aRange[0]) / 200], center: [x0 + 0.05 * L, x1 - 0.05 * L, L / 100], width: [0.05 * L, 0.4 * L, L / 100], mode: [1, 5, 1],
    g: kind === 'time' ? [1, 20, 0.2] : [0, 12, 0.5], m: [0.5, 3, 0.5], k: [0, 8, 0.5], n0: [0.5, 3, 0.1], kn: [-0.3, 1, 0.05], ...(cfg.ranges ?? {}) };

  // ---- curves ----
  let trueC = extremal(kind, ends, st.P);
  const line = lineCurve(ends[0], ends[1]);
  // The starting curve is a formula; dragging adds a spline through the displacements, zero at the ends.
  const baseStart = () => {
    if (st.start === 'true' && trueC) return trueC;
    if (st.start === 'parabola') { const bow = etaCurve({ type: 'poly', amp: st.sag }, x0, x1); return sum(line, bow); }
    if (Array.isArray(st.start)) return sum(line, spline([x0, ...at, x1], [0, ...at.map((x, i) => (st.start[i] ?? line(x)[0]) - line(x)[0]), 0]));
    return line;
  };
  let start = baseStart();
  const plain = () => st.delta.some(d => d) ? sum(start, spline([x0, ...at, x1], [0, ...st.delta, 0])) : start;
  const eta = () => etaCurve(st.eta, x0, x1);
  const drawn = () => st.eta && st.alpha ? sum(plain(), eta(), st.alpha) : plain();
  const gAt = curve => {
    if (Array.isArray(cfg.gFunc)) { const n = cfg.gFunc.length, f = spline(cfg.gFunc.map((_, i) => x0 + L * i / (n - 1)), cfg.gFunc); return x => f(x)[0]; }
    return x => residualAt(kind, curve, st.P, x);
  };
  const S = curve => valueOf(kind, curve, st.P, ends);
  const fmtv = (v, u = unit) => Number.isFinite(v) ? `${+v.toFixed(digits) || 0}${u ? ` ${u}` : ''}` : Lb.undef;
  const tick = v => String(+v.toPrecision(3) || 0);

  // ---- main picture ----
  const W = 360, pad = 20;
  let sx = (W - 2 * pad) / (xhi - xlo), sy = equal ? sx : 200 / (yhi - ylo);
  if (equal && sy * (yhi - ylo) > 270) sx = sy = 270 / (yhi - ylo);
  const H = sy * (yhi - ylo) + 2 * pad, ox = (W - sx * (xhi - xlo)) / 2;
  const X = x => ox + (x - xlo) * sx, Y = y => down ? pad + (y - ylo) * sy : H - pad - (y - ylo) * sy;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H.toFixed(0)}`, role: 'img', 'aria-label': Lb.figure });
  const clipId = `vl-clip-${Math.random().toString(36).slice(2, 8)}`;
  svg.append(s('clipPath', { id: clipId }, s('rect', { x: X(xlo), y: pad - 8, width: sx * (xhi - xlo), height: H - 2 * pad + 16 })));
  const back = s('g'), front = s('g');
  const handles = at.map((x, i) => s('circle', { r: 8, class: 'w-handle gold' }));
  svg.append(back, front, ...(show.points ? handles : []));
  handles.forEach((c, i) => c.addEventListener('pointerdown', e => {
    e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    const move = ev => {
      const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const ctm = svg.getScreenCTM(); if (!ctm) return;
      const q = pt.matrixTransform(ctm.inverse()).y, v = down ? ylo + (q - pad) / sy : ylo + (H - pad - q) / sy;
      st.delta[i] = Math.max(ylo, Math.min(yhi, v)) - start(at[i])[0] - (st.eta ? st.alpha * eta()(at[i])[0] : 0);
      redraw();
    };
    const up = () => { for (const [t, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) window.removeEventListener(t, f); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }));
  const text = (x, y, str, a = {}) => s('text', { x, y, 'font-size': 10.5, fill: 'var(--muted)', ...a }, str);
  const pathD = (fn, mapY = Y) => {
    let d = '', pen = false;
    for (let i = 0; i <= 160; i++) {
      // points crowd towards the start, where a cycloid is vertical
      const x = x0 + L * (down ? (i / 160) ** 2 : i / 160), y = fn(x);
      if (!Number.isFinite(y)) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${X(x).toFixed(1)} ${Math.max(-50, Math.min(H + 50, mapY(y))).toFixed(1)}`; pen = true;
    }
    return d;
  };
  const curvePath = (fn, stroke, width, extra = {}) => s('path', { d: pathD(x => fn(x)[0]), fill: 'none', stroke, 'stroke-width': width, 'clip-path': `url(#${clipId})`, ...extra });
  function paintFigure(cur) {
    const g = [], steps = (a, b) => { const st0 = Math.max(1, Math.ceil((b - a) / 10)), out = []; for (let k = Math.ceil(a); k <= b; k += st0) out.push(k); return out; };
    for (const k of steps(xlo, xhi)) {
      if (show.grid) g.push(s('line', { x1: X(k), x2: X(k), y1: Y(ylo), y2: Y(yhi), class: 'w-grid' }));
    }
    for (const k of steps(ylo, yhi)) if (show.grid) g.push(s('line', { x1: X(xlo), x2: X(xhi), y1: Y(k), y2: Y(k), class: 'w-grid' }));
    const axY = Math.max(ylo, Math.min(yhi, 0)), axX = Math.max(xlo, Math.min(xhi, 0));
    if (show.axes) g.push(s('line', { x1: X(xlo), x2: X(xhi), y1: Y(axY), y2: Y(axY), stroke: 'var(--muted)', 'stroke-width': 1 }),
      s('line', { x1: X(axX), x2: X(axX), y1: Y(ylo), y2: Y(yhi), stroke: 'var(--muted)', 'stroke-width': 1 }));
    if (show.axisLabels) g.push(text(X(xhi), Y(axY) + (down || Y(axY) > H - pad - 1 ? 13 : -5), Lb.x, { 'text-anchor': 'end' }),
      text(X(axX) + 5, down ? Y(yhi) - 2 : Y(yhi) + 9, Lb.y));
    back.replaceChildren(...g);
    const f = [];
    if (show.mirror) f.push(s('path', { d: pathD(x => cur(x)[0], v => Y(-v)), fill: 'none', stroke: 'var(--vec)', 'stroke-width': 1.5, opacity: 0.45, 'clip-path': `url(#${clipId})` }));
    if (show.base && st.eta && st.alpha) f.push(curvePath(plain(), 'var(--muted)', 1.5, { 'stroke-dasharray': '2 3' }));
    if (show.curve) f.push(curvePath(cur, 'var(--vec)', 3));
    if (show.trueCurve && st.revealed && trueC) f.push(curvePath(trueC, 'var(--basis)', 2.2, { 'stroke-dasharray': '6 4' }));
    ends.forEach(([x, y], i) => {
      if (show.ends) f.push(s('circle', { cx: X(x), cy: Y(y), r: 5.5, fill: 'var(--ink)' }));
      const nm = i ? Lb.end : Lb.start;
      if (show.endLabels && nm) f.push(text(X(x) + (i ? -4 : 4), Y(y) - 9, nm, { 'text-anchor': i ? 'end' : 'start', fill: 'var(--ink)', 'font-weight': 650 }));
    });
    front.replaceChildren(...f);
    handles.forEach((c, i) => { const y = cur(at[i])[0]; c.setAttribute('cx', X(at[i])); c.setAttribute('cy', Math.max(pad - 8, Math.min(H - pad + 8, Y(y)))); });
  }

  // ---- panels ----
  const PH = 120, PL = 44, PR = 350, PT = 8, PB = PH - 18;
  const panelSvg = {};
  const lemmaTitle = () => {
    const parts = [show.gCurve && '$g$ (blue)', show.etaCurve && '$\\eta$ (orange, own scale)', show.gEta && '$g\\,\\eta$ (gold area)'].filter(Boolean);
    return parts.join(', ');
  };
  const titles = { S: Lb.panelS, el: Lb.panelEl, first: Lb.panelFirst, lemma: Lb.panelLemma ?? lemmaTitle() };
  const panelEls = panels.map(p => h('div', {}, show.titles ? h('div', { style: 'padding:8px 6px 2px;font-size:15px' }, mdInline(titles[p])) : '',
    panelSvg[p] = s('svg', { viewBox: `0 0 ${W} ${PH}`, role: 'img', 'aria-label': `panel ${p}`, style: 'touch-action:pan-y' })));
  const frame = (lo, hi, xa, xb, xName) => {
    const py = v => PB - (v - lo) / (hi - lo) * (PB - PT), px = x => PL + (x - xa) / (xb - xa) * (PR - PL);
    const g = [s('line', { x1: PL, x2: PL, y1: PT, y2: PB, stroke: 'var(--muted)', 'stroke-width': 1 }), s('line', { x1: PL, x2: PR, y1: PB, y2: PB, stroke: 'var(--line)', 'stroke-width': 1 })];
    if (show.zero && lo < 0 && hi > 0) g.push(s('line', { x1: PL, x2: PR, y1: py(0), y2: py(0), stroke: 'var(--muted)', 'stroke-width': 0.8, 'stroke-dasharray': '3 3' }));
    if (show.ticks) g.push(text(PL - 4, PT + 8, tick(hi), { 'text-anchor': 'end', 'font-size': 9.5 }), text(PL - 4, PB, tick(lo), { 'text-anchor': 'end', 'font-size': 9.5 }),
      text(PL, PB + 12, tick(xa), { 'font-size': 9.5 }), text(PR, PB + 12, tick(xb), { 'text-anchor': 'end', 'font-size': 9.5 }), text((PL + PR) / 2, PB + 12, xName, { 'text-anchor': 'middle', 'font-size': 9.5 }));
    return { g, px, py };
  };
  const poly = (pts, px, py, stroke, width = 2.2, extra = {}) => {
    let d = '', pen = false;
    for (const [x, v] of pts) {
      if (!Number.isFinite(v)) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${px(x).toFixed(1)} ${Math.max(PT - 4, Math.min(PB + 4, py(v))).toFixed(1)}`; pen = true;
    }
    return s('path', { d, fill: 'none', stroke, 'stroke-width': width, ...extra });
  };
  // the sampled interior of the interval (the ends can be singular)
  const along = fn => Array.from({ length: 241 }, (_, i) => { const x = x0 + L * (0.01 + 0.98 * i / 240); return [x, fn(x)]; });
  // a robust symmetric bound: a few huge values near a singular end do not flatten the rest
  const bound = (pts, floor) => { const a = pts.map(p => Math.abs(p[1])).filter(Number.isFinite).sort((u, v) => u - v); return Math.max(floor, 1.15 * (a[Math.floor(0.94 * (a.length - 1))] ?? 0)); };
  const clean = pts => pts.map(([x, v]) => [x, Math.abs(v) < 1e-7 ? 0 : v]);

  function paintPanel(p, cur) {
    const node = panelSvg[p];
    if (p === 'S') {
      const [a, b] = aRange, base = plain(), e = eta(), val = al => S(al ? sum(base, e, al) : base);
      const pts = Array.from({ length: 41 }, (_, i) => { const al = a + (b - a) * i / 40; return [al, val(al)]; });
      const vs = pts.map(q => q[1]).filter(Number.isFinite);
      let [lo, hi] = cfg.sRange ?? [Math.min(...vs), Math.max(...vs)];
      if (!vs.length && !cfg.sRange) [lo, hi] = [0, 1];
      if (!cfg.sRange) { const m = Math.max((hi - lo) * 0.12, 1e-3 * Math.abs(hi) + 1e-3); lo -= m; hi += m; }
      const F = frame(lo, hi, a, b, 'α');
      F.g.push(poly(pts, F.px, F.py, 'var(--vec)'));
      const S0 = val(0), slope = (val(1e-4) - val(-1e-4)) / 2e-4, d = 0.3 * (b - a);
      if (show.tangent && Number.isFinite(slope) && a < 0 && b > 0) F.g.push(poly([[Math.max(a, -d), S0 + slope * Math.max(a, -d)], [Math.min(b, d), S0 + slope * Math.min(b, d)]], F.px, F.py, 'var(--covec)', 1.6, { 'stroke-dasharray': '5 3' }));
      const now = val(st.alpha);
      if (show.marker && Number.isFinite(now)) F.g.push(s('circle', { cx: F.px(st.alpha), cy: Math.max(PT, Math.min(PB, F.py(now))), r: 4.5, fill: 'var(--gold)' }));
      node.replaceChildren(...F.g);
    } else if (p === 'el' || p === 'first') {
      const pts = clean(along(x => p === 'el' ? residualAt(kind, cur, st.P, x) : firstAt(kind, cur, st.P, x)));
      let range = p === 'el' ? cfg.elRange : cfg.firstRange;
      if (!range && p === 'el') { const m = bound(pts, 0.5); range = [-m, m]; }
      if (!range) {
        const v = pts.map(q => q[1]).filter(Number.isFinite).sort((u, w) => u - w);
        const lo = v[Math.floor(0.03 * (v.length - 1))] ?? 0, hi = v[Math.ceil(0.97 * (v.length - 1))] ?? 1, mid = (lo + hi) / 2;
        const half = Math.max(0.6 * (hi - lo), 0.1 * Math.abs(mid), 0.1);
        range = [mid - half, mid + half];
      }
      const F = frame(range[0], range[1], x0, x1, Lb.x);
      F.g.push(poly(pts, F.px, F.py, 'var(--vec)'));
      node.replaceChildren(...F.g);
    } else {
      const e = eta(), g = gAt(cur), gp = clean(along(g)), amp = Math.abs(st.eta?.amp ?? 1) || 1;
      const m = bound(gp, 0.5) * Math.max(1, amp), F = frame(-m, m, x0, x1, Lb.x);
      if (show.gEta && st.eta) {
        const prod = gp.map(([x, v]) => [x, v * e(x)[0]]).filter(q => Number.isFinite(q[1]));
        F.g.push(s('polygon', { points: [[x0, 0], ...prod, [x1, 0]].map(([x, v]) => `${F.px(x).toFixed(1)},${Math.max(PT, Math.min(PB, F.py(v))).toFixed(1)}`).join(' '), fill: 'var(--gold)', 'fill-opacity': 0.4, stroke: 'var(--gold)', 'stroke-width': 1 }));
      }
      if (show.gCurve) F.g.push(poly(gp, F.px, F.py, 'var(--vec)'));
      if (show.etaCurve && st.eta) F.g.push(poly(along(x => e(x)[0] / amp * 0.85 * m), F.px, F.py, 'var(--covec)', 2));
      // the two vertical scales differ, so only g and g*eta carry numbers
      node.replaceChildren(...F.g);
    }
  }

  // ---- readouts ----
  const cell = {};
  const names = { S: Lb.S, Strue: Lb.Strue, diff: Lb.diff, slope: Lb.slope, integral: Lb.integral, H: Lb.H, disks: Lb.disks };
  const readEl = show.readouts && reads.length ? h('div', { class: 'readout' }, reads.filter(k => names[k]).map(k => h('div', {}, h('span', {}, mdInline(names[k])), ': ', cell[k] = h('b', {})))) : '';
  function paintReadouts(cur) {
    const set = (k, v) => { if (cell[k]) cell[k].textContent = v; };
    const now = S(cur), visible = st.revealed, St = trueC ? S(trueC) : NaN;
    set('S', fmtv(now));
    set('Strue', !visible ? '?' : trueC ? fmtv(St) : Lb.none);
    set('diff', !visible ? '?' : trueC ? fmtv(now - St) : Lb.none);
    if (cell.slope) {
      const base = plain(), e = eta(), v = (S(sum(base, e, 1e-4)) - S(sum(base, e, -1e-4))) / 2e-4;
      set('slope', fmtv(Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v, ''));
    }
    if (cell.integral) { const g = gAt(cur), e = eta(); set('integral', fmtv(integrate(x => g(x) * e(x)[0], x0, x1, down), '')); }
    if (cell.H) { const v = along(x => firstAt(kind, cur, st.P, x)).map(q => q[1]); set('H', v.every(Number.isFinite) ? `${fmtv(Math.min(...v), '')} to ${fmtv(Math.max(...v), '')}` : Lb.undef); }
    set('disks', fmtv(Math.PI * (y0 * y0 + y1 * y1)));
  }

  // ---- controls ----
  const inps = {}, shown = {};
  const get = k => k === 'alpha' ? st.alpha : ['center', 'width', 'mode'].includes(k) ? st.eta?.[k] : st.P[k];
  const set = (k, v) => {
    if (k === 'alpha') st.alpha = v;
    else if (['center', 'width', 'mode'].includes(k)) { if (st.eta) st.eta[k] = v; }
    else { st.P[k] = v; refresh(); }
  };
  const refresh = () => { trueC = extremal(kind, ends, st.P); start = baseStart(); };
  const sliderEls = show.sliders ? sliderKeys.filter(k => R[k]).map(k => {
    const [lo, hi, step] = R[k];
    const inp = inps[k] = h('input', { type: 'range', min: lo, max: hi, step, 'aria-label': k });
    inp.addEventListener('input', () => { set(k, +inp.value); redraw(); });
    return h('label', { class: 'wslider' }, h('span', {}, mdInline(Lb[k])), inp, shown[k] = h('span', { style: 'min-width:3.2em;text-align:right;font-variant-numeric:tabular-nums' }));
  }) : [];
  const btn = (txt, fn) => h('button', { class: 'btn ghost', type: 'button', onclick: fn }, mdInline(txt));
  const reset = () => {
    Object.assign(st, { P: { ...P0 }, eta: asEta(cfg.eta), alpha: cfg.alpha ?? 0, start: cfg.start ?? 'line', sag: cfg.sag ?? 1, delta: at.map(() => 0), revealed: !cfg.hideTrue });
    refresh(); redraw();
  };
  const apply = p => {
    for (const k of ['g', 'm', 'k', 'n0', 'kn', 'which']) if (p[k] != null) st.P[k] = p[k];
    if (p.start != null || p.sag != null) { st.start = p.start ?? st.start; st.sag = p.sag ?? st.sag; st.delta = at.map(() => 0); }
    if (p.alpha != null) st.alpha = p.alpha;
    if (p.eta !== undefined) st.eta = asEta(p.eta);
    refresh(); redraw();
  };
  const revBtn = cfg.hideTrue && show.reveal && show.trueCurve ? btn(Lb.reveal, () => { st.revealed = !st.revealed; redraw(); }) : null;
  const buttons = [revBtn,
    show.snap ? btn(Lb.snap, () => { if (trueC) { st.start = 'true'; st.delta = at.map(() => 0); st.alpha = 0; start = baseStart(); redraw(); } }) : null,
    show.reset ? btn(Lb.reset, reset) : null,
    ...(show.presets ? (cfg.presets ?? []).map(pr => btn(pr.label, () => apply(pr))) : [])].filter(Boolean);

  function redraw() {
    const cur = drawn();
    if (show.figure) paintFigure(cur);
    for (const p of panels) paintPanel(p, cur);
    paintReadouts(cur);
    for (const [k, inp] of Object.entries(inps)) { inp.value = get(k); shown[k].textContent = String(+(+get(k)).toFixed(2)); }
    if (revBtn) revBtn.textContent = st.revealed ? Lb.hide : Lb.reveal;
  }

  el.append(...[show.figure ? svg : null, readEl || null, ...sliderEls, ...panelEls, buttons.length ? h('div', { class: 'wbtns' }, buttons) : null].filter(Boolean));
  redraw();
}
