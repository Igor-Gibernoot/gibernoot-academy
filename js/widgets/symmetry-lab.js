// symmetry-lab
//
// Apply a transformation to a mechanical system, test whether L is invariant, and watch a candidate conserved quantity.
// The motion is integrated (RK4) from (q0, v0). Signs follow Lemos 2.7:
//     t' = t + eps X,   q'(t') = q(t) + eps Psi,      C = sum p (qdot X - Psi) - L X   (+ G),
// where G(q, t) is defined by dL = eps dG/dt when the action is invariant only up to a total derivative (quasi).
//
//   system: 'uniform' (particle, V = m g y; g = 0 is a free particle) | 'central' (V = -kappa / sqrt(r^2 + soft^2))
//           | 'aniso' (V = (kx x^2 + ky y^2)/2) | 'helix' (3D: V = k (x^2+y^2)/2 - c (x cos(z/b) + y sin(z/b)))
//           | 'two' (two bodies in the plane: spring k, rest length l0, anchor spring on body 1, gravity g)
//   m, g, kappa, soft, kx, ky, k, c, b, m1, m2, l0, anchor: parameters
//   drive, Omega: V is multiplied by 1 + drive sin(Omega t)   (explicit time dependence; default drive 0)
//   q0, v0: [x, y] | [x, y, z] (helix) | [x1, y1, x2, y2] (two);  duration (s);  range: half-width of the plane (m)
//   transform: 'translate' | 'rotate' | 'screw' | 'time' | 'boost' | 'none'
//       translate r' = r + eps n      rotate r' = R(eps) r      screw r' = R(eps) r, z' = z + pitch eps
//       time t' = t + eps (X = 1)     boost r' = r - eps n t
//   transforms: [names] offered as buttons;  dir: direction n in degrees;  pitch (default b);  X: time shift per eps
//   eps: value (rotate and screw: DEGREES);  epsRange: [lo, hi]
//   views: ['plane', 'paths'] (default ['plane']);  plots: ['dL', 'Q'] (default both)
//   quantity: 'auto' (matches the transform) | 'px' | 'py' | 'pz' | 'Lz' | 'screw' | 'h' | 'boost' (M X.n - P.n t)
//             | 'C' (Lemos, without G) | 'Cbar' (Lemos, with G);  quantities: [keys] offered as buttons
//   coords: ['x','y','z','x1','y1','x2','y2'] offered in the paths view;  coord: the one shown first
//   time: marked instant (s);  interval: [t1, t2] marked in the paths view
//   sliders: ['eps','time', 'dir','pitch','X','g','k','kx','ky','kappa','c','b','m','m1','m2','l0','anchor','drive','Omega']
//            (default ['eps']);  ranges: { key: [lo, hi] }
//   readouts: ['verdict','dL','quantity','noether','gauge','momenta','lagrangian','transform']  (default verdict, dL, quantity)
//   guess: true   verdict, plots and readouts stay hidden until the Reveal button
//   presets: [{ label, ...config overrides }]
//   show: see SHOW below (every drawn element);  labels: { .. }
import { h } from '../dom.js';
import { mdInline } from '../render.js';

// ---------------------------------------------------------------------------
// Pure model (exported for script checks). Coordinates are a flat list: `dim` numbers per body.
// ---------------------------------------------------------------------------
const RAD = Math.PI / 180;
export const PARAMS = { m: 1, g: 2, kappa: 6, soft: 0.5, kx: 1, ky: 3, k: 1, c: 1.5, b: 0.8, m1: 1, m2: 2, l0: 1.5, anchor: 0, drive: 0, Omega: 3 };
export const SYSTEMS = {
  uniform: { dim: 2, q0: [-2, 0], v0: [0.6, 4], duration: 4, params: {} },
  central: { dim: 2, q0: [2, 0], v0: [0, 1.2], duration: 12, params: {} },
  aniso: { dim: 2, q0: [2, 0], v0: [0.5, 1.5], duration: 8, params: {} },
  helix: { dim: 3, q0: [1.5, 0, 0], v0: [0, 1.2, 0.5], duration: 10, params: {} },
  two: { dim: 2, q0: [-1, 0, 0.6, 0.3], v0: [0.2, -0.8, 0.3, 0.7], duration: 6, params: { k: 4, g: 0 } },
};

export function buildSystem(cfg = {}) {
  const name = SYSTEMS[cfg.system] ? cfg.system : 'uniform', D = SYSTEMS[name];
  const P = { ...PARAMS, ...D.params };
  for (const key of Object.keys(PARAMS)) if (cfg[key] != null) P[key] = cfg[key];
  const two = name === 'two', dim = D.dim;
  const masses = two ? [P.m1, P.m2] : [P.m];
  const f = t => 1 + P.drive * Math.sin(P.Omega * t);
  // potential at unit drive factor, and its gradient
  const V0 = q => {
    if (name === 'uniform') return P.m * P.g * q[1];
    if (name === 'central') return -P.kappa / Math.hypot(q[0], q[1], P.soft);
    if (name === 'aniso') return (P.kx * q[0] ** 2 + P.ky * q[1] ** 2) / 2;
    if (name === 'helix') return P.k * (q[0] ** 2 + q[1] ** 2) / 2 - P.c * (q[0] * Math.cos(q[2] / P.b) + q[1] * Math.sin(q[2] / P.b));
    const d = Math.hypot(q[2] - q[0], q[3] - q[1]);
    return P.k * (d - P.l0) ** 2 / 2 + P.anchor * (q[0] ** 2 + q[1] ** 2) / 2 + P.g * (P.m1 * q[1] + P.m2 * q[3]);
  };
  const grad = q => {
    if (name === 'uniform') return [0, P.m * P.g];
    if (name === 'central') { const r3 = Math.hypot(q[0], q[1], P.soft) ** 3; return [P.kappa * q[0] / r3, P.kappa * q[1] / r3]; }
    if (name === 'aniso') return [P.kx * q[0], P.ky * q[1]];
    if (name === 'helix') {
      const cs = Math.cos(q[2] / P.b), sn = Math.sin(q[2] / P.b);
      return [P.k * q[0] - P.c * cs, P.k * q[1] - P.c * sn, P.c * (q[0] * sn - q[1] * cs) / P.b];
    }
    const dx = q[2] - q[0], dy = q[3] - q[1], d = Math.hypot(dx, dy) || 1e-9, F = P.k * (d - P.l0) / d;
    return [-F * dx + P.anchor * q[0], -F * dy + P.anchor * q[1] + P.m1 * P.g, F * dx, F * dy + P.m2 * P.g];
  };
  const M = masses.reduce((a, b) => a + b, 0);
  const mass = i => masses[Math.floor(i / dim)];
  const V = (q, t) => f(t) * V0(q);
  const T = v => v.reduce((a, x, i) => a + mass(i) * x * x / 2, 0);
  return { name, dim, masses, M, mass, P, n: dim * masses.length, V, T, L: (q, v, t) => T(v) - V(q, t),
    accel: (q, t) => grad(q).map((x, i) => -f(t) * x / mass(i)),
    q0: cfg.q0 ?? D.q0, v0: cfg.v0 ?? D.v0, duration: cfg.duration ?? D.duration };
}

