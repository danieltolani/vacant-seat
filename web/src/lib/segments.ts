// Red seven-segment digits, drawn as SVG to match the countdown in Figma (no font file needed).
const NS = 'http://www.w3.org/2000/svg';
const W = 38, H = 66, T = 7.6, G = 0.9;
const poly: Record<string, string> = {
  a: `${G + 1},0 ${W - G - 1},0 ${W - T},${T} ${T},${T}`,
  d: `${T},${H - T} ${W - T},${H - T} ${W - G - 1},${H} ${G + 1},${H}`,
  g: `${T - 2},${H / 2} ${T + 2},${H / 2 - T / 2} ${W - T - 2},${H / 2 - T / 2} ${W - T + 2},${H / 2} ${W - T - 2},${H / 2 + T / 2} ${T + 2},${H / 2 + T / 2}`,
  f: `0,${G + 1} ${T - G},${T + G} ${T - G},${H / 2 - T / 2 - G} ${T / 2 - 1},${H / 2 - G} 0,${H / 2 - 3}`,
  e: `0,${H / 2 + 3} ${T / 2 - 1},${H / 2 + G} ${T - G},${H / 2 + T / 2 + G} ${T - G},${H - T - G} 0,${H - G - 1}`,
  b: `${W},${G + 1} ${W - T + G},${T + G} ${W - T + G},${H / 2 - T / 2 - G} ${W - T / 2 + 1},${H / 2 - G} ${W},${H / 2 - 3}`,
  c: `${W},${H / 2 + 3} ${W - T / 2 + 1},${H / 2 + G} ${W - T + G},${H / 2 + T / 2 + G} ${W - T + G},${H - T - G} ${W},${H - G - 1}`,
};
const ON = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];

/** segments(el) → set('00:30:42'). Screen readers get the text, on the element's aria-label. */
export function segments(el: HTMLElement) {
  let shown = '', shape = '', digits: Record<string, SVGElement>[] = [];
  const build = (text: string) => {
    const svg = document.createElementNS(NS, 'svg'); digits = [];
    let x = 0;
    for (const ch of text) {
      if (ch === ':') {
        for (const y of [H * 0.27, H * 0.66]) { const r = document.createElementNS(NS, 'rect'); r.setAttribute('x', String(x)); r.setAttribute('y', y.toFixed(1)); r.setAttribute('width', '7.4'); r.setAttribute('height', '7'); svg.append(r); }
        x += 12; continue;
      }
      const g = document.createElementNS(NS, 'g'); g.setAttribute('transform', `translate(${x} 0)`);
      const d: Record<string, SVGElement> = {};
      for (const k in poly) { const p = document.createElementNS(NS, 'polygon'); p.setAttribute('points', poly[k]); g.append(p); d[k] = p; }
      svg.append(g); digits.push(d); x += W + 4.5;
    }
    svg.setAttribute('viewBox', `0 0 ${x - 4.5} ${H}`); svg.setAttribute('aria-hidden', 'true');
    el.replaceChildren(svg);
  };
  return (text: string) => {
    if (text === shown) return;
    const s = text.replace(/\d/g, '0'); if (s !== shape) { shape = s; build(text); }
    shown = text; el.setAttribute('aria-label', text);
    [...text].filter((c) => c !== ':').forEach((c, i) => { for (const k in digits[i]) digits[i][k].style.opacity = ON[+c].includes(k) ? '1' : '0'; });
  };
}
