// slide-race
//
// Beads sliding without friction under gravity on curves that leave the point A = (0, 0). Depth y is measured DOWNWARD,
// so v = sqrt(2 g (y - y_release)). Every drawn element has a switch in `show`; every word can be changed in `labels`.
//
//   mode: 'race' (default) | 'wheel' | 'release'
//       race     one bead per curve from A to B, each with its own timer
//       wheel    a wheel rolls under the horizontal line through A; a rim point draws the cycloid
//       release  beads released at different heights run to the lowest point of the cycloid
//   end: [X, Y]          B, with Y the drop below A (X > 0, Y >= 0); default [4, 2]
//   g: 9.8               m/s^2 (distances are in metres)
//   curves: [line, parabola, circle, cycloid, custom]   race only; default [line, parabola, circle, cycloid]
//       line      straight ramp
//       parabola  level at B (parabola: 'start' makes it vertical at A instead)
//       circle    arc through A and B, vertical at A
//       cycloid   the cycloid with a cusp at A that passes through B
//       custom    spline through draggable points (vertical drag); at: fractions of X, custom: starting depths there
//   hidden: [curve, ..]  not drawn or named until Reveal
//   guess: false         true: Reveal button; until pressed nothing moves and no time is shown
//   times: 'arrive' (default: a timer stops when its bead arrives) | 'always' (final times shown from the start)
//   rate: 0.5            animation speed (1 = real time)
//   r: radius            wheel and release: cycloid radius (wheel without r solves it from `end`; release default 1)
//   release: [1, 0.6, 0.25]   release mode: heights of the beads above the lowest point, as fractions of 2r
//   releaseCurve: 'cycloid' (default) | 'circle' (pendulum arc, radius 4r, same lowest point) | 'line' (chute from A)
//   sliders: [g, x, y, r]   default none;  ranges: { g: [1, 25], x: [1, 6], y: [0, 4], r: [0.5, 1.5] }
//   presets: [{label, curves, hidden, end, g, r, release, releaseCurve, custom}]   buttons that change the setup
//   labels: {line, parabola, circle, cycloid, custom, from, start: 'A', finish: 'B', play, pause, reset, reveal, time,
//            arrives, never, hidden, theta}
//   show: { figure, grid, ceiling, curves, guide, trace, wheel, spoke, rimPoint, contact, centre, points, endLabels,
//           curveLabels, finishLine, releaseMarks, beads, speed, handles, play, scrub, clock, legend, times, ranking,
//           readouts, reveal, reset, presets, sliders }     all true except curveLabels
import { h } from '../dom.js';
import { mdInline } from '../render.js';
import { planeSvg, s, line, label, draggable, placeHandle, arrow, P, fmt } from './plane.js';
import { spline } from './variation-lab.js';

const N = 1200;
const range = n => Array.from({ length: n + 1 }, (_, i) => i / n);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// theta in (0, 2 pi] and radius r of the cycloid x = r(th - sin th), y = r(1 - cos th) through (X, Y).
export function cycloidThrough(X, Y) {
  if (Y <= 1e-9) return { r: X / (2 * Math.PI), th: 2 * Math.PI };
  let lo = 1e-6, hi = 2 * Math.PI - 1e-9;
  for (let k = 0; k < 80; k++) {
    const t = (lo + hi) / 2;
    if ((t - Math.sin(t)) / (1 - Math.cos(t)) < X / Y) lo = t; else hi = t;
  }
  return { r: Y / (1 - Math.cos(lo)), th: lo };
}
export const cycloidPoint = (r, t) => [r * (t - Math.sin(t)), r * (1 - Math.cos(t))];

// Sample points [x, depth] from A to B, denser near A.
export function curvePoints(name, [X, Y], o = {}) {
  if (name === 'line') return range(N).map(u => [X * u * u, Y * u * u]);
  if (name === 'parabola') return o.parabola === 'start'
    ? range(N).map(u => [X * u * u, Y * u])
    : range(N).map(u => [X * u * u, Y * u * u * (2 - u * u)]);
  if (name === 'circle') {
    const R = (X * X + Y * Y) / (2 * X), aB = Math.atan2(Y, R - X);
    const end = Y <= 1e-9 ? Math.PI : aB;
    return range(N).map(u => [R - R * Math.cos(u * end), R * Math.sin(u * end)]);
  }
  if (name === 'cycloid') {
    const { r, th } = cycloidThrough(X, Y);
    return range(N).map(u => cycloidPoint(r, u * th));
  }
  // custom: natural spline of depth against q = sqrt(x / X), so it can start steeply
  const at = o.at, f = spline([0, ...at.map(Math.sqrt), 1], [0, ...o.depths, Y]);
  return range(N).map(q => [X * q * q, f(q)[0]]);
}