export function simulate(sys, q0 = sys.q0, v0 = sys.v0, t0 = 0, t1 = sys.duration, dt = 0.005) {
  const N = Math.max(1, Math.ceil(Math.abs(t1 - t0) / dt - 1e-9)), hh = (t1 - t0) / N, n = q0.length;
  let q = [...q0], v = [...v0];
  const qs = [q], vs = [v];
  const add = (a, b, s) => a.map((x, i) => x + s * b[i]);
  for (let k = 0; k < N; k++) {
    const t = t0 + k * hh;
    const a1 = sys.accel(q, t), v2 = add(v, a1, hh / 2), a2 = sys.accel(add(q, v, hh / 2), t + hh / 2),
      v3 = add(v, a2, hh / 2), a3 = sys.accel(add(q, v2, hh / 2), t + hh / 2), v4 = add(v, a3, hh), a4 = sys.accel(add(q, v3, hh), t + hh);
    q = q.map((x, i) => x + hh / 6 * (v[i] + 2 * v2[i] + 2 * v3[i] + v4[i]));
    v = v.map((x, i) => x + hh / 6 * (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i]));
    qs.push(q); vs.push(v);
  }
  const at = t => {
    const s = Math.max(0, Math.min(N, (t - t0) / hh)), j = Math.min(N - 1, Math.floor(s)), u = s - j;
    // cubic Hermite in q, linear in v
    const q2 = 2 * u ** 3 - 3 * u * u + 1, q3 = u ** 3 - 2 * u * u + u, q4 = 3 * u * u - 2 * u ** 3, q5 = u ** 3 - u * u;
    return { q: qs[j].map((x, i) => q2 * x + q3 * hh * vs[j][i] + q4 * qs[j + 1][i] + q5 * hh * vs[j + 1][i]),
      v: vs[j].map((x, i) => x + u * (vs[j + 1][i] - x)) };
  };
  // the path continues outside the run (needed by time shifts): integrate the extra piece once
  let before = null, after = null;
  const run = { t0, t1, at, qs, vs };
  run.state = t => {
    if (t < t0 - 1e-9) return (before ??= simulate(sys, q0, v0, t0, t0 - 3, dt)).at(t);
    if (t > t1 + 1e-9) return (after ??= simulate(sys, qs[N], vs[N], t1, t1 + 3, dt)).at(t);
    return at(t);
  };
  return run;
}

// Transformation: { type, dir (deg), pitch, X }. eps in SI units (radians for rotate and screw).
export function generator(sys, tr) {
  const { dim } = sys, n = [Math.cos((tr.dir ?? 0) * RAD), Math.sin((tr.dir ?? 0) * RAD)], pitch = tr.pitch ?? sys.P.b;
  const X = tr.X ?? (tr.type === 'time' ? 1 : 0);
  const psi = (q, t) => q.map((x, i) => {
    const a = i % dim, base = i - a;
    if (tr.type === 'translate') return a < 2 ? n[a] : 0;
    if (tr.type === 'boost') return a < 2 ? -n[a] * t : 0;
    if (tr.type === 'rotate' || tr.type === 'screw') return a === 0 ? -q[base + 1] : a === 1 ? q[base] : tr.type === 'screw' ? pitch : 0;
    return 0;
  });
  // finite transformation of a state at time t
  const map = (q, v, t, eps) => {
    let q2 = q, v2 = v;
    if (tr.type === 'translate') q2 = q.map((x, i) => x + eps * psi(q, t)[i]);
    else if (tr.type === 'boost') { q2 = q.map((x, i) => x + eps * psi(q, t)[i]); v2 = v.map((x, i) => x - (i % dim < 2 ? eps * n[i % dim] : 0)); }
    else if (tr.type === 'rotate' || tr.type === 'screw') {
      const c = Math.cos(eps), s = Math.sin(eps);
      const rot = u => u.map((x, i) => { const a = i % dim, base = i - a; return a === 0 ? c * x - s * u[base + 1] : a === 1 ? s * u[base] + c * x : x; });
      q2 = rot(q); v2 = rot(v);
      if (tr.type === 'screw' && dim === 3) q2 = q2.map((x, i) => (i % dim === 2 ? x + pitch * eps : x));
    }
    return { q: q2, v: v2, t: t + eps * X };
  };
  return { psi, X, map, n, pitch };
}

export function deltaL(sys, gen, q, v, t, eps) {
  const u = gen.map(q, v, t, eps);
  return sys.L(u.q, u.v, u.t) - sys.L(q, v, t);
}
const delta1 = (sys, gen, q, v, t) => (deltaL(sys, gen, q, v, t, 1e-5) - deltaL(sys, gen, q, v, t, -1e-5)) / 2e-5;

