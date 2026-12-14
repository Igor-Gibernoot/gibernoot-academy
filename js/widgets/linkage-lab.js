// linkage-lab
//
// Side view of a constrained mechanical system. The generalized coordinates q (and the time, when a support moves) fix
// every Cartesian position r(q, t). The widget draws the system, the applied and constraint forces, a virtual
// displacement (time frozen) next to the real one (time runs), and their works. Kinematics and virtual work only:
// nothing is integrated in time (play sweeps q or moves the prescribed support / spinning hoop).
//
//   system: 'pendulum' (q = phi) | 'double' (phi1, phi2) | 'bead' (x) | 'atwood' (x = depth of m1 below the pulley)
//           | 'wedge' (s = distance slid down the incline) | 'hoop' (theta from the bottom, spin omega)
//   support: 'fixed' | 'accelerating' | 'oscillating' | 'cart' (free support: adds the coordinate X; wedge: the wedge
//            itself is free; atwood and hoop have no cart and stay fixed)
//   axis: 'x' | 'y'  direction of a moving support (default x; y for atwood and hoop)
//   a, v0: accelerating support S = v0 t + a t^2/2;  A, Omega: oscillating S = A sin(Omega t)
//   q, qdot, dq: {name: value} or [values]; angles in degrees for q and dq, rad/s for qdot; lengths in m
//   dt: the time step of the real displacement (s);  t: starting time (s);  tMax: the clock restarts here
//   m, m1, m2, M, l, l1, l2, R, H, alpha (wedge angle, deg), rope, g, omega, psi0 (hoop azimuth at t = 0, deg)
//   wire: 'parabola' | 'line' | 'wave';  c: its shape constant
//   space: 2 | 3  (3 counts planar systems in space, with z = 0 constraints)
//   sweep: false | {name: {amp, freq}}  motion of q while playing (default: only when nothing else depends on t)
//   qsliders, dqsliders: coordinate names (default all);  qdsliders: names (default none)
//   sliders: parameter keys (omega, m, m1, m2, M, l, a, A, Omega, alpha, g, c, dt);  ranges: {key: [lo, hi]}
//   toggles: reader switches among cartesian, transform, equations, dof, applied, constraint, virtual, real, work, dalembert
//   presets: [{label, ...config overrides}];  labels: {...};  view: {x, y, w, h}
//   show: see SHOW below (every drawn element)
import { h } from '../dom.js';
import { mdInline } from '../render.js';
import { s, planeSvg, line, arrow, label, P, fmt } from './plane.js';

// ---------------------------------------------------------------------------
// Pure model (exported for script checks). Bodies have masses; positions are
// a flat list per body in the system's own space; constraints are f(r, t) = 0.
// ---------------------------------------------------------------------------
const RAD = Math.PI / 180;
const PARAMS = { m: 1, m1: 1.5, m2: 1, M: 2, l: 1.5, l1: 1.1, l2: 0.9, R: 1.2, H: 1.4, alpha: 30, rope: 3, g: 9.8, omega: 3.5,
  psi0: 35, wire: 'parabola', c: 0.5, a: 2, v0: 0.6, A: 0.3, Omega: 4, dt: 0.12 };

export const wireShape = p => (p.wire === 'line' ? x => p.c * x : p.wire === 'wave' ? x => p.c * Math.sin(2 * x) : x => p.c * x * x);

// Small dense solver (Gauss elimination with partial pivoting).
export function solveLinear(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let k = 0; k < n; k++) {
    let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
    [M[k], M[p]] = [M[p], M[k]];
    for (let i = k + 1; i < n; i++) { const f = M[i][k] / M[k][k]; for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let v = M[i][n]; for (let j = i + 1; j < n; j++) v -= M[i][j] * x[j]; x[i] = v / M[i][i]; }
  return x;
}