// Release at sample i0 with zero speed: arrival time and speed at every later sample. Each segment is a straight ramp
// (uniform acceleration), dt = 2 ds / (v0 + v1). A bead that cannot climb further stops: T is Infinity from there on.
export function motion(pts, g, i0 = 0) {
  const T = pts.map(() => Infinity), v = pts.map(() => 0);
  T[i0] = 0;
  let stop = i0;
  for (let i = i0 + 1; i < pts.length; i++) {
    const drop = pts[i][1] - pts[i0][1];
    if (drop < -1e-9) break;
    v[i] = Math.sqrt(2 * g * Math.max(0, drop));
    const sum = v[i - 1] + v[i];
    if (sum <= 1e-9) break;
    T[i] = T[i - 1] + 2 * Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / sum;
    stop = i;
  }
  const last = pts.length - 1;
  return { pts, T, v, i0, stop, total: T[last] };
}

// Position, velocity direction and speed at time t.
export function stateAt(m, t) {
  const { pts, T, v, i0, stop } = m;
  let lo = i0, hi = stop;
  if (t >= T[stop]) lo = Math.max(i0, stop - 1);
  else while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
  const j = Math.min(lo + 1, stop), a = pts[lo], b = pts[j];
  const ds = Math.hypot(b[0] - a[0], b[1] - a[1]), dt = T[j] - T[lo];
  if (!(ds > 0 && dt > 0)) return { p: a, dir: [0, 0], speed: 0 };
  const tau = clamp(t - T[lo], 0, dt), acc = (v[j] - v[lo]) / dt;
  const f = clamp((v[lo] * tau + acc * tau * tau / 2) / ds, 0, 1);
  return { p: [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])], dir: [(b[0] - a[0]) / ds, (b[1] - a[1]) / ds], speed: v[lo] + acc * tau };
}

// Curves of release mode, all ending at the lowest point (pi r, 2 r) of the cycloid.
export function releasePoints(name, r) {
  const bx = Math.PI * r, by = 2 * r;
  if (name === 'line') return range(N).map(u => [bx * u * u, by * u * u]);
  if (name === 'circle') { // radius 4r, centre straight above the lowest point, starting at the height of A
    const a0 = Math.acos(0.5);
    return range(N).map(u => { const a = a0 * (1 - u); return [bx - 4 * r * Math.sin(a), by - 4 * r * (1 - Math.cos(a))]; });
  }
  return range(N).map(u => cycloidPoint(r, u * Math.PI));
}
// Sample index whose height above the lowest point is closest to frac of the full drop.
export function releaseIndex(pts, frac) {
  const by = pts.at(-1)[1], want = by - clamp(frac, 0.02, 1) * by;
  let i = 0;
  while (i < pts.length - 2 && pts[i + 1][1] <= want) i++;
  return pts[i + 1][1] - want < want - pts[i][1] && i + 1 < pts.length - 1 ? i + 1 : i;
}

const ALL = ['line', 'parabola', 'circle', 'cycloid', 'custom'];
const COLOR = { line: 'var(--vec)', parabola: 'var(--covec)', circle: 'var(--basis)', cycloid: 'var(--good)', custom: 'var(--gold)' };
const BEADS = ['var(--vec)', 'var(--covec)', 'var(--basis)', 'var(--good)', 'var(--gold)'];
// where each curve's name sits (fraction of its samples), to keep names apart
const LABEL_AT = { line: 0.62, parabola: 0.74, circle: 0.8, cycloid: 0.88, custom: 0.5 };
const ord = n => `${n}${['th', 'st', 'nd', 'rd'][n < 4 ? n : 0]}`;

