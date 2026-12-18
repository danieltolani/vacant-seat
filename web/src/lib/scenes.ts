import type { FootstepOptions } from './footsteps';
import type { NewsprintOptions } from './newsprint';
import type { RockOptions } from './rock';
import type { TerrainOptions } from './terrain';
import type { TropicsOptions } from './tropics';
import type { GateOptions } from './gate';
import type { CardsOptions } from './cards';
// One chair + grass scene, rendered differently per page. Each page picks a preset and can override any
// value: <SeatScene preset="state" overrides={{ chair: { scale: 1 } }} />. All distances are world units.
import { CLEAN_LOOK, VHS_LOOK, type CRTLook } from './crt';
import type { Groove } from './groove';

export type SceneConfig = {
  /** How the ground reads on screen: height ÷ width of the ring and grass patch (1 = circle, 0.45 = flat oval). */
  oval: number;
  /** Camera elevation in degrees (lower = more face-on). */
  tilt: number;
  /** Radius of the walkers' ring; the grass patch is sized from it. */
  radius: number;
  /** Grass edge as a multiple of `radius`. */
  patchReach: number;
  /** Grass blades on desktop / on phones. */
  blades: { desktop: number; touch: number };
  /** Grass tone: brightness multiplier (1 = colours as set in grass.ts, lower = darker). */
  grass: { brightness: number; height?: number; width?: number; newsprint?: NewsprintOptions }; // height: blade height in world units (grass.ts default 0.09)
  chair: {
    scale: number;   // chair.glb is 0.88 units tall
    x: number;       // left/right
    z: number;       // depth: negative = further back (up the screen)
    turn: number;    // degrees; the 3/4 view
    style?: 'plain' | 'newsprint'; // newsprint = VACANT-SEAT ash + hatching look (lib/newsprint.ts)
    landing?: boolean; // drop in and rock from leg to leg on page load (lib/chair-landing.ts)
    stack?: number;    // extra chairs stacked on top, each slightly, unevenly offset
    stackArtOnly?: boolean; // only show the stack in the ?art view
    /** Chairs back to back round a centre, each facing out (the Not A Vacant Seat set-up, VACANT-SEAT 2418:39035).
     *  The page's own chair is one of them; radius = centre to each chair (m); artOnly = only in the ?art view
     *  (?art=stack brings the old stack back instead). */
    ring?: { count: number; radius: number; artOnly?: boolean; turn?: number; patchReach?: number; view?: { zoom?: number; shift?: number }; persp?: { position?: [number, number, number]; rotX?: number; lens?: number };
      angles?: Record<string, { turn?: number; view?: { zoom?: number; shift?: number }; terrain?: Partial<TerrainOptions> & { tropics?: TropicsOptions }; persp?: { position?: [number, number, number]; rotX?: number; lens?: number } }>; others?: NewsprintOptions; each?: Record<number, NewsprintOptions> }; // each: per-chair plastic (1 = right of the front seat, round behind, count-1 = left); // view: camera zoom (below 1 = pulled back) + shift (negative = set-up higher up the screen, more lawn below); patchReach: grass edge (× radius) in this view; turn: the set-up's turn (deg), replaces chair.turn; the chairs don't land in this view
  };
  walkers: {
    count: number;   // 0 = none (their model and animation aren't even downloaded)
    printRecover?: number; // seconds for a footprint in the grass to grow back (default 5)
    hidden?: boolean;      // true = no body: only the footprints walking across the grass
    scale: number;   // the model is 2 units tall
    outfits: string[];
    motions: string[]; // clips the dancers play, cycled through in ring order; each one carries its own travel
    groove: Groove;    // Afrobeats bounce laid over the clip (src/lib/groove.ts); amount 0 = off
  };
  /** Framing. The view always fits `width` (in grass-patch widths, sand included); `minHeight` stops it getting
   *  too tight on wide screens; `lift` moves the scene down the frame (positive) or up (negative). */
  fit: { width: number; pad: number; minHeight: number; lift: number; height?: number; mobile?: { height?: number; lift?: number; zoom?: number; shift?: number };
    /** Persp only: put the front of the seat on a page element (CSS selector), at any screen size. seat = seat height as a share of the chair's height, front = how far forward of the chair centre (× chair scale), dy = px nudge, zoom / mobileZoom = camera zoom on desktop / phones. */
    anchor?: { selector: string; seat?: number; front?: number; dy?: number; zoom?: number; mobileZoom?: number } }; // mobile (≤ 640 px wide): ortho view height + lift, or for a persp camera zoom (1 = as set) + shift down as a share of the screen height // pad: extra world units of width; height: fixed view height (world units) — overrides the width fit
  /** Where the floating button (sound / +) attaches, in the chair's own space (× chair scale). */
  label: [number, number, number];
  /** An unseen person standing to the left: only their cast shadow shows, across the grass and onto the chair.
   *  dist = how far from the chair they stand (m, towards the light), height = their height (m),
   *  from = the direction their light comes from (x left/right, y up, z towards the camera), light = its strength. */
  /** Butterflies looping round the seat: count, wingspan (m), loop radius (m), [low, high] flight height (m), speed, wing beats/s. */
  butterflies?: { count: number; size?: number; radius?: number; height?: [number, number]; speed?: number; flap?: number;
    flies?: { centre?: [number, number]; radius?: number; height?: [number, number]; speed?: number }[] };
  /** Daisies in the grass: count, stem height (m), head size (m), nearest/furthest from the seat (m), seed to rescatter. */
  flowers?: { count: number; height?: number; size?: number; inner?: number; outer?: number; seed?: number; at?: ([number, number] | [number, number, number])[] };
  shadowFigure?: { stopAt?: number; hold?: number; blur?: number; dist: number; height: number; from?: [number, number, number]; light?: number; reach?: number; walk?: string; creep?: number;
    /** 'approach' (default): walks up to the chair and backs off. 'sit': seated on it, stands, turns, walks away and back. */
    mode?: 'approach' | 'sit'; sitHold?: number; seatHeight?: number; sitFlip?: boolean; sitAxis?: number; seatBack?: number }; // reach: metres they walk in and back out; walk: the walk clip; creep: approach speed (m/s)
  /** A hat resting on the seat: url, size, seat height as a share of the chair's height, offset from the chair (m), turn/tilt (deg). */
  /** A model far behind the seat (e.g. the Abuja City Gate): url, size (the gate is 10 units tall), position, turn (deg), outline (world units). */
  /** Name stickers wrapped onto the chair mesh (lib/chair-stickers.ts); pages fill them with dispatchEvent(new CustomEvent('seat:stickers', { detail: names })). */
  stickers?: { spots: { u: number; v: number; w?: number; from: 'front' | 'top'; turn?: number }[]; size?: number };
  /** Zuma Rock far behind the seat, built in code (lib/rock.ts): position (m), size, turn (deg), print tones; artOnly = only in ?art. */
  rock?: RockOptions & { photo?: string; x: number; y?: number; z: number; scale: number; turn?: number; artOnly?: boolean; tones?: NewsprintOptions; outline?: number };
  /** Far ground out to the horizon (lib/terrain.ts) with distance fog [near, far (m), colour]; artOnly = only in ?art. */
  terrain?: TerrainOptions & { artOnly?: boolean; fog?: [number, number, string]; tropics?: TropicsOptions };
  /** Bali Abuja's arch gate (lib/gate.ts) somewhere behind the seat; artOnly = only in ?art. */
  gate?: GateOptions & { artOnly?: boolean };
  /** PVC voter's cards on the seats and the grass (lib/cards.ts): the art page 2 sets this. */
  cards?: CardsOptions;
  backdrop?: { url: string; scale: number; x: number; y?: number; z: number; turn?: number; outline?: number };
  hat?: { url: string; scale: number; seat: number; x: number; z: number; turn?: number; tilt?: number;
    /** look: 'fedora' (straw + brown band) or 'cap' (red cap + white logo); fall: false keeps it on the seat when the chair lands */
    look?: 'fedora' | 'cap'; fall?: boolean };
  /** Footprints with no body: an unseen walker presses bare feet into the grass (see lib/footsteps.ts). */
  footsteps?: FootstepOptions | FootstepOptions[];
  /** Perspective camera copied from Blender (position in Blender metres, X/Z rotation in degrees, focal length + sensor width in mm).
   *  When set it replaces the ortho camera and `fit`. */
  persp?: { position: [number, number, number]; rotX: number; rotZ?: number; lens: number; sensor?: number };
  /** CRT / VHS post-process (src/lib/crt.ts). `look: CLEAN_LOOK` for the plain render. */
  look: CRTLook;
};