export function buildModel(cfg = {}) {
  const sys = cfg.system ?? 'pendulum';
  const p = { ...PARAMS, ...Object.fromEntries(Object.entries(cfg).filter(([k]) => k in PARAMS)) };
  let support = cfg.support ?? 'fixed';
  if (support === 'cart' && (sys === 'atwood' || sys === 'hoop')) support = 'fixed';
  const cart = support === 'cart', driven = support === 'accelerating' || support === 'oscillating';
  const axis = sys === 'atwood' ? 'y' : cfg.axis ?? (sys === 'hoop' ? 'y' : 'x');
  // position of a prescribed support at time t
  const S = t => {
    const d = support === 'accelerating' ? p.v0 * t + 0.5 * p.a * t * t : support === 'oscillating' ? p.A * Math.sin(p.Omega * t) : 0;
    return axis === 'y' ? [0, d] : [d, 0];
  };
  const al = p.alpha * RAD, f = wireShape(p);
  const psi = t => p.psi0 * RAD + p.omega * t;
  const m = { sys, p, support, axis, cart, driven, S, psi, dim: sys === 'atwood' ? 1 : sys === 'hoop' ? 3 : 2 };
  const floorY = sys === 'wedge' ? 'M' : null;
  // the free cart is a body of mass M on a horizontal rail
  const rail = { key: 'rail', name: 'floor', label: 'N_0', f: r => r[0][1], tex: 'Y = 0' };
  const O = (r, t) => (cart ? r[0] : S(t));
  const base = q => (cart ? [[q[0], 0]] : []);
  const k = cart ? 1 : 0;
  const rod = (i, anchor, len) => (r, t) => Math.hypot(r[i][0] - anchor(r, t)[0], r[i][1] - anchor(r, t)[1]) - len;

  if (sys === 'pendulum' || sys === 'double') {
    const two = sys === 'double', L1 = two ? p.l1 : p.l;
    m.coords = [...(cart ? ['X'] : []), ...(two ? ['phi1', 'phi2'] : ['phi'])];
    m.bodies = [...(cart ? [{ name: 'M', m: p.M, sym: ['X', 'Y'] }] : []),
      ...(two ? [{ name: 'm₁', m: p.m1, sym: ['x_1', 'y_1'] }, { name: 'm₂', m: p.m2, sym: ['x_2', 'y_2'] }] : [{ name: 'm', m: p.m, sym: ['x', 'y'] }])];
    m.r = (q, t) => {
      const o = cart ? [q[0], 0] : S(t);
      const a = [o[0] + L1 * Math.sin(q[k]), o[1] - L1 * Math.cos(q[k])];
      return [...base(q), a, ...(two ? [[a[0] + p.l2 * Math.sin(q[k + 1]), a[1] - p.l2 * Math.cos(q[k + 1])]] : [])];
    };
    const sx = cart ? '-X' : driven && axis === 'x' ? '-X(t)' : '', sy = driven && axis === 'y' ? '-Y(t)' : '';
    const sq = (v, d) => (d ? `(${v}${d})^2` : `${v}^2`);
    m.constraints = [...(cart ? [rail] : []),
      { key: 'rod1', name: 'rod', label: two ? 'T₁' : 'T', f: rod(k, O, L1), tex: `${sq(two ? 'x_1' : 'x', sx)}+${sq(two ? 'y_1' : 'y', sy)}=${two ? 'l_1' : 'l'}^2` },
      ...(two ? [{ key: 'rod2', name: 'rod', label: 'T₂', f: rod(k + 1, r => r[k], p.l2), tex: '(x_2-x_1)^2+(y_2-y_1)^2=l_2^2' }] : [])];
    const X = cart ? 'X+' : driven && axis === 'x' ? 'X(t)+' : '', Y = driven && axis === 'y' ? 'Y(t)' : '';
    m.transform = two
      ? [`x_1=${X}l_1\\sin\\varphi_1`, `y_1=${Y}-l_1\\cos\\varphi_1`, `x_2=x_1+l_2\\sin\\varphi_2`, `y_2=y_1-l_2\\cos\\varphi_2`]
      : [`x=${X}l\\sin\\varphi`, `y=${Y}-l\\cos\\varphi`];
  } else if (sys === 'bead') {
    m.coords = [...(cart ? ['X'] : []), 'x'];
    m.bodies = [...(cart ? [{ name: 'M', m: p.M, sym: ['X', 'Y'] }] : []), { name: 'm', m: p.m, sym: ['x', 'y'] }];
    m.r = (q, t) => { const o = cart ? [q[0], 0] : S(t); return [...base(q), [o[0] + q[k], o[1] + f(q[k])]]; };
    const dx = cart ? '(x-X)' : driven && axis === 'x' ? '(x-X(t))' : 'x', dy = driven && axis === 'y' ? 'y-Y(t)' : 'y';
    const shape = v => (p.wire === 'line' ? `c\\,${v}` : p.wire === 'wave' ? `c\\sin 2${v}` : `c\\,${v}^2`);
    m.constraints = [...(cart ? [rail] : []),
      { key: 'wire', name: 'wire', label: 'N', f: (r, t) => { const o = O(r, t); return r[k][1] - o[1] - f(r[k][0] - o[0]); }, tex: `${dy}=${shape(dx)}` }];
    const u = cart ? 'X+' : driven && axis === 'x' ? 'X(t)+' : '';
    m.transform = [`x_{\\rm bead}=${u}q`, `y_{\\rm bead}=${driven && axis === 'y' ? 'Y(t)+' : ''}${shape('q')}`];
    if (!u && !(driven && axis === 'y')) m.transform = ['x=q', `y=${shape('q')}`];
  } else if (sys === 'atwood') {
    m.coords = ['x'];
    m.bodies = [{ name: 'm₁', m: p.m1, sym: ['y_1'] }, { name: 'm₂', m: p.m2, sym: ['y_2'] }];
    m.r = (q, t) => { const y = S(t)[1]; return [[y - q[0]], [y - (p.rope - q[0])]]; };
    const Y = driven ? 'Y(t)' : '0';
    m.constraints = [{ key: 'string', name: 'string', label: 'T', f: (r, t) => 2 * S(t)[1] - r[0][0] - r[1][0] - p.rope,
      tex: driven ? '(Y(t)-y_1)+(Y(t)-y_2)=\\ell' : 'y_1+y_2=-\\ell' }];
    m.transform = [`y_1=${Y === '0' ? '' : Y}-x`, `y_2=${Y === '0' ? '' : `${Y}`}-(\\ell-x)`];
  } else if (sys === 'wedge') {
    m.coords = [...(cart ? ['X'] : []), 's'];
    m.bodies = [...(cart ? [{ name: floorY, m: p.M, sym: ['X', 'Y'] }] : []), { name: 'm', m: p.m, sym: ['x', 'y'] }];
    m.r = (q, t) => { const o = cart ? [q[0], 0] : S(t); return [...base(q), [o[0] + q[k] * Math.cos(al), o[1] + p.H - q[k] * Math.sin(al)]]; };
    const u = cart ? 'X' : driven && axis === 'x' ? 'X(t)' : '', v = driven && axis === 'y' ? '-Y(t)' : '';
    m.constraints = [...(cart ? [rail] : []),
      { key: 'incline', name: 'incline', label: 'N', f: (r, t) => { const o = O(r, t); return (r[k][0] - o[0]) * Math.sin(al) + (r[k][1] - o[1] - p.H) * Math.cos(al); },
        tex: `${u ? `(x-${u})` : 'x'}\\sin\\alpha+(y${v}-H)\\cos\\alpha=0` }];
    m.transform = [`x=${u ? `${u}+` : ''}s\\cos\\alpha`, `y=${v ? 'Y(t)+' : ''}H-s\\sin\\alpha`];
  } else {
    m.coords = ['theta'];
    m.bodies = [{ name: 'm', m: p.m, sym: ['x', 'y', 'z'] }];
    m.r = (q, t) => { const o = S(t), a = psi(t), rho = p.R * Math.sin(q[0]); return [[o[0] + rho * Math.cos(a), o[1] - p.R * Math.cos(q[0]), rho * Math.sin(a)]]; };
    const xs = driven && axis === 'x' ? '(x-X(t))' : 'x', ys = driven && axis === 'y' ? '(y-Y(t))' : 'y';
    m.constraints = [
      { key: 'hoop', name: 'hoop', label: 'N_r', f: (r, t) => { const o = S(t); return Math.hypot(r[0][0] - o[0], r[0][1] - o[1], r[0][2]) - p.R; }, tex: `${xs}^2+${ys}^2+z^2=R^2` },
      { key: 'plane', name: 'spinning plane', label: 'N_s', f: (r, t) => r[0][2] * Math.cos(psi(t)) - (r[0][0] - S(t)[0]) * Math.sin(psi(t)), tex: `z\\cos\\omega t'-${xs}\\sin\\omega t'=0` }];
    m.transform = [`x=${driven && axis === 'x' ? 'X(t)+' : ''}R\\sin\\theta\\cos\\omega t'`, `y=${driven && axis === 'y' ? 'Y(t)' : ''}-R\\cos\\theta`, `z=R\\sin\\theta\\sin\\omega t'`];
  }
  m.angle = m.coords.map(c => /phi|theta/.test(c));
  // gravity on each body
  m.weight = m.bodies.map(b => (m.dim === 1 ? [-b.m * p.g] : m.dim === 2 ? [0, -b.m * p.g] : [0, -b.m * p.g, 0]));
  m.timeDependent = driven || sys === 'hoop';
  return m;
}