export function slideRace(el, cfg) {
  const mode = cfg.mode ?? 'race';
  const show = { figure: true, grid: true, ceiling: true, curves: true, guide: true, trace: true, wheel: true, spoke: true,
    rimPoint: true, contact: true, centre: true, points: true, endLabels: true, curveLabels: false, finishLine: true,
    releaseMarks: true, beads: true, speed: true, handles: true, play: true, scrub: true, clock: true, legend: true,
    times: true, ranking: true, readouts: true, reveal: true, reset: true, presets: true, sliders: true, ...cfg.show };
  const Lb = { line: 'straight line', parabola: 'parabola', circle: 'circle arc', cycloid: 'cycloid', custom: 'your curve',
    from: 'from', start: 'A', finish: 'B', play: 'Play', pause: 'Pause', reset: 'Reset', reveal: 'Reveal', time: 'time',
    arrives: 'arrives', never: 'does not arrive', hidden: 'hidden curve', theta: 'angle turned', g: 'g (m/s²)',
    x: 'distance to B (m)', y: 'drop to B (m)', r: 'radius r (m)', ...cfg.labels };
  const ranges = { g: [1, 25], x: [1, 6], y: [0, 4], r: [0.5, 1.5], ...cfg.ranges };
  const sliders = cfg.sliders ?? [];
  const at = cfg.at ?? [0.1, 0.35, 0.7];
  const rate = cfg.rate ?? 0.5;

  const base = () => {
    const end = [...(cfg.end ?? [4, 2])];
    return { curves: cfg.curves ?? ALL.slice(0, 4), hidden: cfg.hidden ?? [], end, g: cfg.g ?? 9.8,
      r: cfg.r ?? (mode === 'release' ? 1 : null), release: [...(cfg.release ?? [1, 0.6, 0.25])],
      releaseCurve: cfg.releaseCurve ?? 'cycloid', custom: cfg.custom ?? null };
  };
  // the reader's curve starts a little above the straight ramp, so that both can be seen
  const fresh = st => at.map(u => st.end[1] * u * (1 + u) / 2);
  let st = base(), depths = st.custom ? [...st.custom] : fresh(st);
  let revealed = !cfg.guess, t = 0, playing = false, raf = 0, last = 0;

  // ---- fixed view, large enough for every preset and slider position ----
  const setups = [st, ...(cfg.presets ?? []).map(p => ({ ...base(), ...p }))];
  if (sliders.includes('x') || sliders.includes('y')) {
    for (const x of ranges.x) for (const y of ranges.y) setups.push({ ...st, end: [sliders.includes('x') ? x : st.end[0], sliders.includes('y') ? y : st.end[1]] });
  }
  if (sliders.includes('r')) setups.push({ ...st, r: ranges.r[1] });
  let right = 0, deep = 0.5;
  const reach = pts => { for (const [x, y] of pts) { right = Math.max(right, x); deep = Math.max(deep, y); } };
  for (const q of setups) {
    if (mode === 'race') for (const c of q.curves) reach(curvePoints(c, q.end, { parabola: cfg.parabola, at, depths: q.custom ?? fresh(q) }));
    else if (mode === 'release') reach(releasePoints('cycloid', q.r));
    else {
      const r = q.r ?? cycloidThrough(...q.end).r, th = q.r != null ? (cfg.thetaMax ?? 2 * Math.PI) : cycloidThrough(...q.end).th;
      reach(range(200).map(u => cycloidPoint(r, u * th)));
      reach([[r * th + r, 2 * r]]);
    }
  }
  const size = Math.max(right, deep * 1.6);
  const m = 0.09 * size;
  const left = mode === 'wheel' ? -Math.max(m, deep / 2 + 0.3 * m) : -m;
  const view = { x: left, y: -(deep + m), w: right + m - left, h: deep + 2 * m };
  const u = view.w / 100; // 1% of the picture width

  const { svg, layers } = planeSvg(view, cfg.aria ?? 'Beads sliding on curves under gravity', ['ceil', 'path', 'wheel', 'beads', 'labels', 'handles']);
  if (!show.grid) layers.grid.remove();
  const up = ([x, y]) => [x, -y]; // depth -> math coordinates
  const poly = (pts, color, width = 2.5, extra = '') => s('polyline', {
    points: pts.map(p => P(...up(p)).join(',')).join(' '),
    style: `fill:none;stroke:${color};stroke-width:${width}px;stroke-linejoin:round;${extra}` });
  const dot = (p, r, style) => { const [cx, cy] = P(...up(p)); return s('circle', { cx, cy, r, style }); };
  const text = (p, str, color) => {
    const e = label(up(p), str);
    e.style.fontSize = `${3.6 * u}px`; e.style.strokeWidth = `${0.8 * u}px`;
    if (color) e.style.fill = color;
    return e;
  };
  const handle = () => {
    const c = s('circle', { r: 2.8 * u, class: 'w-handle' });
    layers.handles.append(c);
    return c;
  };
  const customHandles = mode === 'race' && show.handles && setups.some(q => q.curves.includes('custom')) ? at.map(() => handle()) : [];
  const releaseHandles = mode === 'release' && show.handles && cfg.drag !== false ? st.release.map(() => handle()) : [];
  customHandles.forEach((c, k) => {
    c.style.stroke = c.style.fill = COLOR.custom;
    draggable(svg, view, c, 0, ([, y]) => { depths[k] = clamp(-y, 0.05, deep); restart(); });
  });
  releaseHandles.forEach((c, k) => draggable(svg, view, c, 0, ([x, y]) => {
    const pts = releasePoints(st.releaseCurve, st.r);
    let best = 0, d = Infinity;
    pts.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[1] + y); if (e < d) { d = e; best = i; } });
    st.release[k] = clamp(1 - pts[best][1] / (2 * st.r), 0.05, 1);
    restart();
  }));

  // ---- controls ----
  const btn = (txt, fn) => h('button', { class: 'btn ghost', type: 'button', onclick: fn }, mdInline(txt));
  const playBtn = btn(Lb.play, () => (playing ? pause() : play()));
  playBtn.style.minWidth = '6em';
  const scrub = h('input', { type: 'range', min: 0, max: 1000, step: 1, value: 0, 'aria-label': Lb.time });
  scrub.addEventListener('input', () => { pause(); t = scrub.value / 1000 * tMax(); frame(); });
  const clock = h('span', { style: 'min-width:4.6em;text-align:right;font-variant-numeric:tabular-nums' });
  const transport = h('div', { class: 'wslider' }, show.play ? playBtn : null, show.scrub ? scrub : h('span', { style: 'flex:1' }), show.clock ? clock : null);
  const inputs = {};
  const sliderEls = show.sliders ? sliders.map(k => {
    const [lo, hi] = ranges[k];
    const out = h('span', { style: 'min-width:3em;text-align:right;font-variant-numeric:tabular-nums' });
    const inp = h('input', { type: 'range', min: lo, max: hi, step: (hi - lo) / 200 });
    const get = () => (k === 'x' ? st.end[0] : k === 'y' ? st.end[1] : k === 'r' ? st.r ?? cycloidThrough(...st.end).r : st.g);
    const sync = () => { inp.value = get(); out.textContent = fmt(get()); };
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      if (k === 'x') st.end[0] = v; else if (k === 'y') { st.end[1] = v; depths = fresh(st); } else st[k] = v;
      out.textContent = fmt(v);
      restart();
    });
    inputs[k] = sync;
    return h('label', { class: 'wslider' }, h('span', {}, mdInline(Lb[k])), inp, out);
  }) : [];
  const buttons = [];
  const revealBtn = cfg.guess && show.reveal ? btn(Lb.reveal, () => { revealed = true; restart(); }) : null;
  if (revealBtn) buttons.push(revealBtn);
  if (show.reset) buttons.push(btn(Lb.reset, () => { st = base(); depths = st.custom ? [...st.custom] : fresh(st); revealed = !cfg.guess; syncSliders(); restart(); }));
  if (show.presets) for (const p of cfg.presets ?? []) buttons.push(btn(p.label, () => {
    st = { ...base(), ...p, end: [...(p.end ?? base().end)], release: [...(p.release ?? base().release)] };
    depths = p.custom ? [...p.custom] : fresh(st);
    syncSliders(); restart();
  }));
  const readEl = show.readouts ? h('div', { class: 'readout' }) : null;
  const syncSliders = () => Object.values(inputs).forEach(f => f());

  // ---- state ----
  let runs = [], wheel = null;
  const tMax = () => {
    if (mode === 'wheel') return wheel.th / 2.2; // the wheel turns at a steady 2.2 rad/s
    const ends = runs.map(r => (Number.isFinite(r.m.total) ? r.m.total : r.m.T[r.m.stop])).filter(x => x > 0);
    return ends.length ? Math.max(...ends) : 1;
  };

  function setup() {
    if (mode === 'wheel') {
      const c = st.r != null ? { r: st.r, th: cfg.thetaMax ?? 2 * Math.PI } : cycloidThrough(...st.end);
      wheel = { ...c, end: cycloidPoint(c.r, c.th) };
    } else if (mode === 'release') {
      const pts = releasePoints(st.releaseCurve, st.r);
      runs = st.release.map((f, k) => ({ key: k, color: BEADS[k % BEADS.length], frac: f, m: motion(pts, st.g, releaseIndex(pts, f)) }));
    } else {
      runs = st.curves.map(c => ({ key: c, color: COLOR[c], name: Lb[c], secret: !revealed && st.hidden.includes(c),
        m: motion(curvePoints(c, st.end, { parabola: cfg.parabola, at, depths }), st.g) }));
    }
  }

  function drawStatic() {
    layers.ceil.replaceChildren(); layers.path.replaceChildren(); layers.labels.replaceChildren();
    const A = [0, 0];
    if (mode === 'wheel') {
      const { r, th, end } = wheel;
      if (show.ceiling) layers.ceil.append(line([view.x, 0], [view.x + view.w, 0], 'w-vec'));
      if (show.guide && revealed) layers.path.append(poly(range(300).map(k => cycloidPoint(r, k * th)), 'var(--muted)', 1.5, 'stroke-dasharray:4 5;stroke-opacity:.6'));
      if (show.points) layers.path.append(dot(A, 1.1 * u, 'fill:var(--ink)'), dot(end, 1.1 * u, 'fill:var(--ink)'));
      if (show.endLabels) layers.labels.append(text([-2.5 * u, -3.4 * u], Lb.start), ...(cfg.r == null ? [text([end[0] + 3 * u, end[1] + 3 * u], Lb.finish)] : []));
      return;
    }
    if (show.ceiling) layers.ceil.append(line([view.x, 0], [view.x + view.w, 0], 'w-level'));
    const B = mode === 'release' ? [Math.PI * st.r, 2 * st.r] : st.end;
    if (show.curves) {
      if (mode === 'release') layers.path.append(poly(runs[0]?.m.pts ?? releasePoints(st.releaseCurve, st.r), 'var(--ink)', 2.5, 'stroke-opacity:.7'));
      else for (const q of runs) if (!q.secret) layers.path.append(poly(q.m.pts, q.color));
    }
    if (mode === 'release') {
      if (show.finishLine) layers.ceil.append(line(up([B[0], 0]), up([B[0], B[1] + 4 * u]), 'w-level'));
      if (show.releaseMarks) for (const q of runs) layers.path.append(dot(q.m.pts[q.m.i0], 2.3 * u, `fill:none;stroke:${q.color};stroke-width:1.5px;stroke-dasharray:3 3`));
    }
    if (show.points) layers.path.append(dot(A, 1.1 * u, 'fill:var(--ink)'), dot(B, 1.1 * u, 'fill:var(--ink)'));
    if (show.endLabels) {
      layers.labels.append(text([-4 * u, -3.6 * u], Lb.start));
      layers.labels.append(text([B[0] + 3.2 * u, B[1] + (mode === 'release' ? 3.6 * u : 0)], Lb.finish));
    }
    if (show.curveLabels && mode === 'race') for (const q of runs) if (!q.secret) {
      const p = q.m.pts[Math.round(LABEL_AT[q.key] * N)];
      layers.labels.append(text([p[0], p[1] + 3.6 * u], q.name, q.color));
    }
    customHandles.forEach((c, k) => {
      const on = st.curves.includes('custom') && !(!revealed && st.hidden.includes('custom'));
      c.style.display = on ? '' : 'none';
      placeHandle(c, up([at[k] * st.end[0], depths[k]]));
    });
    releaseHandles.forEach((c, k) => {
      const q = runs[k]; // one handle per bead
      if (q) c.style.stroke = c.style.fill = q.color;
    });
  }

  function frame() {
    layers.wheel.replaceChildren(); layers.beads.replaceChildren();
    const max = tMax();
    scrub.value = Math.round(t / max * 1000);
    playBtn.disabled = scrub.disabled = !revealed;
    if (revealBtn) revealBtn.disabled = revealed;
    clock.textContent = mode === 'wheel' ? '' : `${t.toFixed(2)} s`;
    if (mode === 'wheel') return wheelFrame();
    const order = runs.filter(q => Number.isFinite(q.m.total)).map(q => q.m.total).sort((a, b) => a - b);
    // equal times (within 0.2%) share a place
    const place = q => 1 + order.filter(x => x < q.m.total * 0.998).length;
    const vmax = Math.sqrt(2 * st.g * deep);
    runs.forEach((q, k) => {
      if (q.secret) return;
      const now = stateAt(q.m, t);
      if (show.beads) layers.beads.append(dot(now.p, 1.7 * u, `fill:${q.color};stroke:var(--surface);stroke-width:1.5px`));
      const moving = !(t >= q.m.total - 1e-9);
      if (show.speed && revealed && moving && now.speed > 0.02 * vmax) {
        const len = 13 * u * now.speed / vmax;
        const a = arrow(up(now.p), up([now.p[0] + now.dir[0] * len, now.p[1] + now.dir[1] * len]), '', 2.4 * u);
        a.style.cssText = `stroke:${q.color};fill:${q.color};stroke-width:2px`;
        layers.beads.append(a);
      }
      if (releaseHandles[k]) { // only before the start: that is when a release height can be chosen
        releaseHandles[k].style.display = t === 0 ? '' : 'none';
        placeHandle(releaseHandles[k], up(now.p));
      }
    });
    if (!readEl) return;
    const rows = [];
    for (const q of runs) {
      if (!show.legend) break;
      const done = revealed && Number.isFinite(q.m.total) && t >= q.m.total - 1e-9;
      let value = '';
      if (show.times) {
        if (!revealed) value = `${Lb.time}: ?`;
        else if (!Number.isFinite(q.m.total)) value = Lb.never;
        else if (cfg.times === 'always') value = `${Lb.arrives} at ${q.m.total.toFixed(3)} s`;
        else value = done ? `${Lb.arrives} at ${q.m.total.toFixed(3)} s` : `${Math.min(t, q.m.total).toFixed(3)} s`;
      }
      const rank = show.ranking && revealed && Number.isFinite(q.m.total) && (done || cfg.times === 'always') ? ord(place(q)) : '';
      const name = q.secret ? Lb.hidden : mode === 'release' ? `${Lb.from} ${fmt(q.frac * 2 * st.r)} m` : q.name;
      rows.push(h('div', { class: 'wide', style: 'display:flex;gap:8px;align-items:baseline;font-variant-numeric:tabular-nums' },
        h('span', { style: `flex:none;width:.8em;height:.8em;border-radius:50%;background:${q.secret ? 'var(--muted)' : q.color}` }),
        h('span', { style: 'flex:1' }, mdInline(name)), h('span', {}, value),
        show.ranking ? h('span', { style: 'min-width:2.4em;text-align:right;font-weight:650' }, rank) : null));
    }
    readEl.replaceChildren(...rows);
  }

  function wheelFrame() {
    const { r, th } = wheel;
    const now = th * clamp(t / tMax(), 0, 1);
    const c = [r * now, r], p = cycloidPoint(r, now);
    const g = layers.wheel;
    if (show.trace && revealed && now > 0) g.append(poly(range(300).map(k => cycloidPoint(r, k * now)), COLOR.cycloid, 3));
    const [cx, cy] = P(...up(c));
    if (show.centre) g.append(poly([[0, r], c], 'var(--muted)', 1.5, 'stroke-dasharray:3 4'), dot(c, 0.9 * u, 'fill:var(--muted)'));
    if (show.wheel) g.append(s('circle', { cx, cy, r, style: 'fill:var(--ink);fill-opacity:.05;stroke:var(--ink);stroke-width:2px' }));
    if (show.spoke) g.append(poly([c, p], 'var(--ink)', 2));
    if (show.contact) g.append(dot([c[0], 0], 1 * u, 'fill:var(--surface);stroke:var(--ink);stroke-width:2px'));
    if (show.rimPoint) g.append(dot(p, 1.7 * u, `fill:${COLOR.cycloid};stroke:var(--surface);stroke-width:1.5px`));
    if (!readEl) return;
    readEl.replaceChildren(
      h('div', {}, `${Lb.theta}: ${(now * 180 / Math.PI).toFixed(0)}°`),
      h('div', {}, `r = ${fmt(r)} m`),
      h('div', {}, `x = ${p[0].toFixed(2)} m`),
      h('div', {}, `y (down) = ${p[1].toFixed(2)} m`));
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
    playBtn.textContent = Lb.play;
  }
  function play() {
    if (!revealed) return;
    if (t >= tMax() - 1e-9) t = 0;
    playing = true; last = 0;
    playBtn.textContent = Lb.pause;
    const step = now => {
      if (!playing || !el.isConnected) return;
      if (last) t = Math.min(tMax(), t + Math.min(0.05, (now - last) / 1000) * (mode === 'wheel' ? 1 : rate));
      last = now;
      frame();
      if (t >= tMax() - 1e-9) pause(); else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function restart() { pause(); t = 0; setup(); drawStatic(); frame(); }

  el.append(...[show.figure ? svg : null, show.play || show.scrub || show.clock ? transport : null, ...sliderEls,
    buttons.length ? h('div', { class: 'wbtns' }, buttons) : null, readEl].filter(Boolean));
  syncSliders();
  restart();
}
