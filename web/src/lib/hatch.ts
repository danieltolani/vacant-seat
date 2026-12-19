// Hand-made hatching for buttons — the same strokes and pen-scratch timing as HatchNav (copied so other pages
// can use it without the whole nav). hatch(button, seed) → { play('in' | 'out' | 'sweep'), full() }.
// Needs the .hn-lines CSS (absolute, inset 0, stroke #0d0d0d).
const SVGNS = 'http://www.w3.org/2000/svg';
// Pen-scratch timing ("skrshh skrsh skrs"): each stroke is a quick flick, strokes fire in three bursts that
// get shorter, with a tiny pause between bursts, and the pen zig-zags (down, up, down…) like real hatching.
const DUR = 70;                                   // ms per stroke flick
const ease = (t: number) => 1 - (1 - t) * (1 - t); // fast start, quick settle
function rand(seed: number) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
function clip(x1: number, y1: number, x2: number, y2: number, w: number, h: number) {
  let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
  for (const [p, q] of [[-dx, x1], [dx, w - x1], [-dy, y1], [dy, h - y1]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  if (t1 - t0 < 0.02) return null;
  return [x1 + dx * t0, y1 + dy * t0, x1 + dx * t1, y1 + dy * t1];
}

type L = { el: SVGLineElement; a: number[]; b: number[]; delay: number; head: number; tail: number; h0: number; t0: number };

export function hatch(btn: HTMLElement, seed: number, opts: { total?: number; ragged?: number; seg?: number } = {}) {   // seg: break long strokes into pen-length pieces (~seg px), each nudged a little   // ragged: scatter stroke ends this many px in from the top/bottom edges (overlapping bands blend)   // total: squeeze the whole pen rhythm into this many ms (big areas)
  const w = btn.clientWidth, h = btn.clientHeight;
  const r = rand(seed);
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('class', 'hn-lines');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('aria-hidden', 'true');
  const lean = Math.tan((20 * Math.PI) / 180) * h;
  const lines: L[] = [];
  let x = -lean - 2;
  while (x < w + 2) {
    const tilt = lean * (0.85 + r() * 0.3);
    const rg = opts.ragged ?? 1.5, top = -2 + r() * rg, bot = h + 2 - r() * rg;
    let pieces = r() < 0.18 ? (() => { const cut = 0.3 + r() * 0.4, gap = 0.04 + r() * 0.06; return [[0, cut], [cut + gap, 1]]; })() : [[0, 1]];
    if (opts.seg) {   // tall areas: the pen lifts every ~seg px (random), leaving a small gap — no long ruled lines, no seams
      pieces = []; let p0 = r() * 0.02;
      while (p0 < 1) { const len = (opts.seg * (0.7 + r() * 0.6)) / h, p1 = Math.min(1, p0 + len); pieces.push([p0, p1]); p0 = p1 + (4 + r() * 10) / h; }
    }
    const weight = (0.7 + r() * 0.6).toFixed(2), op = (0.75 + r() * 0.25).toFixed(2);
    for (const [pa, pb] of pieces) {
      // each stroke runs from its top (right) end down to its bottom (left) end
      const nx = opts.seg ? (r() - 0.5) * 1.6 : 0;
      const c = clip(x + nx + tilt - tilt * pa, top + (bot - top) * pa, x + nx + tilt - tilt * pb, top + (bot - top) * pb, w, h);
      if (!c) continue;
      const el = document.createElementNS(SVGNS, 'line');
      el.setAttribute('stroke-width', weight);
      el.setAttribute('opacity', op);
      svg.appendChild(el);
      lines.push({ el, a: [c[0], c[1]], b: [c[2], c[3]], delay: Math.min(c[0], c[2]) + c[1] * 0.5, head: 0, tail: 0, h0: 0, t0: 0 });
    }
    x += 3.2 + r() * 1.8;
  }
  btn.prepend(svg);
  // order top-left → bottom-right, then schedule in three shrinking bursts with a jittery rhythm
  lines.sort((p, q) => p.delay - q.delay);
  const n = lines.length, cuts = [0, Math.round(n * 0.45), Math.round(n * 0.78), n];
  let tcur = 0;
  for (let k = 0; k < 3; k++) {
    for (let i = cuts[k]; i < cuts[k + 1]; i++) {
      const l = lines[i];
      if (i % 2 === 1) { const t = l.a; l.a = l.b; l.b = t; } // zig-zag: every other stroke goes bottom → top
      l.delay = tcur;
      tcur += 4 + r() * 4;                                      // ~4–8 ms between flicks
    }
    tcur += 28 + r() * 18;                                     // the pen lifts between bursts
  }
  if (opts.total && tcur > opts.total) { const k = opts.total / tcur; lines.forEach((l) => { l.delay *= k; }); tcur = opts.total; }
  const SWEEP = tcur;

  const draw = (l: L) => {
    const lerp = (t: number) => [l.a[0] + (l.b[0] - l.a[0]) * t, l.a[1] + (l.b[1] - l.a[1]) * t];
    const [x1, y1] = lerp(l.tail), [x2, y2] = lerp(l.head);
    l.el.setAttribute('x1', x1.toFixed(2)); l.el.setAttribute('y1', y1.toFixed(2));
    l.el.setAttribute('x2', x2.toFixed(2)); l.el.setAttribute('y2', y2.toFixed(2));
    l.el.style.display = l.head - l.tail > 0.001 ? '' : 'none';
  };
  // 'sweep': draw in and erase right behind (no hold), like a light passing over — used for the EXHIBITION nudge
  const TRAIL = 110;                                // ms the eraser runs behind the pen in a sweep
  const SLOW = 1.6;                                 // the sweep runs a bit slower than a hover
  let mode: 'in' | 'out' | 'sweep' = 'out', start = 0, raf = 0;
  const tick = (now: number) => {
    let busy = false;
    for (const l of lines) {
      const t = Math.min(1, Math.max(0, (now - start - l.delay) / DUR)), e = ease(t);
      if (mode === 'sweep') {
        const ts = (now - start) / SLOW;
        const t1 = Math.min(1, Math.max(0, (ts - l.delay) / DUR)), t2 = Math.min(1, Math.max(0, (ts - l.delay - TRAIL) / DUR));
        l.head = ease(t1); l.tail = ease(t2);
        if (t2 >= 1) { l.head = 0; l.tail = 0; } else busy = true;
      }
      else if (mode === 'in') { l.tail = 0; l.head = l.h0 + (1 - l.h0) * e; }
      else { l.tail = l.t0 + (l.head - l.t0) * e; if (l.tail >= l.head - 0.001) { l.tail = 0; l.head = 0; } }
      if (t < 1) busy = true;
      draw(l);
    }
    if (!busy && mode === 'sweep') mode = 'out';
    raf = busy ? requestAnimationFrame(tick) : 0;
  };
  const play = (m: 'in' | 'out' | 'sweep') => {
    if (m === mode) return;
    if (m === 'sweep' && mode !== 'out') return;      // never interrupt a real hover
    if (m === 'sweep') { mode = m; start = performance.now(); lines.forEach((l) => { l.head = 0; l.tail = 0; }); if (!raf) raf = requestAnimationFrame(tick); return; }
    mode = m; start = performance.now();
    for (const l of lines) {
      if (m === 'in') { if (l.tail > 0) { l.head = 0; l.tail = 0; } l.h0 = l.head; } // mid draw-out strokes restart from their top
      else l.t0 = l.tail;                                                            // draw out from the top end
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) start -= SWEEP + DUR;
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const full = () => { mode = 'in'; lines.forEach((l) => { l.head = 1; l.tail = 0; draw(l); }); };
  lines.forEach(draw);
  return { play, full };
}