// Is delta1 zero, a total derivative dG/dt (affine in v, with a(q,t).v + b(q,t) closed), or neither?
export function classify(sys, gen) {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const vec = () => Array.from({ length: sys.n }, () => 4 * rnd() - 2);
  const d = (q, v, t) => delta1(sys, gen, q, v, t), zero = new Array(sys.n).fill(0), e = i => zero.map((_, j) => (i === j ? 1 : 0));
  const b = (q, t) => d(q, zero, t), a = (q, t, i) => d(q, e(i), t) - b(q, t);
  const k = 1e-3, move = (q, i, s) => q.map((x, j) => (i === j ? x + s : x));
  let allZero = true, total = true;
  for (let s = 0; s < 12; s++) {
    const q = vec(), v = vec(), t = 3 * rnd(), val = d(q, v, t);
    if (Math.abs(val) > 1e-5) allZero = false;
    const ai = q.map((_, i) => a(q, t, i));
    if (Math.abs(val - b(q, t) - ai.reduce((sum, x, i) => sum + x * v[i], 0)) > 1e-5) total = false;
    for (let i = 0; i < sys.n && total; i++) {
      const bq = (b(move(q, i, k), t) - b(move(q, i, -k), t)) / (2 * k), at = (a(q, t + k, i) - a(q, t - k, i)) / (2 * k);
      if (Math.abs(bq - at) > 1e-3) total = false;
      for (let j = i + 1; j < sys.n && total; j++)
        if (Math.abs((a(move(q, j, k), t, i) - a(move(q, j, -k), t, i)) - (a(move(q, i, k), t, j) - a(move(q, i, -k), t, j))) / (2 * k) > 1e-3) total = false;
    }
  }
  return allZero ? 'invariant' : total ? 'total' : 'broken';
}

// G(q, t) with dL = eps dG/dt (only meaningful when classify(..) !== 'broken'), G(0, 0) = 0.
const GN = [-0.906179845938664, -0.538469310105683, 0, 0.538469310105683, 0.906179845938664];
const GW = [0.236926885056189, 0.478628670499366, 0.568888888888889, 0.478628670499366, 0.236926885056189];
const quad = (fn, a, b, N) => {
  let sum = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) sum += GW[j] / 2 * fn(a + (b - a) * (i + 0.5 + GN[j] / 2) / N);
  return sum * (b - a) / N;
};
export function gauge(sys, gen, q, t) {
  const zero = new Array(sys.n).fill(0);
  // along time at the reference point q = 0, then along the straight line to q at time t
  const inTime = quad(u => delta1(sys, gen, zero, zero, u), 0, t, 4);
  const inSpace = quad(s => {
    const p = q.map(x => s * x);
    return delta1(sys, gen, p, q, t) - delta1(sys, gen, p, zero, t);
  }, 0, 1, 2);
  return inTime + inSpace;
}

export function quantities(sys, gen, q, v, t) {
  const { dim, mass, n } = sys;
  const p = v.map((x, i) => mass(i) * x);
  const sum = fn => { let s = 0; for (let i = 0; i < n; i += dim) s += fn(i); return s; };
  const px = sum(i => p[i]), py = sum(i => p[i + 1]), pz = dim === 3 ? sum(i => p[i + 2]) : 0;
  const Lz = sum(i => q[i] * p[i + 1] - q[i + 1] * p[i]);
  const hE = sys.T(v) + sys.V(q, t);
  const C = gen.X * hE - gen.psi(q, t).reduce((a, x, i) => a + x * p[i], 0);
  const along = sum(i => mass(i) * (q[i] * gen.n[0] + q[i + 1] * gen.n[1]));
  return { px, py, pz, Lz, screw: Lz + gen.pitch * pz, h: hE, boost: along - (px * gen.n[0] + py * gen.n[1]) * t, C };
}

// ---------------------------------------------------------------------------
// Widget
// ---------------------------------------------------------------------------
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, a = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...kids); return e; };
const SHOW = { figure: true, grid: true, axes: true, axisLabels: true, field: true, path: true, body: true, links: true, cm: false, ghost: true, ghostPath: true,
  arrows: true, replay: false, clock: true, play: true, pick: true, quantityPick: true, coordPick: true, presets: true, sliders: true, readouts: true, verdict: true,
  plotDL: true, plotQ: true, titles: true, ticks: true, marker: true, shift: true, shiftT: true, shiftQ: true, delta: true, interval: true, shiftLabels: true, legend: true };
const TEXL = {
  uniform: P => `L=\\tfrac12m(\\dot x^2+\\dot y^2)${P.g ? '-mgy' : ''}`,
  central: () => 'L=\\tfrac12m(\\dot x^2+\\dot y^2)+\\dfrac{\\kappa}{\\sqrt{r^2+a^2}}',
  aniso: () => 'L=\\tfrac12m(\\dot x^2+\\dot y^2)-\\tfrac12(k_x x^2+k_y y^2)',
  helix: () => 'L=\\tfrac12m(\\dot x^2+\\dot y^2+\\dot z^2)-\\tfrac12k\\,r^2+c\\,r\\cos(\\varphi-z/b)',
  two: P => `L=\\sum_\\alpha\\tfrac12m_\\alpha\\dot{\\mathbf r}_\\alpha^2-\\tfrac12k(|\\mathbf r_1-\\mathbf r_2|-l_0)^2${P.anchor ? '-\\tfrac12k_a r_1^2' : ''}${P.g ? '-g\\sum_\\alpha m_\\alpha y_\\alpha' : ''}`,
};
const TEXT = {
  translate: "$\\mathbf r'=\\mathbf r+\\epsilon\\,\\hat{\\mathbf n}$", rotate: "$\\mathbf r'=R(\\epsilon)\\,\\mathbf r$", screw: "$\\varphi'=\\varphi+\\epsilon,\\quad z'=z+\\beta\\epsilon$",
  time: "$t'=t+\\epsilon,\\quad \\mathbf r'(t')=\\mathbf r(t)$", boost: "$\\mathbf r'=\\mathbf r-\\epsilon\\,\\hat{\\mathbf n}\\,t$", none: '',
};
const QTEX = { px: 'p_x', py: 'p_y', pz: 'p_z', Lz: 'L_z', screw: 'L_z+\\beta p_z', h: 'h', boost: 'M\\,\\mathbf R\\cdot\\hat{\\mathbf n}-\\mathbf P\\cdot\\hat{\\mathbf n}\\,t', C: 'C', Cbar: 'C+G' };
const LABELS = {
  translate: 'Translate', rotate: 'Rotate', screw: 'Screw', time: 'Shift time', boost: 'Boost', none: 'Nothing',
  invariant: 'Invariant: $\\delta L=0$ for every state.', total: 'Invariant up to a total derivative: $\\delta L=\\epsilon\\,dG/dt$.',
  broken: 'Not a symmetry: $\\delta L$ depends on the state.', reveal: 'Reveal the test', play: 'Play', pause: 'Pause', time_: 'Time $t$ (s)',
  dir: 'Direction of $\\hat{\\mathbf n}$ (°)', pitch: 'Screw pitch $\\beta$', X: 'Time shift per $\\epsilon$', g: 'Gravity $g$', k: 'Spring $k$', kx: '$k_x$', ky: '$k_y$',
  kappa: 'Strength $\\kappa$', c: 'Helix strength $c$', b: 'Helix pitch $b$', m: 'Mass $m$', m1: '$m_1$', m2: '$m_2$', l0: 'Rest length $l_0$',
  anchor: 'Anchor spring $k_a$', drive: 'Potential modulation', Omega: 'Modulation $\\Omega$',
  eps_translate: 'Shift $\\epsilon$ (m)', eps_rotate: 'Angle $\\epsilon$ (°)', eps_screw: 'Angle $\\epsilon$ (°)', eps_time: 'Time shift $\\epsilon$ (s)', eps_boost: 'Speed $\\epsilon$ (m/s)', eps_none: '$\\epsilon$',
  dLnow: 'Now', noG: 'no $G$ exists here', panelDL: '$\\delta L=L(q\',\\dot q\',t\')-L(q,\\dot q,t)$ along the motion (J)', panelQ: 'Along the motion', panelPaths: 'Original and transformed path',
  solid: 'solid: original', dashed: 'dashed: transformed', dotted: 'dots: motion launched from the transformed start', figure: 'Trajectory and its transformed copy',
};
const EPS = { translate: [1, [-2, 2]], rotate: [40, [-180, 180]], screw: [60, [-180, 180]], time: [1, [-2, 2]], boost: [0.5, [-1, 1]], none: [0, [-1, 1]] };
const RANGES = { dir: [0, 180], pitch: [-1.5, 1.5], X: [-1, 1], g: [0, 4], k: [0, 6], kx: [0, 5], ky: [0, 5], kappa: [1, 10], c: [0, 3], b: [0.3, 1.5], m: [0.5, 3], m1: [0.5, 3], m2: [0.5, 3], l0: [0.5, 2.5], anchor: [0, 3], drive: [0, 0.8], Omega: [1, 6] };
const BODY = ['var(--vec)', 'var(--basis)'], GHOST = 'var(--covec)';
const num = x => (Math.abs(x) < 5e-4 ? '0' : String(+x.toFixed(3)));