// ---- derivatives of r(q, t) by central differences ----
const axpy = (a, b, k) => a.map((v, i) => v.map((x, j) => x + k * b[i][j]));
const diff = (a, b, k) => a.map((v, i) => v.map((x, j) => (x - b[i][j]) * k));
export const dot = (a, b) => a.reduce((z, v, i) => z + v.reduce((w, x, j) => w + x * b[i][j], 0), 0);
const E = 1e-6;
export const dRdq = (m, q, t) => q.map((_, j) => diff(m.r(q.map((x, i) => x + (i === j ? E : 0)), t), m.r(q.map((x, i) => x - (i === j ? E : 0)), t), 0.5 / E));
export const dRdt = (m, q, t) => diff(m.r(q, t + E), m.r(q, t - E), 0.5 / E);
const combine = (m, list, c) => m.r(list.q, list.t).map((v, i) => v.map((_, j) => c.reduce((z, x, n) => z + x * list.J[n][i][j], 0)));

// The state (q, qdot, t): positions, velocities, the accelerations of Newton's laws with the constraints
// (M a = F + sum lambda grad f, with d^2 f/dt^2 = 0), the force of each constraint on each body, and qddot.
export function solveState(m, q, qd, t) {
  const r = m.r(q, t), J = dRdq(m, q, t), rt = dRdt(m, q, t);
  const v = qd.length ? axpy(combine(m, { q, t, J }, qd), rt, 1) : rt;
  const grad = m.constraints.map(c => r.map((b, i) => b.map((_, j) => {
    const up = r.map(x => [...x]), dn = r.map(x => [...x]); up[i][j] += E; dn[i][j] -= E;
    return (c.f(up, t) - c.f(dn, t)) / (2 * E);
  })));
  const H = 1e-4;
  const gamma = m.constraints.map(c => (c.f(axpy(r, v, H), t + H) - 2 * c.f(r, t) + c.f(axpy(r, v, -H), t - H)) / (H * H));
  const Minv = x => x.map((b, i) => b.map(z => z / m.bodies[i].m));
  const A = grad.map(gk => grad.map(gl => dot(gk, Minv(gl))));
  const lambda = solveLinear(A, grad.map((g, k) => -gamma[k] - dot(g, Minv(m.weight))));
  const forces = grad.map((g, k) => g.map(b => b.map(z => lambda[k] * z)));
  const net = forces.reduce((z, F) => axpy(z, F, 1), m.weight);
  const a = Minv(net);
  // qddot from a = sum_j (dr/dq_j) qddot_j + (second derivative of r along (qdot, 1))
  const along = e => m.r(q.map((x, i) => x + e * (qd[i] ?? 0)), t + e);
  const bias = diff(axpy(along(H), along(-H), 1), axpy(r, r, 1), 1 / (H * H));
  const rest = axpy(a, bias, -1);
  const qdd = solveLinear(J.map(x => J.map(y => dot(x, y))), J.map(x => dot(x, rest)));
  return { r, J, rt, v, grad, lambda, forces, a, qdd };
}

// Virtual displacement (time frozen) and real displacement (time runs for dt), both to first order.
export function displacements(m, st, dq, dt) {
  const zero = st.r.map(b => b.map(() => 0));
  const virtual = dq.reduce((z, d, j) => axpy(z, st.J[j], d), zero);
  const real = axpy(zero, st.v, dt);
  return { virtual, real };
}

// ---------------------------------------------------------------------------
// Widget
// ---------------------------------------------------------------------------
const SHOW = { figure: true, grid: false, ground: true, support: true, rail: true, links: true, pulley: true, wedge: true, spinAxis: true, bodies: true,
  bodyLabels: true, angles: true, applied: false, constraint: false, forceLabels: true, virtual: false, real: false, ghost: true, dispLabels: true,
  cartesian: false, transform: false, equations: false, dof: false, work: false, dalembert: false, qsliders: true, qdsliders: true, dqsliders: true,
  sliders: true, play: true, clock: true, reset: true, presets: true, toggles: true, readouts: true };
const DEF_Q = { X: 0, phi: 35, phi1: 40, phi2: -20, x: null, s: 0.8, theta: 55 };
const RANGE = { X: [-1, 1], phi: [-150, 150], phi1: [-150, 150], phi2: [-170, 170], s: [0, 2.2], theta: [-170, 170] };
const PRANGE = { omega: [0, 8], m: [0.5, 3], m1: [0.5, 3], m2: [0.5, 3], M: [0.5, 6], l: [0.8, 2], a: [-5, 5], v0: [-2, 2], A: [0, 0.6], Omega: [0, 8],
  alpha: [15, 60], g: [0, 12], c: [0, 1], dt: [0.02, 0.3] };
