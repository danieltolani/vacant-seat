// Hand-drawn outlines: replaces an element's ruled CSS border with four pen strokes — each a little off-level,
// a little different in weight, running just past each other at the corners (like the MENU box and the ≡ lines).
// Drawn in real pixels (redrawn on resize) so wide and narrow boxes get the same wobble. Seeded, so each box is
// slightly different but stays the same on every visit.
const NS = 'http://www.w3.org/2000/svg';
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

export function handFrame(el: HTMLElement, seed = 1) {
  if (el.querySelector(':scope > .hand-frame, :scope > .hf-frame')) return;
  const cs = getComputedStyle(el);
  const ink = cs.borderTopColor && cs.borderTopWidth !== '0px' ? cs.borderTopColor : '#0d0d0d';
  if (cs.position === 'static') el.style.position = 'relative';
  el.classList.add('hf');
  el.style.setProperty('--hf-ink', ink);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'hf-frame');
  // sit on the outer (border-box) edge, not inside the border, so the fill never shows past the strokes
  const bw = parseFloat(cs.borderTopWidth) || 0;
  if (bw) { svg.style.inset = `-${bw}px`; svg.style.width = svg.style.height = `calc(100% + ${2 * bw}px)`; }
  svg.setAttribute('aria-hidden', 'true');
  el.appendChild(svg);
  const draw = () => {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const r = rand(seed * 7919 + 13), j = (a: number) => (r() - 0.5) * a;     // jitter
    const over = () => 1.2 + r() * 2.2;                                    // how far a stroke runs past the corner
    const wt = () => (1.2 + r() * 0.7).toFixed(2);
    const lines = [
      [-over(), 0.5 + j(1), w + over(), 0.5 + j(1.2)],                     // top
      [w - 0.5 + r() * 0.6, -over(), w - 0.5 + r() * 0.6, h + over()],   // right (only ever wobbles outward)
      [-over(), h - 0.5 + j(1.2), w + over(), h - 0.5 + j(1)],             // bottom
      [0.5 - r() * 0.6, h + over(), 0.5 - r() * 0.6, -over()],           // left (only ever wobbles outward)
    ];
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.replaceChildren(...lines.map(([x1, y1, x2, y2], i) => {
      const l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', x1.toFixed(2)); l.setAttribute('y1', y1.toFixed(2));
      l.setAttribute('x2', x2.toFixed(2)); l.setAttribute('y2', y2.toFixed(2));
      l.setAttribute('stroke-width', wt());
      if (i === 3 || r() < 0.3) l.setAttribute('opacity', (0.82 + r() * 0.15).toFixed(2));
      return l;
    }));
  };
  draw();
  new ResizeObserver(draw).observe(el);
}

/** Frame every element matching the selector(s); seeds follow document order. */
export function handFrames(selector: string, root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>(selector).forEach((el, i) => handFrame(el, i + 1));
}

/** CSS that goes with it (inject once). */
export const HAND_FRAME_CSS = `
.hf { border-color: transparent !important; overflow: visible !important; min-width: 0; }   /* min-width 0: still shrinks in a flex row like it did with overflow hidden */
.hf-frame { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; z-index: 2; }
.hf-frame line { stroke: var(--hf-ink, #0d0d0d); stroke-linecap: butt; }
.hf > .hn-lines { clip-path: inset(1px); }   /* hatching stays inside the drawn frame */
`;
export function injectHandFrameCSS() {
  if (document.getElementById('hf-css')) return;
  const s = document.createElement('style'); s.id = 'hf-css'; s.textContent = HAND_FRAME_CSS; document.head.appendChild(s);
}
