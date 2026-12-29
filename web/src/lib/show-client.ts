// The browser side of the event clock: keeps this device on the server's time and tells the page when things change.
import { at, CONFIG, type Marks, type Now, type Run } from './show';

export type Reply = { now: number; marks: Marks; operator?: string; briefs?: string[]; today?: boolean; error?: string; ok?: boolean };

export function clock(run: Run, opts: { code?: () => string; paint: (s: Now, now: number) => void; online?: (ok: boolean) => void; reply?: (r: Reply) => void }) {
  const cfg = CONFIG[run];
  let m: Marks = { hold: [], go: [] }, ready = false;
  // The device's own clock can be minutes out, so time comes from the server: performance.now() + offset.
  let offset = 0, bestTrip = Infinity, sent = 0, taken = 0;
  const now = () => performance.now() + offset;
  const take = (j: Reply, t0: number, n: number) => {
    const t1 = performance.now(), trip = t1 - t0, guess = j.now - (t0 + trip / 2);
    // trust the quickest round trip; start again if we've drifted (a phone that slept)
    if (trip <= bestTrip || Math.abs(guess - offset) > 750 + trip / 2) { offset = guess; bestTrip = trip; }
    bestTrip *= 1.02;
    if (n < taken) return;   // an older answer that arrived late
    taken = n; m = j.marks; ready = true;
  };
  const call = async (init?: RequestInit) => {
    const n = ++sent, t0 = performance.now(), code = opts.code?.();
    const r = await fetch(`/api/rsvp/control?run=${run}`, { cache: 'no-store', signal: AbortSignal.timeout(6000), ...init, headers: { 'content-type': 'application/json', ...(code ? { 'x-control-code': code } : {}) } });
    const j = (await r.json().catch(() => ({}))) as Reply;
    if (j.marks) take(j, t0, n);
    return { status: r.status, j };
  };
  let timer = 0, misses = 0;
  const poll = async () => {
    clearTimeout(timer);
    try {
      const { status, j } = await call();
      if (status !== 200) throw new Error(j.error);
      misses = 0; opts.online?.(true); opts.reply?.(j);
    } catch { if (++misses >= 2) opts.online?.(false); }
    // ask often only when someone could be pressing something
    const s = at(m, now(), cfg), near = s.phase === 'warn' || s.phase === 'held' || Math.min(...[s.to, s.hourEnd].map((x) => Math.abs(x - now()))) < 4000;
    timer = window.setTimeout(poll, misses ? 1500 : near ? 700 : s.phase === 'idle' ? 2500 : 5000);
  };
  // hidden tabs stop asking, and catch up the moment they're looked at again
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else if (going) poll(); });
  let going = false;
  const frame = () => { if (ready) opts.paint(at(m, now(), cfg), now()); };
  return {
    now, state: () => at(m, now(), cfg), cfg,
    check: () => call(),
    begin() { if (going) return; going = true; poll(); frame(); setInterval(frame, 100); },
    async press(action: string, extra: Record<string, unknown> = {}) {
      const { status, j } = await call({ method: 'POST', body: JSON.stringify({ run, action, ...extra }) });
      frame(); poll();
      if (status !== 200) throw new Error(j.error || 'That didn’t go through. Try again.');
    },
  };
}

/** Keeps the screen on while the page is open (where the browser allows it) */
export function stayAwake() {
  const ask = () => { if (!document.hidden) (navigator as any).wakeLock?.request('screen').catch(() => {}); };
  ask(); document.addEventListener('visibilitychange', ask); document.addEventListener('pointerdown', ask, { once: true });
}
