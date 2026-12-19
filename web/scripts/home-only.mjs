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
const PUBLIC = ['index.astro', 'rsvp.astro', 'admin.astro', 'exb.astro', 'cancel.astro', 'allergies.astro', 'unsubscribe.astro', 'privacy.astro']; // exb: the exhibition landing page (was /exb2027)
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