export function symmetryLab(el, cfg) {
  const root = h('div');
  el.append(root);
  let raf = 0, playing = false;

  function build(c) {
    cancelAnimationFrame(raf); playing = false;
    const show = { ...SHOW, ...(c.show ?? {}) }, Lb = { ...LABELS, ...(c.labels ?? {}) };
    const views = c.views ?? ['plane'], plots = c.plots ?? ['dL', 'Q'], reads = c.readouts ?? ['verdict', 'dL', 'quantity'];
    const sliderKeys = c.sliders ?? ['eps'];
    const offered = c.transforms ?? [c.transform ?? 'translate'];
    const st = { type: c.transform ?? offered[0], eps: 0, quantity: c.quantity ?? 'auto', revealed: !c.guess, tau: 0, over: {},
      coord: null, dir: c.dir ?? 0, pitch: c.pitch ?? null, X: c.X ?? null };
    let sys, run, gen, kind, rows, range;
    const epsRange = () => (offered.length === 1 && c.epsRange) || EPS[st.type][1];
    const epsInit = () => (c.eps != null && st.type === (c.transform ?? offered[0]) ? c.eps : EPS[st.type][0]);
    const epsSI = () => (st.type === 'rotate' || st.type === 'screw' ? st.eps * RAD : st.eps);
    st.eps = epsInit();

    const coordNames = () => (sys.name === 'two' ? ['x1', 'y1', 'x2', 'y2'] : ['x', 'y', 'z'].slice(0, sys.dim));
    const coordList = () => (c.coords ?? coordNames().slice(0, 2)).filter(n => coordNames().includes(n));

    function physics() {
      sys = buildSystem({ ...c, ...st.over });
      run = simulate(sys);
      st.tau = Math.min(c.time ?? sys.duration * 0.35, sys.duration);
      if (!coordList().includes(st.coord)) st.coord = c.coord ?? coordList()[0];
      let r = 1;
      run.qs.forEach(q => q.forEach((x, i) => { if (i % sys.dim < 2) r = Math.max(r, Math.abs(x)); }));
      range = c.range ?? Math.min(12, Math.max(2.5, r * 1.3 + 0.3));
    }
    // recompute what depends on the transformation
    function transform() {
      gen = generator(sys, { type: st.type, dir: st.dir, pitch: st.pitch ?? undefined, X: st.X ?? (st.type === 'time' ? 1 : 0) });
      kind = classify(sys, gen);
      const N = 160;
      rows = Array.from({ length: N + 1 }, (_, i) => {
        const t = sys.duration * i / N, { q, v } = run.at(t), Q = quantities(sys, gen, q, v, t);
        const G = kind === 'broken' ? NaN : kind === 'invariant' ? 0 : gauge(sys, gen, q, t);
        return { t, q, v, ...Q, G, Cbar: Q.C + G };
      });
    }
    const qKey = () => {
      if (st.quantity !== 'auto') return st.quantity;
      if (st.type === 'translate') return Math.abs(st.dir % 180) < 1e-9 ? 'px' : Math.abs(st.dir % 180 - 90) < 1e-9 ? 'py' : 'Cbar';
      return { rotate: 'Lz', screw: 'screw', time: 'h', boost: 'boost', none: 'h' }[st.type];
    };
    const now = () => {
      const { q, v } = run.at(st.tau), Q = quantities(sys, gen, q, v, st.tau);
      const G = kind === 'broken' ? NaN : kind === 'invariant' ? 0 : gauge(sys, gen, q, st.tau);
      return { q, v, ...Q, G, Cbar: Q.C + G };
    };
    const dLat = (t, q, v) => deltaL(sys, gen, q, v, t, epsSI());
    // transformed copy at time t: q'(t) = map of the original at t - eps X
    const ghostAt = t => {
      const t0 = t - epsSI() * gen.X, { q, v } = run.state(t0);
      return gen.map(q, v, t0, epsSI()).q;
    };

    // ---- plane view ----
    const W = 360, pad = 8, H = 340;
    // oblique view for the 3D system: z up, y receding to the upper right
    const project = (q, i) => {
      const x = q[i], y = q[i + 1];
      return sys.dim === 3 ? [x + 0.55 * y, 0.45 * y + q[i + 2]] : [x, y];
    };
    let scale = 1, cx = 0, cy = 0;
    const PX = ([x, y]) => [W / 2 + (x - cx) * scale, H / 2 - (y - cy) * scale];
    const fit = () => {
      scale = (Math.min(W, H) - 2 * pad) / (2 * range); cx = 0; cy = 0;
      if (sys.dim === 3) {
        const ys = run.qs.map(q => project(q, 0)[1]);
        cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        scale = Math.min(scale, (H - 60) / Math.max(1, Math.max(...ys) - Math.min(...ys)));
      }
    };
    const planeSvgEl = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': Lb.figure });
    const text = (x, y, str, a = {}) => s('text', { x, y, 'font-size': 11, fill: 'var(--muted)', ...a }, str);
    const pathOf = (pts, stroke, width = 2, extra = {}) => {
      let d = '', pen = false;
      for (const p of pts) {
        if (!p || !Number.isFinite(p[0] + p[1])) { pen = false; continue; }
        d += `${pen ? 'L' : 'M'}${Math.max(-900, Math.min(1300, p[0])).toFixed(1)} ${Math.max(-900, Math.min(1300, p[1])).toFixed(1)}`; pen = true;
      }
      return s('path', { d, fill: 'none', stroke, 'stroke-width': width, ...extra });
    };
    const arrowPx = (a, b, stroke, width = 1.6) => {
      const g = s('g'), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < 3) return g;
      const ux = dx / len, uy = dy / len, hl = Math.min(8, len * 0.5), base = [b[0] - ux * hl, b[1] - uy * hl];
      g.append(s('line', { x1: a[0], y1: a[1], x2: base[0], y2: base[1], stroke, 'stroke-width': width }),
        s('polygon', { points: `${b[0]},${b[1]} ${base[0] - uy * hl * 0.5},${base[1] + ux * hl * 0.5} ${base[0] + uy * hl * 0.5},${base[1] - ux * hl * 0.5}`, fill: stroke }));
      return g;
    };
    function fieldMarks() {
      const g = [], line = (a, b, extra) => { const u = PX(a), w = PX(b); return s('line', { x1: u[0], y1: u[1], x2: w[0], y2: w[1], stroke: 'var(--muted)', 'stroke-width': 1, opacity: 0.45, ...extra }); };
      const xm = W / 2 / scale, ym = H / 2 / scale;
      if (sys.name === 'uniform' && sys.P.g) for (let y = -Math.floor(ym); y <= ym; y++) g.push(line([-xm, y], [xm, y], { 'stroke-dasharray': '2 4' }));
      if (sys.name === 'central') for (const r of [0.5, 1, 1.5, 2, 3, 4]) { const [u, w] = PX([0, 0]); g.push(s('circle', { cx: u, cy: w, r: r * scale, fill: 'none', stroke: 'var(--muted)', opacity: 0.4, 'stroke-dasharray': '2 4' })); }
      if (sys.name === 'aniso' && sys.P.kx + sys.P.ky > 0) for (const E of [0.5, 2, 4.5, 8]) {
        g.push(pathOf(Array.from({ length: 73 }, (_, i) => { const a = i * Math.PI / 36; return PX([Math.sqrt(2 * E / Math.max(sys.P.kx, 0.05)) * Math.cos(a), Math.sqrt(2 * E / Math.max(sys.P.ky, 0.05)) * Math.sin(a)]); }), 'var(--muted)', 1, { opacity: 0.4, 'stroke-dasharray': '2 4' }));
      }
      // the helical valley: the potential is lowest along r = c/k, phi = z/b
      if (sys.name === 'helix' && sys.P.k > 0) {
        const r = sys.P.c / sys.P.k, zs = run.qs.map(q => q[2]), lo = Math.min(...zs) - 1, hi = Math.max(...zs) + 1, N = 240;
        g.push(pathOf(Array.from({ length: N + 1 }, (_, i) => { const z = lo + (hi - lo) * i / N; return PX(project([r * Math.cos(z / sys.P.b), r * Math.sin(z / sys.P.b), z], 0)); }), 'var(--gold)', 2.5, { opacity: 0.5 }));
      }
      return g;
    }
    function paintPlane() {
      const g = [], unit = 1;
      const xm = W / 2 / scale, ym = H / 2 / scale;
      if (sys.dim === 2) {
        if (show.grid) {
          for (let k = -Math.floor(xm); k <= xm; k += unit) { const [u] = PX([k, 0]); g.push(s('line', { x1: u, x2: u, y1: 0, y2: H, class: 'w-grid' })); }
          for (let k = -Math.floor(ym); k <= ym; k += unit) { const [, w] = PX([0, k]); g.push(s('line', { x1: 0, x2: W, y1: w, y2: w, class: 'w-grid' })); }
        }
        const [u0, w0] = PX([0, 0]);
        if (show.axes) g.push(s('line', { x1: 0, x2: W, y1: w0, y2: w0, stroke: 'var(--muted)', 'stroke-width': 1 }), s('line', { x1: u0, x2: u0, y1: 0, y2: H, stroke: 'var(--muted)', 'stroke-width': 1 }));
        if (show.axisLabels) g.push(text(W - 6, w0 - 5, 'x', { 'text-anchor': 'end' }), text(u0 + 6, 12, 'y'));
      } else {
        const o = [0, 0, 0], ax = [['x', [1.8, 0, 0]], ['y', [0, 1.8, 0]], ['z', [0, 0, 2.5]]];
        for (const [name, e] of ax) {
          const a = PX(project(o, 0)), b = PX(project(e, 0));
          if (show.axes) g.push(arrowPx(a, b, 'var(--muted)', 1));
          if (show.axisLabels) g.push(text(b[0] + 4, b[1] - 3, name));
        }
      }
      if (show.field) g.push(...fieldMarks());
      const bodies = sys.masses.map((_, k) => k * sys.dim);
      const gq = st.type === 'none' || !(show.ghost || show.ghostPath) ? null : ghostAt(st.tau);
      if (show.ghostPath && st.type !== 'none') {
        const pts = Array.from({ length: 321 }, (_, i) => ghostAt(sys.duration * i / 320));
        bodies.forEach(i => g.push(pathOf(pts.map(q => PX(project(q, i))), GHOST, 1.8, { 'stroke-dasharray': '6 4', opacity: 0.9 })));
      }
      if (show.path) bodies.forEach((i, k) => g.push(pathOf(run.qs.filter((_, j) => j % 4 === 0).map(q => PX(project(q, i))), BODY[k], 2.2)));
      if (show.replay && st.type !== 'none' && st.revealed) {
        // the true motion started where the transformed copy starts
        const t0 = -epsSI() * gen.X, a = run.state(t0), u = gen.map(a.q, a.v, t0, epsSI());
        const rr = simulate(sys, u.q, u.v, 0, sys.duration, 0.01);
        bodies.forEach(i => g.push(pathOf(rr.qs.filter((_, j) => j % 2 === 0).map(q => PX(project(q, i))), 'var(--good)', 3.2, { 'stroke-dasharray': '0.1 7', 'stroke-linecap': 'round' })));
      }
      const cur = run.at(st.tau).q;
      if (show.links && sys.name === 'two') {
        const link = (q, stroke, extra = {}) => { const a = PX(project(q, 0)), b = PX(project(q, 2)); g.push(s('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke, 'stroke-width': 1.5, ...extra })); };
        link(cur, 'var(--ink)');
        if (show.ghost && gq) link(gq, GHOST, { 'stroke-dasharray': '3 3' });
        if (sys.P.anchor) { const a = PX([0, 0]), b = PX(project(cur, 0)); g.push(s('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: 'var(--muted)', 'stroke-width': 1.5, 'stroke-dasharray': '2 3' }), s('rect', { x: a[0] - 4, y: a[1] - 4, width: 8, height: 8, fill: 'var(--muted)' })); }
      }
      bodies.forEach((i, k) => {
        const a = PX(project(cur, i)), r = 5 + 2 * Math.sqrt(sys.masses[k]);
        if (gq && show.ghost) {
          const b = PX(project(gq, i));
          if (show.arrows) g.push(arrowPx(a, b, 'var(--ink)'));
          g.push(s('circle', { cx: b[0], cy: b[1], r, fill: 'none', stroke: GHOST, 'stroke-width': 2.2, 'stroke-dasharray': '4 2' }));
        }
        if (show.body) g.push(s('circle', { cx: a[0], cy: a[1], r, fill: BODY[k] }));
      });
      if (show.cm && sys.name === 'two') {
        const X = (sys.P.m1 * cur[0] + sys.P.m2 * cur[2]) / sys.M, Y = (sys.P.m1 * cur[1] + sys.P.m2 * cur[3]) / sys.M, a = PX([X, Y]);
        g.push(s('path', { d: `M${a[0] - 6} ${a[1]}H${a[0] + 6}M${a[0]} ${a[1] - 6}V${a[1] + 6}`, stroke: 'var(--gold)', 'stroke-width': 2.5 }));
      }
      if (show.clock) g.push(text(6, H - 6, `t = ${st.tau.toFixed(2)} s`, { 'font-size': 11.5 }));
      planeSvgEl.replaceChildren(...g);
    }

    // ---- panels: paths q(t), dL(t), Q(t) ----
    const PL = 42, PR = 350, PT = 8;
    const frame = (PH, lo, hi, ta, tb, ylab) => {
      const PB = PH - 18;
      const py = v => PB - (v - lo) / (hi - lo) * (PB - PT), px = t => PL + (t - ta) / (tb - ta) * (PR - PL);
      const g = [s('line', { x1: PL, x2: PL, y1: PT, y2: PB, stroke: 'var(--muted)', 'stroke-width': 1 }), s('line', { x1: PL, x2: PR, y1: PB, y2: PB, stroke: 'var(--line)', 'stroke-width': 1 })];
      if (lo < 0 && hi > 0) g.push(s('line', { x1: PL, x2: PR, y1: py(0), y2: py(0), stroke: 'var(--muted)', 'stroke-width': 0.8, 'stroke-dasharray': '3 3' }));
      if (show.ticks) g.push(text(PL - 4, PT + 8, num(+hi.toPrecision(2)), { 'text-anchor': 'end', 'font-size': 10 }), text(PL - 4, PB, num(+lo.toPrecision(2)), { 'text-anchor': 'end', 'font-size': 10 }),
        text(PL, PB + 13, num(ta), { 'font-size': 10 }), text(PR, PB + 13, `${num(+tb.toFixed(1))} s`, { 'text-anchor': 'end', 'font-size': 10 }), text((PL + PR) / 2, PB + 13, ylab, { 'text-anchor': 'middle', 'font-size': 10 }));
      return { g, px, py, PB };
    };
    const panel = (title, PH) => {
      const svg = s('svg', { viewBox: `0 0 ${W} ${PH}`, role: 'img', 'aria-label': title.replace(/[$\\]/g, ''), style: 'touch-action:pan-y' });
      const head = h('div', { style: 'padding:8px 6px 2px;font-size:15px' });
      const setTitle = str => { head.replaceChildren(); if (str) head.insertAdjacentHTML('beforeend', String(mdInline(str))); };
      setTitle(title);
      return { svg, setTitle, el: h('div', {}, show.titles ? head : '', svg), PH };
    };
    const pathsP = views.includes('paths') ? panel(Lb.panelPaths, 260) : null;
    const dlP = plots.includes('dL') && show.plotDL ? panel(Lb.panelDL, 110) : null;
    const qP = plots.includes('Q') && show.plotQ ? panel(Lb.panelQ, 120) : null;

    function paintPaths() {
      const { svg, PH } = pathsP, idx = coordNames().indexOf(st.coord), e = epsSI(), dt = e * gen.X, T = sys.duration;
      const orig = Array.from({ length: 241 }, (_, i) => { const t = T * i / 240; return [t, run.at(t).q[idx]]; });
      const moved = orig.map(([t]) => { const a = run.at(t); return [t + dt, gen.map(a.q, a.v, t, e).q[idx]]; });
      const all = [...orig, ...moved].map(p => p[1]);
      let lo = Math.min(...all), hi = Math.max(...all);
      const m = Math.max(0.15 * (hi - lo), 0.4); lo -= m; hi += m;
      const ta = Math.min(0, dt), tb = T + Math.max(0, dt);
      const F = frame(PH, lo, hi, ta, tb, 't');
      const pts = a => a.map(([t, v]) => [F.px(t), F.py(v)]);
      const g = F.g;
      if (show.axisLabels) g.push(text(PL + 5, PT + 8, st.coord.replace('1', '₁').replace('2', '₂'), { fill: 'var(--ink)' }));
      if (show.interval) {
        const [t1, t2] = c.interval ?? [0.15 * T, 0.8 * T];
        for (const [t, name, col] of [[t1, 't₁', 'var(--vec)'], [t2, 't₂', 'var(--vec)'], ...(Math.abs(dt) > 1e-9 ? [[t1 + dt, 't₁′', GHOST], [t2 + dt, 't₂′', GHOST]] : [])]) {
          g.push(s('line', { x1: F.px(t), x2: F.px(t), y1: PT, y2: F.PB, stroke: col, 'stroke-width': 1, 'stroke-dasharray': '2 4' }),
            text(F.px(t) + 2, col === GHOST ? PT + 20 : F.PB - 4, name, { fill: col }));
        }
      }
      g.push(pathOf(pts(orig), BODY[0], 2.6));
      if (st.type !== 'none' && show.ghostPath) g.push(pathOf(pts(moved), GHOST, 2.2, { 'stroke-dasharray': '6 4' }));
      if (show.marker && st.type !== 'none') {
        const t = st.tau, a = run.at(t), q = a.q[idx], q2 = gen.map(a.q, a.v, t, e).q[idx];
        const A = [F.px(t), F.py(q)], B = [F.px(t + dt), F.py(q2)], corner = [B[0], A[1]];
        if (show.shift) {
          if (show.shiftT && Math.abs(dt) > 1e-9) { g.push(arrowPx(A, corner, 'var(--gold)', 2.4)); if (show.shiftLabels) g.push(text((A[0] + corner[0]) / 2, A[1] + 13, 'εX', { 'text-anchor': 'middle', fill: 'var(--ink)' })); }
          if (show.shiftQ && Math.abs(q2 - q) > 1e-9) { g.push(arrowPx(corner, B, 'var(--basis)', 2.4)); if (show.shiftLabels) g.push(text(corner[0] + 5, (corner[1] + B[1]) / 2 + 4, 'εΨ', { fill: 'var(--ink)' })); }
        }
        if (show.delta && Math.abs(dt) > 1e-9) {
          const same = ghostAt(t)[idx], C2 = [A[0], F.py(same)];
          g.push(arrowPx(A, C2, 'var(--good)', 2.4));
          if (show.shiftLabels) g.push(text(A[0] - 5, (A[1] + C2[1]) / 2 + 4, 'δq', { 'text-anchor': 'end', fill: 'var(--ink)' }));
        }
        g.push(s('circle', { cx: A[0], cy: A[1], r: 4.5, fill: BODY[0] }), s('circle', { cx: B[0], cy: B[1], r: 4.5, fill: GHOST }));
      }
      svg.replaceChildren(...g);
    }
    function paintSeries(p, fn, minSpan, symmetric) {
      const vals = rows.map(r => fn(r)), good = vals.filter(Number.isFinite);
      let lo = good.length ? Math.min(...good) : 0, hi = good.length ? Math.max(...good) : 0;
      if (symmetric) { const a = Math.max(Math.abs(lo), Math.abs(hi), minSpan / 2) * 1.15; lo = -a; hi = a; }
      else {
        const mid = (lo + hi) / 2, half = Math.max((hi - lo) * 0.6, minSpan / 2, 0.15 * Math.abs(mid));
        lo = mid - half; hi = mid + half;
      }
      const F = frame(p.PH, lo, hi, 0, sys.duration, 't');
      F.g.push(pathOf(rows.map((r, i) => [F.px(r.t), F.py(vals[i])]), 'var(--vec)', 2.6));
      if (show.marker) {
        F.g.push(s('line', { x1: F.px(st.tau), x2: F.px(st.tau), y1: PT, y2: F.PB, stroke: 'var(--muted)', 'stroke-width': 1 }));
        const n = now(), v = fn({ t: st.tau, ...n });
        if (Number.isFinite(v)) F.g.push(s('circle', { cx: F.px(st.tau), cy: F.py(v), r: 4, fill: 'var(--vec)' }));
      }
      p.svg.replaceChildren(...F.g);
    }

    // ---- readouts ----
    const readEl = show.readouts ? h('div', { class: 'readout' }) : null;
    function paintReadouts() {
      if (!readEl) return;
      const out = [], row = (html, cls = '') => { const d = h('div', cls ? { class: cls } : {}); d.insertAdjacentHTML('beforeend', String(mdInline(html))); out.push(d); };
      const n = now();
      if (reads.includes('lagrangian')) row(`$${TEXL[sys.name](sys.P)}$${sys.P.drive ? ' (potential terms times $1+d\\sin\\Omega t$)' : ''}`, 'wide');
      if (reads.includes('transform') && st.type !== 'none') row(TEXT[st.type] + (gen.X && st.type !== 'time' ? `, $\\;t'=t+${num(gen.X)}\\,\\epsilon$` : ''), 'wide');
      if (st.revealed) {
        if (reads.includes('verdict') && show.verdict) {
          const d = h('div', { class: 'wide' });
          d.append(h('span', { class: kind === 'broken' ? 'warn' : 'ok' }, mdInline(Lb[kind])));
          out.push(d);
        }
        if (reads.includes('dL')) row(`$\\delta L$ ${Lb.dLnow.toLowerCase()}: ${num(dLat(st.tau, n.q, n.v))} J`);
        const key = qKey();
        if (reads.includes('quantity')) row(Number.isFinite(n[key]) ? `$${QTEX[key]}$ = ${num(n[key])}` : `$${QTEX[key]}$: ${Lb.noG}`);
        if (reads.includes('noether')) row(kind === 'broken' ? `$C$ = ${num(n.C)}` : kind === 'total' ? `$C+G$ = ${num(n.Cbar)}` : `$C$ = ${num(n.C)}`);
        if (reads.includes('gauge') && kind !== 'broken') row(`$G$ = ${num(n.G)}`);
        if (reads.includes('momenta')) row([`$p_x$ = ${num(n.px)}`, `$p_y$ = ${num(n.py)}`, sys.dim === 3 ? `$p_z$ = ${num(n.pz)}` : null, `$L_z$ = ${num(n.Lz)}`, `$h$ = ${num(n.h)}`].filter(Boolean).join(', &ensp;'), 'wide');
      }
      if (show.legend && (views.includes('plane') || views.includes('paths')) && st.type !== 'none')
        row(`<span style="color:var(--muted);font-size:14px">${[Lb.solid, Lb.dashed, show.replay && st.revealed ? Lb.dotted : null].filter(Boolean).join('; ')}</span>`, 'wide');
      readEl.replaceChildren(...out);
    }

    function paint() {
      if (views.includes('plane') && show.figure) paintPlane();
      if (pathsP && show.figure) paintPaths();
      const hidden = st.revealed ? '' : 'none';
      if (dlP) { dlP.el.style.display = hidden; if (st.revealed) paintSeries(dlP, r => dLat(r.t, r.q, r.v), 1, true); }
      if (qP) {
        qP.el.style.display = hidden;
        const key = qKey();
        qP.setTitle(`$${QTEX[key]}$ ${Lb.panelQ.toLowerCase()}`);
        if (st.revealed) paintSeries(qP, r => r[key], 1, false);
      }
      paintReadouts();
    }

    // ---- controls ----
    const btn = (label, fn) => h('button', { class: 'btn ghost', type: 'button', onclick: fn }, mdInline(label));
    const pressed = (b, on) => { b.setAttribute('aria-pressed', on); b.style.borderColor = on ? 'var(--accent)' : ''; b.style.background = on ? 'var(--accent-soft)' : ''; };
    const group = (keys, label, get, set) => {
      const bs = keys.map(k => btn(label(k), () => { set(k); bs.forEach((b, i) => pressed(b, keys[i] === get())); }));
      bs.forEach((b, i) => pressed(b, keys[i] === get()));
      return h('div', { class: 'wbtns' }, bs);
    };
    const sliderBox = h('div');
    let timeInput = null, timeOut = null;
    function slider(name, lo, hi, step, get, set) {
      const out = h('span', { style: 'min-width:3.6em;text-align:right;font-variant-numeric:tabular-nums' });
      const inp = h('input', { type: 'range', min: lo, max: hi, step });
      inp.value = get(); out.textContent = num(get());
      inp.addEventListener('input', () => { pause(); set(Number(inp.value)); out.textContent = num(Number(inp.value)); });
      return { el: h('label', { class: 'wslider' }, h('span', {}, mdInline(name)), inp, out), inp, out };
    }
    function buildSliders() {
      const list = [];
      timeInput = null;
      for (const key of show.sliders ? sliderKeys : []) {
        if (key === 'eps') {
          if (st.type === 'none') continue;
          const [lo, hi] = epsRange(), deg = st.type === 'rotate' || st.type === 'screw';
          list.push(slider(Lb[`eps_${st.type}`], lo, hi, deg ? 5 : 0.05, () => st.eps, v => { st.eps = v; paint(); }).el);
        } else if (key === 'time') {
          const x = slider(Lb.time_, 0, sys.duration, 0.02, () => +st.tau.toFixed(2), v => { st.tau = v; paint(); });
          timeInput = x.inp; timeOut = x.out; list.push(x.el);
        } else if (key === 'dir' || key === 'pitch' || key === 'X') {
          if (key === 'dir' && st.type !== 'translate' && st.type !== 'boost') continue;
          if (key === 'pitch' && st.type !== 'screw') continue;
          const [lo, hi] = c.ranges?.[key] ?? RANGES[key];
          list.push(slider(Lb[key], lo, hi, key === 'dir' ? 15 : 0.05, () => st[key] ?? (key === 'pitch' ? sys.P.b : st.type === 'time' ? 1 : 0),
            v => { st[key] = v; transform(); paint(); }).el);
        } else if (key in PARAMS) {
          const [lo, hi] = c.ranges?.[key] ?? RANGES[key] ?? [0, 2];
          list.push(slider(Lb[key], lo, hi, (hi - lo) / 100, () => sys.P[key], v => {
            const tau = st.tau;
            st.over[key] = v; physics(); st.tau = tau; transform(); paint();
          }).el);
        }
      }
      sliderBox.replaceChildren(...list);
    }
    const pause = () => { playing = false; cancelAnimationFrame(raf); if (playBtn) playBtn.textContent = Lb.play; };
    let last = 0;
    const step = t => {
      if (!root.isConnected) return pause();
      st.tau += Math.min(0.05, (t - last) / 1000); last = t;
      if (st.tau >= sys.duration) { st.tau = sys.duration; paint(); return pause(); }
      if (timeInput) { timeInput.value = st.tau; timeOut.textContent = num(+st.tau.toFixed(2)); }
      paint();
      raf = requestAnimationFrame(step);
    };
    const playBtn = show.play ? btn(Lb.play, () => {
      if (playing) return pause();
      playing = true; playBtn.textContent = Lb.pause; last = performance.now();
      if (st.tau >= sys.duration - 1e-6) st.tau = 0;
      raf = requestAnimationFrame(step);
    }) : null;
    if (playBtn) playBtn.style.minWidth = '6em';

    physics(); transform(); fit();
    const picks = [];
    if (show.pick && offered.length > 1) picks.push(group(offered, k => Lb[k], () => st.type, k => {
      st.type = k; st.eps = epsInit(); st.X = c.X ?? null; transform(); buildSliders(); paint();
    }));
    const qPick = show.quantityPick && (c.quantities ?? []).length > 1 ? group(c.quantities, k => `$${QTEX[k]}$`, () => qKey(), k => { st.quantity = k; paint(); }) : null;
    const coordPick = pathsP && show.coordPick && coordList().length > 1
      ? group(coordList(), k => `$${k[0]}${k[1] ? `_${k[1]}` : ''}$`, () => st.coord, k => { st.coord = k; paint(); }) : null;
    const buttons = [];
    if (playBtn) buttons.push(playBtn);
    let revealBtn = null;
    if (c.guess) { revealBtn = btn(Lb.reveal, () => { st.revealed = true; revealBtn.disabled = true; paint(); }); buttons.push(revealBtn); }
    const presets = show.presets ? (cfg.presets ?? []).map(({ label, ...over }) => {
      const b = btn(label, () => build({ ...cfg, ...over, show: { ...cfg.show, ...over.show }, current: label }));
      pressed(b, c.current === label);
      return b;
    }) : [];
    buildSliders();
    root.replaceChildren(...[
      presets.length ? h('div', { class: 'wbtns' }, presets) : null,
      picks[0] ?? null, coordPick,
      views.includes('plane') && show.figure ? planeSvgEl : null,
      pathsP && show.figure ? pathsP.el : null,
      buttons.length ? h('div', { class: 'wbtns' }, buttons) : null,
      sliderBox, readEl, qPick, dlP?.el ?? null, qP?.el ?? null,
    ].filter(Boolean));
    paint();
  }
  build(cfg);
}
