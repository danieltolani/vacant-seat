// Public launch: only the pages in PUBLIC are published (home, RSVP, exhibition), plus the api/rsvp endpoints.
// Runs before `astro build` on Vercel only (VERCEL=1), and moves every other page and API route
// out of src/pages inside the build machine, so they are never built or deployed. Your own copy is never touched
// (locally this does nothing).
import { readdirSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';

if (process.env.VERCEL !== '1') {
  console.log('[home-only] local build: all pages kept');
  process.exit(0);
}
const pages = 'src/pages', parked = '.home-only-parked';
const PUBLIC = ['index.astro', 'rsvp.astro', 'admin.astro', 'exb.astro', 'cancel.astro', 'allergies.astro', 'unsubscribe.astro', 'privacy.astro', 'live.astro', 'control.astro', 'screen.astro']; // exb: the exhibition landing page (was /exb2027)
mkdirSync(parked, { recursive: true });
for (const name of readdirSync(pages)) {
  if (PUBLIC.includes(name)) continue;
  if (name === 'api') continue;                     // handled below: only the RSVP endpoints go live
  renameSync(join(pages, name), join(parked, name));
  console.log('[home-only] not published:', name);
}
// API routes: publish api/rsvp (email code + reservation, via Resend); park every other endpoint.
const api = join(pages, 'api'), PUBLIC_API = ['rsvp'];
if (existsSync(api)) {
  mkdirSync(join(parked, 'api'), { recursive: true });
  for (const name of readdirSync(api)) {
    if (PUBLIC_API.includes(name)) continue;
    renameSync(join(api, name), join(parked, 'api', name));
    console.log('[home-only] not published: api/' + name);
  }
}
if (!existsSync(join(pages, 'index.astro'))) throw new Error('[home-only] index.astro missing');

// Files in public/: publish only what the live pages ask for. Everything else (party logos, the red cap, the
// grass-chair model, the PVC card atlas, sand paint, spare fonts and icons…) is parked too, so it can't be
// fetched by URL. When a published page starts using a new file, add it here or it will 404 on the live site.
const KEEP_PUBLIC = [
  'favicon.ico', 'favicon-192.png', 'apple-touch-icon.png', 'vacant-seat-logo.svg',   // favicon: VACANT-SEAT 2936:4003
  'email/',                                                   // images in the RSVP and reminder emails
  'fonts/CCWildWords', 'fonts/PPNikkeiJournal-Ultrabold',
  'img/arrow-up-right.svg', 'img/rsvp/lock.svg', 'img/rsvp/mailbox.webp',
  'img/art/bali-logo.svg', 'img/art/zuma-face.jpg',          // /exb: the Bali logo and the big rock's face
  'models/chair.glb', 'models/dancer.glb', 'models/walk-think.glb', 'models/hat-fedora.glb', 'models/abuja-gate.glb',
];
const pub = 'public', parkedPub = join(parked, 'public');
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]);
if (existsSync(pub)) {
  for (const file of walk(pub)) {
    const rel = file.slice(pub.length + 1).split('\\').join('/');
    if (KEEP_PUBLIC.some((k) => rel === k || rel.startsWith(k))) continue;
    const to = join(parkedPub, rel);
    mkdirSync(join(to, '..'), { recursive: true });
    renameSync(file, to);
    console.log('[home-only] not published: public/' + rel);
  }
}