const QRANGE = (m, name, cfg) => cfg.ranges?.[name] ?? (name === 'x' ? (m.sys === 'atwood' ? [0.4, m.p.rope - 0.4] : [-1.3, 1.3]) : RANGE[name]);
const DEF_X = m => (m.sys === 'atwood' ? 1.2 : 0.8);
const pick = (v, name, i, d) => (Array.isArray(v) ? v[i] : v?.[name]) ?? d;
const COL = { applied: 'var(--covec)', constraint: 'var(--vec)', virtual: 'var(--basis)', real: 'var(--good)' };
const TEXNAME = { X: 'X', phi: '\\varphi', phi1: '\\varphi_1', phi2: '\\varphi_2', x: 'x', s: 's', theta: '\\theta' };
const SYMNAME = { X: 'X', phi: 'φ', phi1: 'φ₁', phi2: 'φ₂', x: 'x', s: 's', theta: 'θ' };
const PNAME = { omega: '$\\omega$ (rad/s)', m: '$m$ (kg)', m1: '$m_1$ (kg)', m2: '$m_2$ (kg)', M: '$M$ (kg)', l: '$l$ (m)', a: '$a$ (m/s²)',
  v0: '$v_0$ (m/s)', A: '$A$ (m)', Omega: '$\\Omega$ (rad/s)', alpha: 'wedge angle', g: '$g$ (m/s²)', c: 'wire shape $c$', dt: '$dt$ (s)' };
const LABELS = { play: 'Play', pause: 'Pause', reset: 'Reset', aria: 'A constrained mechanical system seen from the side', mg: null,
  dr: 'δr', Dr: 'dr', cartesian: 'Cartesian', transform: 'r(q, t)', equations: 'Constraints', dof: 'Count', applied: 'Gravity', constraint: 'Constraint forces',
  virtual: 'Virtual δr', real: 'Real dr', work: 'Work', dalembert: "d'Alembert", workVirtual: 'Virtual work $\\delta W$', workReal: 'Real work $dW$',
  gravity: 'gravity', sum: 'sum', inertial: 'minus $m\\mathbf{a}$', on: 'on', movingNote: 'depends on $t$', fixedNote: 'no $t$ in it' };
const num = v => (Math.abs(v) < 5e-4 ? '0' : v.toFixed(3));