export const scenes = {
  // Home page: the original crowd circling the presidential seat.
  home: {
    oval: 0.2226,   // with tilt: grass patch 3.37 × 2.86 m, as in ras_scene.blend
    tilt: 15.2,      // 'Camera Close Wide' looks down 15.2°
    radius: 1.15,
    patchReach: 1.465,
    blades: { desktop: 200_000, touch: 100_000 },
    grass: {
      brightness: 0.75, height: 0.045, width: 0.0045, // slim blades (default width 0.008): read as a grassy texture, not individual blades
      // newsprint greens: pale paper-green tips, forest mids, hatched dark roots
      newsprint: { paper: '#A8CC7A', light: '#78AA52', mid: '#4E8A3A', dark: '#2F6A2A', ink: '#12401A', exposure: 2.3, bands: [0.18, 0.4, 0.68] }, // V10 'Meadow × pitch'; V07 'Rich lawn': paper #A9D36E, light #7DB548, mid #5A9A32, dark #3E7A22, ink #1F4A12; (grass variations board 1446:2), after VACANT-SEAT 1437:2577; meadow V01: paper #C6E28F, light #A3C96F, mid #80B44B, dark #6A9F3B, ink #3F7024, exposure 2.15; slim (Nov 23): paper #DCEBC6, light #9CC47F, mid #4C8A5C, dark #1E4D35, ink #0B2E21
    },
    chair: { scale: 0.9, x: 0, z: -0.145, turn: -28, style: 'newsprint', landing: true, stack: 3, stackArtOnly: true, ring: { count: 4, radius: 0.47, artOnly: true, turn: -12, patchReach: 3, view: { zoom: 0.72, shift: 0.16 }, // positive = scene lower, room above for graphics
      // camera lowered to about seat-back height and levelled, so the chairs rise up into the rock (2487:47642)
      persp: { position: [0.058, -2.377, 0.62], rotX: 84 },
      // ?art&angle=home: the home page's higher camera looking down 15°, framed to show the rock
      angles: {
        // the event landing page (/exb, VACANT-SEAT 2481:45675): pulled back, set-up a little higher, so the title has sky and the details have lawn
        // Dec 18: back on the art view's low, level camera (the chairs rise into the rock), and no Bali gate
        exb: { view: { zoom: 0.9, shift: -0.2 }, persp: { position: [0, -1.6, 0.7], rotX: 80 }, gate: false }, // opens close on the white chair (the RSVP card under it); scrolling pulls back to the wide art view (exb.astro)
          // the four-chair cut-out (/four-chairs, poster VACANT-SEAT 2610:60251): the set-up's own turn, camera a touch above seat height
          poster: { turn: -12, view: { zoom: 0.8, shift: 0.05 }, persp: { position: [0, -2.377, 0.86], rotX: 80 } },
        home: { view: { zoom: 0.72, shift: 0.1 },
        // palms framing (Bali Abuja planting); the cycad belt behind the seat was taken out (2492:51597): plants count 0
        terrain: { tropics: { palms: { count: 18, near: 16, far: 80, arc: 70, flank: 1, flankX: [15, 28], flankZ: [2, 22], height: [8, 14] },
          plants: { count: 0, near: 6, far: 26, arc: 80, size: [1.4, 2.6] }, rock: [6, -120, 50], rockCount: 0, clear: [[-12.5, -30, 7]] } } } },
      // the three behind in black plastic, like the poster (VACANT-SEAT 2418:39068): only the front seat stays white
      // red tried Dec 16: { paper: '#D9343E', light: '#AF0D18', mid: '#7C0911', dark: '#44050A', ink: '#1A0204', bounce: '#3A0A0A' }; left yellow: each: { 3: { paper: '#EBE694', light: '#BDB43E', mid: '#857E22', dark: '#4A4510', ink: '#1A1804', bounce: '#2E2A08' } }
      others: { paper: '#6E7370', light: '#3A403D', mid: '#232826', dark: '#121614', ink: '#000000', bounce: '#0B2A1E', exposure: 0.62 }, } }, // the three behind in black plastic; ?art: four chairs back to back (2418:39035); ?art=stack: the old stack
    // Zuma Rock in the art view (built in code, lib/rock.ts): far back, its foot hidden behind the lawn's edge
    rock: { photo: '/img/art/zuma-face.jpg', x: 6, y: -1.5, z: -120, scale: 26, turn: 0, artOnly: true,
      tones: { paper: '#E4DED6', light: '#B3ABA3', mid: '#8A827B', dark: '#625B55', ink: '#3A3431', bounce: '#5E5752', exposure: 1.25 } },
    // Bali Abuja's gate (VACANT-SEAT 2490:51591) back to the left, turned towards us
    gate: { artOnly: true, x: -12.5, z: -30, turn: 20, logo: '/img/art/bali-logo.svg' },
    // savanna from the lawn out to the horizon, trees crowding the rock's foot, fading into the haze with distance
    terrain: { artOnly: true, inner: 0.4, outer: 340, hills: 8, spread: 45, rock: [6, -120, 50], trees: 0, fog: [8, 190, '#EEF0EA'] ,
      // Bali Abuja's planting (the venue, VACANT-SEAT 2490:51593): coconut palms (the cycad belt was taken out Dec 16; add plants: { count, near, far } to bring it back)
      tropics: { palms: { count: 18, near: 14, far: 90, arc: 70, flank: 1, flankX: [15, 28], flankZ: [2, 22], height: [6, 9.5] },
        rock: [6, -120, 50], rockCount: 0, clear: [[-12.5, -30, 7]],
        // planting round Bali's gate so it sits in the garden, not alone on the lawn: cycads at the piers, tall grass built up in front
        spots: [[-15.39, -27.99, 2.2, 'cycad'], [-9.0, -30.32, 2.4, 'cycad'], [-16.72, -28.14, 1.7, 'cycad'], [-7.95, -31.23, 1.8, 'cycad'], [-14.8, -28.29, 1.1, 'tuft'], [-15.59, -28.01, 1.21, 'tuft'], [-7.51, -29.0, 1.61, 'tuft'], [-14.63, -27.39, 1.03, 'tuft'], [-15.4, -28.0, 1.04, 'tuft'], [-7.39, -28.95, 1.66, 'tuft'], [-9.21, -30.09, 1.08, 'tuft'], [-10.66, -28.8, 1.19, 'tuft'], [-8.48, -30.51, 1.42, 'tuft'], [-10.32, -29.24, 0.84, 'tuft'], [-7.28, -28.87, 1.45, 'tuft'], [-13.68, -27.15, 1.13, 'tuft'], [-7.85, -28.86, 1.34, 'tuft'], [-13.69, -27.35, 0.78, 'tuft'], [-16.15, -26.22, 1.25, 'tuft'], [-13.25, -27.27, 0.83, 'tuft'], [-10.86, -29.54, 0.9, 'tuft'], [-9.66, -29.72, 1.19, 'tuft'], [-8.22, -30.55, 1.01, 'tuft'], [-14.4, -26.98, 1.26, 'tuft'], [-14.63, -27.86, 0.94, 'tuft'], [-9.81, -28.6, 1.37, 'tuft'], [-9.36, -28.51, 0.8, 'tuft'], [-13.74, -26.98, 1.28, 'tuft'], [-12.69, -27.79, 0.99, 'tuft'], [-8.95, -29.92, 1.01, 'tuft'], [-12.93, -27.58, 0.87, 'tuft'], [-16.99, -27.42, 1.19, 'tuft'], [-9.26, -29.71, 1.05, 'tuft'], [-15.4, -25.72, 1.3, 'tuft'], [-15.1, -28.25, 0.89, 'tuft'], [-15.0, -26.81, 1.0, 'tuft'], [-16.31, -26.51, 1.23, 'tuft'], [-7.26, -30.74, 1.52, 'tuft'], [-9.33, -29.6, 1.53, 'tuft'], [-7.79, -28.9, 1.34, 'tuft']], } }, // palms only in the corners: none over the gate or in front of the rock
    // backdrop: { url: '/models/abuja-gate.glb', scale: 0.34, x: 2.8, y: -1.7, z: -9, turn: -12 }, // Abuja City Gate far behind (Dec 2) // 3 stacked chairs in the ?art view (Dec 2)
    walkers: { count: 0, /* no downloaded figures; the footprints below walk on their own */ printRecover: 18, scale: 0.62, outfits: ['#e4ad7b'], motions: ['/models/walk-think.glb'], groove: { amount: 0, bpm: 112 } },
    fit: { width: 1, pad: 0.4, minHeight: 3.6, lift: 0.46, height: 1.9, mobile: { zoom: 1.2, shift: 0.108 } }, // mobile: VACANT-SEAT 1332:1577, chair ~283 px tall from y 375 of 852 // VACANT-SEAT 1112:2508: chair ~45% of the screen, grass running off the bottom and sides
    // VACANT-SEAT 536:32 render: ras_scene.blend › 'RAS 16:9 Close' › 'Camera Close Wide'
    persp: { position: [0.058, -2.377, 1.152], rotX: 74.8, lens: 55, sensor: 72 },
    // cap taken off the seat (Nov 30); uncomment to bring it back
    // hat: { url: '/models/hat-tinubu-cap.glb', look: 'cap', fall: false, scale: 1, seat: 0.5, x: 0, z: 0.03, turn: -12 }, // Wole's red cap with the stitched logo (SIT/Apps/Blender/Scenes/SEATS_v05-20261117_DT_watercolor.blend, Style Explore → New_embroidery_WIP)
    // hat: { url: '/models/hat-fedora.glb', scale: 1, seat: 0.5, x: 0, z: 0.05, turn: 20 }, // Wole's fedora (SEATS_v03-20261124_AD_cap)
    // two unseen people walking slowly round the seat, heavy and deliberate: each foot sinks in slowly (press)
    // and the prints linger before the grass recovers
    // footprints in the grass taken out (Nov 30); uncomment to bring them back
    // footsteps: [
    //   { speed: 0.32, step: 0.62, gauge: 0.11, footLen: 0.32, press: 0.7, loop: { a: 0.95, b: 0.8 }, centre: [0, -0.145] },
    //   { speed: 0.28, step: 0.58, gauge: 0.11, footLen: 0.31, press: 0.8, loop: { a: 1.25, b: 1.0 }, centre: [0.05, -0.2], start: 0.5, reverse: true },
    // ],
    butterflies: { count: 4, size: 0.12, radius: 0.7, height: [0.15, 0.7], speed: 1, flap: 7, // blue butterflies (Nov 30)
      flies: [
        {},                                                                  // the two looping the seat, as before
        { colour: 'orange' },                                               // the monarch-style yellow-orange one
        { centre: [-0.95, -0.55], radius: 0.25, height: [0.05, 0.22], speed: 0.8 }, // low, off to the left behind the chair
        { centre: [1.15, -0.25], radius: 0.25, height: [0.05, 0.22], speed: 0.7 },  // low, out on the right
      ] },
    flowers: { count: 7, height: 0.16, size: 0.07, inner: 0.4, outer: 1.05, seed: 3,
      // exact spots (world x, z), placed from the marked-up frame VACANT-SEAT 1447:2581; none behind the headline
      at: [[0.953, 0.13], [0.189, 0.676],                        // two on the right, kept (the one by the SEATS bar removed)
           [-0.664, -0.533], [-0.125, -0.354, 0.1], [0.283, -0.172],  // left of the chair, just left of the back-left leg, under the seat, by the right leg
           [1.178, 0.452], [-0.104, 0.861]] },                   // right of ALL, bottom centre // little daisies (VACANT-SEAT 1437:2577)
    // stopAt 0.4: he creeps in only 40% of the way, stops, waits (hold, s), then backs away; blur = softness of his shadow's edge — his shadow never reaches the chair
    shadowFigure: { dist: 1.15, height: 1.75, from: [-0.6, 0.98, 1], light: 1.3, reach: 2.6, stopAt: 0.4, hold: 5, blur: 1.2 }, // someone standing off to the left: only their shadow shows
    label: [0.3, 0.95, 0],
    look: CLEAN_LOOK, // TV effect paused; VHS_LOOK turns it back on
  },
  // State seat page (/seats/state/kogi): the chair alone on a small, flat patch, centred on it
  // (OVRA Figma 630:232, the red dashed ring).
  state: {
    oval: 0.34,
    tilt: 32,
    radius: 1.15,
    patchReach: 0.87,
    blades: { desktop: 45_000, touch: 28_000 },
    grass: { brightness: 0.75, height: 0.045 },
    chair: { scale: 0.9, x: 0, z: 0, turn: -28, style: 'newsprint' },
    walkers: { count: 0, scale: 0.62, outfits: [], motions: [], groove: { amount: 0, bpm: 112 } },
    fit: { width: 1.15, pad: 0, minHeight: 2.4, lift: 0.25 },
    label: [0.3, 0.95, 0],
    look: CLEAN_LOOK, // TV effect paused; VHS_LOOK turns it back on
  },
} satisfies Record<string, SceneConfig>;

export type ScenePreset = keyof typeof scenes;
export { CLEAN_LOOK, VHS_LOOK };

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? (T[K] extends unknown[] ? T[K] : DeepPartial<T[K]>) : T[K] };
export type SceneOverrides = DeepPartial<SceneConfig>;

export function sceneConfig(preset: ScenePreset, overrides: SceneOverrides = {}): SceneConfig {
  const base: SceneConfig = structuredClone(scenes[preset]);
  for (const [k, v] of Object.entries(overrides) as [keyof SceneConfig, unknown][]) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') Object.assign(base[k] as object, v);
    else if (v !== undefined) (base as Record<string, unknown>)[k] = v;
  }
  return base;
}