export function linkageLab(el, cfg) {
  const make = over => {
    const c = { ...cfg, ...over };
    const m = buildModel(c);
    const val = (src, n, i, d) => { const v = pick(src, n, i, d); return m.angle[i] ? v * RAD : v; };
    const q0 = m.coords.map((n, i) => val(c.q, n, i, n === 'x' ? DEF_X(m) : DEF_Q[n]));
    const qd0 = m.coords.map((n, i) => pick(c.qdot, n, i, 0));
    const dq0 = m.coords.map((n, i) => val(c.dq, n, i, m.angle[i] ? 14 : 0.25));
    const sweep = c.sweep === false ? null : c.sweep ?? (m.timeDependent ? null : Object.fromEntries(m.coords.map((n, i) => [n, { amp: m.angle[i] ? 30 : 0.35, freq: 0.35 + 0.17 * i }])));
    return { c, m, q0, qd0, dq0, sweep, q: [...q0], qd: [...qd0], dq: [...dq0], t: c.t ?? 0 };
  };
  const show = { ...SHOW, ...cfg.show };
  const Lb = { ...LABELS, ...cfg.labels };
  const layer = Object.fromEntries(['cartesian', 'transform', 'equations', 'dof', 'applied', 'constraint', 'virtual', 'real', 'work', 'dalembert'].map(k => [k, !!show[k]]));
  let st = make({}), playing = false, raf = 0, last = 0, tau = 0, origin = null;

  // ---- one fixed view for the start, every preset and the motions ----
  const project = (m, v) => (m.dim === 3 ? [v[0] - 0.4 * v[2], v[1] - 0.25 * v[2]] : v);
  const places = (m, r) => (m.dim === 1 ? r.map((v, i) => [m.S(0)[0] + (i ? 0.45 : -0.45), v[0]]) : r.map(v => project(m, v)));
  const bounds = () => {
    let x0 = -0.7, x1 = 0.7, y0 = -0.3, y1 = 0.35;
    const add = ([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    const setups = [st, ...(cfg.presets ?? []).map(({ label: _, ...o }) => make(o))];
    // sliders that change lengths or the support's travel: include both ends of their range
    for (const z of [...setups]) for (const k of z.c.sliders ?? []) if (['l', 'a', 'v0', 'A'].includes(k)) for (const v of z.c.ranges?.[k] ?? PRANGE[k]) setups.push(make({ ...z.c, [k]: v }));
    for (const z of setups) {
      const { m, c } = z, tMax = m.driven ? c.tMax ?? 1.1 : 0;
      for (let k = 0; k <= 8; k++) {
        const t = z.t + tMax * k / 8;
        add(m.S(t));
        m.coords.forEach((n, i) => {
          const [a, b] = QRANGE(m, n, c);
          const lo = m.sys === 'pendulum' || m.sys === 'double' ? Math.max(a, -100) : a, hi = m.angle[i] && m.sys !== 'hoop' ? Math.min(b, 100) : b;
          for (let j = 0; j <= 6; j++) {
            const v = lo + (hi - lo) * j / 6, q = [...z.q0]; q[i] = m.angle[i] ? v * RAD : v;
            places(m, m.r(q, t)).forEach(add);
          }
        });
        if (m.sys === 'hoop') { const o = m.S(t), R = m.p.R; add([o[0] - R, o[1] - R]); add([o[0] + R, o[1] + R]); }
        if (m.sys === 'wedge') { const o = m.S(t), w = m.p.H / Math.tan(m.p.alpha * RAD); add([o[0] - (m.cart ? 1 : 0), o[1]]); add([o[0] + w + (m.cart ? 1 : 0), o[1] + m.p.H]); }
        if (m.sys === 'atwood') add([0, m.S(t)[1] + 0.45]);
      }
    }
    const pad = 0.4;
    return cfg.view ?? { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
  };
  const view = bounds();
  const size = Math.max(view.w, view.h), u = size / 100;
  const { svg, layers } = planeSvg(view, Lb.aria, ['back', 'links', 'ghost', 'bodies', 'vectors', 'labels']);
  if (!show.grid) layers.grid.remove();

  // one force scale for the whole widget, fixed by the starting states
  const forceMax = Math.max(...[st, ...(cfg.presets ?? []).map(({ label: _, ...o }) => make(o))].map(z => {
    const sol = solveState(z.m, z.q0, z.qd0, z.t);
    return Math.max(...[z.m.weight, ...sol.forces].flatMap(F => F.map(v => Math.hypot(...v))));
  }), 1);
  const fScale = 0.17 * size / forceMax;

  const style = (node, css) => { node.style.cssText = css; return node; };
  const poly = (pts, css) => style(s('polyline', { points: pts.map(p => P(...p).join(',')).join(' ') }), `fill:none;stroke-linejoin:round;stroke-linecap:round;${css}`);
  const shape = (pts, css) => style(s('polygon', { points: pts.map(p => P(...p).join(',')).join(' ') }), css);
  const circle = (p, r, css) => { const [cx, cy] = P(...p); return style(s('circle', { cx, cy, r }), css); };
  const seg = (a, b, css) => style(line(a, b, ''), css);
  const text = (p, str, color) => {
    const e = label(p, str); e.style.fontSize = `${3.5 * u}px`; e.style.strokeWidth = `${0.8 * u}px`;
    if (color) e.style.fill = color;
    return e;
  };
  const clampPt = ([x, y]) => [Math.max(view.x + 2.5 * u, Math.min(view.x + view.w - 2.5 * u, x)), Math.max(view.y + 2.5 * u, Math.min(view.y + view.h - 2.5 * u, y))];
  const ink = 'stroke:var(--ink);stroke-width:2px;vector-effect:non-scaling-stroke';
  const faint = 'stroke:var(--muted);stroke-width:1.5px;vector-effect:non-scaling-stroke';
  const radius = mass => (2.1 + 0.9 * Math.min(2, Math.sqrt(mass))) * u;

  // ---- drawing ----
  function figure(z, q, t, into, ghost) {
    const { m } = z, p = m.p, r = m.r(q, t), pos = places(m, r), o = m.cart ? pos[0] : m.S(t);
    const g = into.links, b = into.bodies, back = into.back;
    const op = ghost ? `;stroke-opacity:.45;stroke:${ghost}` : '';
    const bob = (at, mass, i) => {
      if (show.bodies) b.append(circle(at, radius(mass), ghost ? `fill:none;stroke:${ghost};stroke-width:1.5px;stroke-dasharray:3 3;vector-effect:non-scaling-stroke` : 'fill:var(--ink);stroke:var(--surface);stroke-width:1.5px;vector-effect:non-scaling-stroke'));
      // Atwood names sit above and outside each mass, clear of the displacement arrows
      const [dx, dy] = m.sys === 'atwood' ? [i ? 1 : -1, 1] : [1, -1];
      if (show.bodyLabels && !ghost) layers.labels.append(text(clampPt([at[0] + dx * (radius(mass) + 2.6 * u), at[1] + dy * (radius(mass) + (m.sys === 'atwood' ? 4 : 1.2) * u)]), m.bodies[i].name));
    };
    const pivot = c => { if (show.support && !ghost) back.append(seg([c[0] - 0.22, c[1]], [c[0] + 0.22, c[1]], ink), ...[-0.18, -0.06, 0.06, 0.18].map(d => seg([c[0] + d, c[1]], [c[0] + d + 0.07, c[1] + 0.09], faint)), circle(c, 0.8 * u, 'fill:var(--ink)')); };
    const track = () => {
      if (!show.rail || ghost || !(m.cart || m.driven)) return;
      const a = m.axis === 'x' || m.cart ? [[view.x, 0], [view.x + view.w, 0]] : [[0, view.y], [0, view.y + view.h]];
      back.append(seg(...a, `${faint};stroke-dasharray:2 5`));
    };
    const cartBox = c => {
      if (!show.support) return;
      b.append(shape([[c[0] - 0.24, c[1] - 0.1], [c[0] + 0.24, c[1] - 0.1], [c[0] + 0.24, c[1] + 0.1], [c[0] - 0.24, c[1] + 0.1]],
        ghost ? `fill:none;stroke:${ghost};stroke-width:1.5px;stroke-dasharray:3 3;vector-effect:non-scaling-stroke` : `fill:var(--surface);${ink}`));
      if (!ghost) b.append(circle([c[0] - 0.13, c[1] - 0.14], 0.04, `fill:var(--ink)`), circle([c[0] + 0.13, c[1] - 0.14], 0.04, `fill:var(--ink)`), circle(c, 0.7 * u, 'fill:var(--ink)'));
      if (show.bodyLabels && !ghost) layers.labels.append(text([c[0] - 0.24 - 2.5 * u, c[1] + 2.5 * u], 'M'));
    };
    const angle = (c, a, name) => {
      if (!show.angles || ghost) return;
      const R = 0.32, n = 24;
      back.append(seg(c, [c[0], c[1] - 0.62], `${faint};stroke-dasharray:3 4`));
      back.append(poly(Array.from({ length: n + 1 }, (_, i) => [c[0] + R * Math.sin(a * i / n), c[1] - R * Math.cos(a * i / n)]), faint));
      layers.labels.append(text([c[0] + (R + 3.2 * u) * Math.sin(a / 2), c[1] - (R + 3.2 * u) * Math.cos(a / 2)], name));
    };
    if (m.sys === 'pendulum' || m.sys === 'double') {
      const k = m.cart ? 1 : 0, two = m.sys === 'double';
      track(); if (m.cart) cartBox(o); else pivot(o);
      const chain = [o, pos[k], ...(two ? [pos[k + 1]] : [])];
      if (show.links) g.append(poly(chain, ink + op));
      angle(o, q[k], two ? 'φ₁' : 'φ'); if (two) angle(pos[k], q[k + 1], 'φ₂');
      pos.slice(k).forEach((at, i) => bob(at, m.bodies[k + i].m, k + i));
    } else if (m.sys === 'bead') {
      const k = m.cart ? 1 : 0, f = wireShape(p);
      track(); if (m.cart) cartBox(o);
      if (show.links && !ghost) g.append(poly(Array.from({ length: 81 }, (_, i) => { const x = -1.6 + i * 0.04; return [o[0] + x, o[1] + f(x)]; }), `${ink};stroke:var(--muted);stroke-width:3px`));
      bob(pos[k], p.m, k);
    } else if (m.sys === 'atwood') {
      const c = m.S(t), R = 0.45;
      if (show.support && !ghost) back.append(seg(c, [c[0], view.y + view.h], `${faint};stroke-width:3px`));
      if (show.pulley && !ghost) back.append(circle(c, R, `fill:var(--surface);${ink}`), circle(c, 0.9 * u, 'fill:var(--ink)'));
      if (show.links) g.append(poly([pos[0], [c[0] - R, c[1]], ...Array.from({ length: 13 }, (_, i) => [c[0] - R * Math.cos(Math.PI * i / 12), c[1] + R * Math.sin(Math.PI * i / 12)]), [c[0] + R, c[1]], pos[1]], ink + op));
      pos.forEach((at, i) => bob(at, m.bodies[i].m, i));
    } else if (m.sys === 'wedge') {
      const k = m.cart ? 1 : 0, al = p.alpha * RAD, w = p.H / Math.tan(al);
      const c = m.cart ? pos[0] : m.S(t);
      if (show.ground && !ghost) back.append(seg([view.x, c[1]], [view.x + view.w, c[1]], `${faint};stroke-width:2.5px`));
      if (m.driven && m.axis === 'y') track();
      if (show.wedge) back.append(shape([[c[0], c[1]], [c[0] + w, c[1]], [c[0], c[1] + p.H]],
        ghost ? `fill:none;stroke:${ghost};stroke-width:1.5px;stroke-dasharray:3 3;vector-effect:non-scaling-stroke` : `fill:var(--ink);fill-opacity:.07;${ink}`));
      // the point r is the foot of the block on the incline; the square sits on it
      const at = pos[k], e = 0.13, t1 = [Math.cos(al), -Math.sin(al)], n = [Math.sin(al), Math.cos(al)];
      const corner = (a, h2) => [at[0] + a * t1[0] + h2 * n[0], at[1] + a * t1[1] + h2 * n[1]];
      if (show.bodies) b.append(shape([corner(-e, 0), corner(e, 0), corner(e, 2 * e), corner(-e, 2 * e)], ghost ? `fill:none;stroke:${ghost};stroke-width:1.5px;stroke-dasharray:3 3;vector-effect:non-scaling-stroke` : 'fill:var(--ink);fill-opacity:.55;stroke:var(--ink);stroke-width:1px;vector-effect:non-scaling-stroke'));
      if (show.bodies && !ghost) b.append(circle(at, 0.7 * u, 'fill:var(--ink)'));
      if (show.bodyLabels && !ghost) {
        layers.labels.append(text(corner(-e - 2.8 * u, 2 * e), 'm'));
        if (m.cart) layers.labels.append(text([c[0] + 0.22 * w, c[1] + 0.2 * p.H], 'M'));
      }
      if (show.angles && !ghost) {
        const R = 0.4, tip = [c[0] + w, c[1]];
        back.append(poly(Array.from({ length: 13 }, (_, i) => [tip[0] - R * Math.cos(al * i / 12), tip[1] + R * Math.sin(al * i / 12)]), faint));
        layers.labels.append(text([tip[0] - (R + 3 * u) * Math.cos(al / 2), tip[1] + (R + 3 * u) * Math.sin(al / 2)], 'α'));
      }
    } else {
      const c = m.S(t), R = p.R, az = m.psi(t);
      if (show.spinAxis && !ghost) back.append(seg([c[0], c[1] - R - 0.3], [c[0], c[1] + R + 0.3], `${faint};stroke-dasharray:6 4`));
      if (show.spinAxis && !ghost) layers.labels.append(text(clampPt([c[0] + 4 * u, c[1] + R + 0.28]), 'ω'));
      if (show.links) g.append(poly(Array.from({ length: 73 }, (_, i) => { const a = i * Math.PI / 36; return project(m, [c[0] + R * Math.sin(a) * Math.cos(az), c[1] - R * Math.cos(a), R * Math.sin(a) * Math.sin(az)]); }),
        `${ink};stroke:${ghost ?? 'var(--muted)'};stroke-width:${ghost ? 1.5 : 3}px;${ghost ? 'stroke-dasharray:3 3;stroke-opacity:.5' : ''}`));
      if (show.support && !ghost) back.append(circle(c, 0.8 * u, 'fill:var(--ink)'));
      if (show.angles && !ghost) {
        const at = a => project(m, [c[0] + 0.4 * Math.sin(a) * Math.cos(az), c[1] - 0.4 * Math.cos(a), 0.4 * Math.sin(a) * Math.sin(az)]);
        back.append(seg(c, pos[0], `${faint};stroke-dasharray:3 4`), poly(Array.from({ length: 19 }, (_, i) => at(q[0] * i / 18)), faint));
        const lp = at(q[0] / 2); layers.labels.append(text([c[0] + (lp[0] - c[0]) * 1.4, c[1] + (lp[1] - c[1]) * 1.4], 'θ'));
      }
      bob(pos[0], p.m, 0);
    }
    return pos;
  }

  // a displacement or force vector in the system's own space, drawn from a screen point
  const toScreen = (m, v, i) => (m.dim === 1 ? [0, v[0]] : m.dim === 3 ? project(m, v) : v);
  function vector(from, d, color, name, dash) {
    if (Math.hypot(...d) < 0.6 * u) return;
    const to = [from[0] + d[0], from[1] + d[1]];
    const a = arrow(from, to, '', 2.4 * u);
    a.style.cssText = `stroke:${color};fill:${color};stroke-width:2.5px;vector-effect:non-scaling-stroke;${dash ? 'stroke-dasharray:5 3' : ''}`;
    a.querySelector('line')?.setAttribute('vector-effect', 'non-scaling-stroke');
    layers.vectors.append(a);
    if (name) {
      const L = Math.hypot(...d);
      layers.labels.append(text(clampPt([to[0] + 2.8 * u * d[0] / L - 1.8 * u * d[1] / L, to[1] + 2.8 * u * d[1] / L + 1.8 * u * d[0] / L]), name, color));
    }
  }

  function paint() {
    const { m } = st, sol = solveState(m, st.q, st.qd, st.t), disp = displacements(m, sol, st.dq, m.p.dt);
    for (const k of ['back', 'links', 'ghost', 'bodies', 'vectors', 'labels']) layers[k].replaceChildren();
    if (show.figure) {
      if (show.ghost) {
        const g = { back: layers.ghost, links: layers.ghost, bodies: layers.ghost };
        if (layer.virtual) figure(st, st.q.map((x, i) => x + st.dq[i]), st.t, g, COL.virtual);
        if (layer.real) figure(st, st.q.map((x, i) => x + st.qd[i] * m.p.dt), st.t + m.p.dt, g, COL.real);
      }
      const pos = figure(st, st.q, st.t, layers, null);
      pos.forEach((foot, i) => {
        const tag = str => (show.forceLabels ? str : null);
        // the free wedge's arrows start inside it, clear of the block; in the Atwood machine the displacements sit beside the string
        const at = m.sys === 'wedge' && m.cart && !i ? [foot[0] + 0.15 * m.p.H / Math.tan(m.p.alpha * RAD), foot[1] + 0.2 * m.p.H] : foot;
        const side = d => (m.sys === 'atwood' ? [at[0] + (i ? d : -d), at[1]] : at);
        if (layer.applied) vector(at, toScreen(m, m.weight[i], i).map(x => x * fScale), COL.applied, tag(Lb.mg ?? `${m.bodies[i].name}g`));
        if (layer.constraint) m.constraints.forEach((c, k) => {
          const F = sol.forces[k][i];
          if (Math.hypot(...F) < 1e-6) return;
          vector(at, toScreen(m, F, i).map(x => x * fScale), COL.constraint, tag(c.label.replace('N_0', 'N₀').replace('N_r', 'Nᵣ').replace('N_s', 'Nₛ')));
        });
        if (layer.virtual) vector(side(0.27), toScreen(m, disp.virtual[i], i), COL.virtual, show.dispLabels ? Lb.dr : null);
        if (layer.real) vector(side(-0.2), toScreen(m, disp.real[i], i), COL.real, show.dispLabels ? Lb.Dr : null, true);
      });
    }
    if (clock) clock.textContent = `t = ${st.t.toFixed(2)} s`;
    if (show.readouts) paintReadouts(sol, disp);
  }

  const row = (html, extra = '') => h('div', { class: 'wide', style: extra }, mdInline(html));
  const head = str => row(`**${str}**`, 'margin-top:6px');
  function paintReadouts(sol, disp) {
    const { m } = st, rows = [];
    if (layer.transform) rows.push(head(Lb.transform), ...m.transform.map(x => h('div', {}, mdInline(`$${x}$`))));
    if (layer.cartesian) {
      rows.push(...sol.r.map((v, i) => row(`${m.bodies[i].name}: ` + v.map((x, j) => `$${m.bodies[i].sym[j]}=${fmt(x)}$`).join(', ') + ' m')));
    }
    if (layer.equations) {
      const real = m.constraints.filter(c => c.key !== 'rail');
      rows.push(head(`${Lb.equations}`));
      for (const c of m.constraints) rows.push(row(`${c.name}: $${c.tex}$`));
      if (m.sys === 'hoop') rows.push(row("$t'=t+\\psi_0/\\omega$ counts time from where the hoop's azimuth is zero"));
      if (real.length) rows.push(row(m.timeDependent ? Lb.movingNote : Lb.fixedNote, 'color:var(--muted)'));
    }
    if (layer.dof) {
      const N = m.bodies.length, space = st.c.space === 3 && m.dim === 2 ? 3 : m.dim;
      const C = m.constraints.length + (space - m.dim) * N, n = N * space - C;
      rows.push(row(`${N} ${N > 1 ? 'masses' : 'mass'} × ${space} ${space > 1 ? 'coordinates' : 'coordinate'} = ${N * space}, minus ${C} ${C > 1 ? 'constraints' : 'constraint'}${space > m.dim ? ` (${N} of them $z=0$)` : ''} = **${n} degree${n > 1 ? 's' : ''} of freedom**: $q=(${m.coords.map(c => TEXNAME[c]).join(',\\,')})$`));
    }
    if (layer.work || layer.dalembert) {
      const block = (title, d) => {
        rows.push(head(title));
        const terms = F => F.map((v, i) => dot([v], [d[i]]));
        const line = (name, F) => {
          const t = terms(F), total = t.reduce((a, b) => a + b, 0);
          const parts = t.map((x, i) => [x, i]).filter(([, i]) => Math.hypot(...F[i]) > 1e-6);
          rows.push(row(`${name}: ${parts.length > 1 ? parts.map(([x, i]) => `${num(x)} (${Lb.on} ${m.bodies[i].name})`).join(', ') + `; ${Lb.sum} ` : ''}**${num(total)} J**`, 'font-variant-numeric:tabular-nums'));
          return total;
        };
        const g = line(Lb.gravity, m.weight);
        m.constraints.forEach((c, k) => line(`${c.name} $${c.label.replace(/[₀-₉]/g, x => `_${'₀₁₂₃₄₅₆₇₈₉'.indexOf(x)}`)}$`, sol.forces[k]));
        return g;
      };
      if (layer.work) {
        if (layer.virtual || !layer.real) block(Lb.workVirtual, disp.virtual);
        if (layer.real) block(Lb.workReal, disp.real);
      }
      if (layer.dalembert) {
        const g = dot(m.weight, disp.virtual), inert = -dot(sol.a.map((v, i) => v.map(x => x * m.bodies[i].m)), disp.virtual);
        rows.push(head(Lb.dalembert), row(`${Lb.gravity} ${num(g)} J, ${Lb.inertial} ${num(inert)} J, ${Lb.sum} **${num(g + inert)} J**`));
      }
    }
    readEl.replaceChildren(...rows);
  }

  // ---- controls ----
  const btn = (txt, fn) => h('button', { class: 'btn ghost', type: 'button', onclick: fn }, mdInline(txt));
  const clock = show.clock && show.play ? h('span', { style: 'min-width:5.5em;text-align:right;font-variant-numeric:tabular-nums' }) : null;
  const playBtn = btn(Lb.play, () => (playing ? pause() : play()));
  playBtn.style.minWidth = '6em';
  const transport = show.play ? h('div', { class: 'wslider' }, playBtn, h('span', { style: 'flex:1' }), clock) : null;
  const sliderBox = h('div');
  function slider(name, lo, hi, get, set) {
    const out = h('span', { style: 'min-width:3.6em;text-align:right;font-variant-numeric:tabular-nums' });
    const inp = h('input', { type: 'range', min: lo, max: hi, step: (hi - lo) / 200 });
    const sync = () => { inp.value = get(); out.textContent = fmt(get()); };
    inp.addEventListener('input', () => { pause(); set(Number(inp.value)); out.textContent = fmt(Number(inp.value)); paint(); });
    sync();
    syncs.push(sync);
    return h('label', { class: 'wslider' }, h('span', {}, mdInline(name)), inp, out);
  }
  let syncs = [], sliderKey = '';
  function buildSliders() {
    const { m, c } = st, list = [];
    syncs = [];
    const names = want => m.coords.map((n, i) => [n, i]).filter(([n]) => !want || want.includes(n));
    const unit = i => (m.angle[i] ? RAD : 1), deg = i => (m.angle[i] ? ' (°)' : ' (m)');
    if (show.qsliders) for (const [n, i] of names(c.qsliders)) {
      const [lo, hi] = QRANGE(m, n, c);
      list.push(slider(`$${TEXNAME[n]}$${deg(i)}`, lo, hi, () => st.q[i] / unit(i), v => { st.q[i] = v * unit(i); st.q0[i] = st.q[i]; tau = 0; }));
    }
    if (show.qdsliders && c.qdsliders) for (const [n, i] of names(c.qdsliders))
      list.push(slider(`$\\dot{${TEXNAME[n]}}$ (${m.angle[i] ? 'rad' : 'm'}/s)`, ...(c.ranges?.[`${n}dot`] ?? [-3, 3]), () => st.qd[i], v => { st.qd[i] = v; }));
    const dqBox = [];
    if (show.dqsliders) for (const [n, i] of names(c.dqsliders))
      dqBox.push(slider(`$\\delta ${TEXNAME[n]}$${deg(i)}`, ...(c.ranges?.[`d${n}`] ?? (m.angle[i] ? [-30, 30] : [-0.5, 0.5])), () => st.dq[i] / unit(i), v => { st.dq[i] = v * unit(i); }));
    if (layer.virtual || layer.dalembert || (layer.work && !layer.real)) list.push(...dqBox);
    if (show.sliders) for (const k of c.sliders ?? []) {
      const [lo, hi] = c.ranges?.[k] ?? PRANGE[k] ?? [0, 2];
      list.push(slider(PNAME[k] ?? k, lo, hi, () => st.m.p[k], v => {
        st.c = { ...st.c, [k]: v };
        st.m = buildModel(st.c);
      }));
    }
    sliderBox.replaceChildren(...list);
  }
  const toggleEls = show.toggles ? (cfg.toggles ?? []).map(k => {
    const b = btn(Lb[k], () => { layer[k] = !layer[k]; mark(); buildSliders(); paint(); });
    const mark = () => { b.setAttribute('aria-pressed', layer[k]); b.style.borderColor = layer[k] ? 'var(--accent)' : ''; b.style.background = layer[k] ? 'var(--accent-soft)' : ''; };
    mark();
    return b;
  }) : [];
  const buttons = [];
  const load = over => { pause(); st = make(over); tau = 0; buildSliders(); paint(); };
  let current = {};
  if (show.reset) buttons.push(btn(Lb.reset, () => load(current)));
  if (show.presets) for (const { label: name, ...over } of cfg.presets ?? []) buttons.push(btn(name, () => { current = over; load(over); }));
  const readEl = show.readouts ? h('div', { class: 'readout' }) : null;

  // ---- play: the clock runs; q follows the sweep, if there is one ----
  function step(now) {
    if (!el.isConnected) return pause();
    const d = Math.min(0.05, (now - last) / 1000) * (st.c.rate ?? 1);
    last = now; st.t += d; tau += d;
    const t0 = st.c.t ?? 0;
    if (st.m.driven && st.t > t0 + (st.c.tMax ?? 1.1)) st.t = t0;
    if (st.sweep) st.m.coords.forEach((n, i) => {
      const w = st.sweep[n]; if (!w) return;
      const A = (w.amp ?? 0) * (st.m.angle[i] ? RAD : 1), om = 2 * Math.PI * (w.freq ?? 0.4);
      st.q[i] = st.q0[i] + A * Math.sin(om * tau);
      st.qd[i] = A * om * Math.cos(om * tau);
    });
    syncs.forEach(f => f());
    paint();
    raf = requestAnimationFrame(step);
  }
  function play() {
    playing = true; playBtn.textContent = Lb.pause; last = performance.now();
    if (st.sweep) { const { m } = st; st.q0 = st.q.map((x, i) => { const w = st.sweep[m.coords[i]]; return w ? x - (w.amp ?? 0) * (m.angle[i] ? RAD : 1) * Math.sin(2 * Math.PI * (w.freq ?? 0.4) * tau) : x; }); }
    raf = requestAnimationFrame(step);
  }
  function pause() { playing = false; playBtn.textContent = Lb.play; cancelAnimationFrame(raf); }

  buildSliders();
  el.append(...[show.figure ? svg : null, transport, sliderBox,
    toggleEls.length ? h('div', { class: 'wbtns' }, toggleEls) : null,
    buttons.length ? h('div', { class: 'wbtns' }, buttons) : null, readEl].filter(Boolean));
  paint();
}
