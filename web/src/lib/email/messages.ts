// The words of every email, matched to the approved Figma (page "✉️ EMAILS · TEMPLATE").
// Each builder returns what Resend needs: subject, html, text and headers.
import { EVENT, LINKS, SITE } from '../event';
import { renderEmail, type Btn, type Note } from './template';

export type Mail = { subject: string; html: string; text: string; headers?: Record<string, string> };

// No List-Unsubscribe headers: they mark a message as bulk/marketing, which is what pushes these into
// Gmail's Promotions tab. These are one-to-one event emails (we're far below Gmail's bulk-sender line),
// and every one still has an Unsubscribe link in its footer.
const unsubscribe = (token: string) => ({
  page: `${SITE()}/unsubscribe?t=${encodeURIComponent(token)}`,
  headers: undefined as Record<string, string> | undefined,
});

const textFooter = (unsub: string) =>
  `\n\nFight for yourself. Save Nigeria.\nVacant Seat · ${SITE()}\nWe don't back any party or candidate. You're getting this because you signed up on onevacantseat.com.\nUnsubscribe: ${unsub}`;

const calendarBtn: Btn = { label: 'Add to calendar', href: LINKS.calendar(), style: 'outline', arrow: false };
const directionsBtn: Btn = { label: 'Get directions', href: LINKS.maps, style: 'solid' };

const mapNote = (): Note => ({
  label: 'How to find us',
  place: EVENT.venueFull,
  image: { src: `${SITE()}/email/map.png`, href: LINKS.maps, width: 520, height: 190, alt: 'Map: Bali Recreational Centre, City Park' },
  text: '',
  buttons: [{ label: 'Open in Google Maps', href: LINKS.maps, style: 'outline', arrow: false }],
});

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- 01 OTP ----------

// `back` is the page they asked for the code on (/rsvp or /exb), so the button takes them back there.
export function otpEmail(code: string, expiresAt: number, back = `${SITE()}/rsvp`): Mail {
  const validTill = new Date(expiresAt)
    .toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' })
    .replace(' ', '').toLowerCase();
  const subject = `Your Vacant Seat OTP: ${code}`;
  const html = renderEmail({
    title: subject,
    preheader: `Your code is ${code}. Use it before ${validTill}.`,
    otp: { code, validTill, href: back },
    unsubscribeUrl: `${SITE()}/rsvp`,
  });
  const text = `Your OTP: ${code}\nValid till ${validTill} WAT.\n\nVerify your email: ${back}\n\nIf you didn't ask for this, you can ignore this email.\n\nVacant Seat · ${SITE()}`;
  return { subject, html, text };
}

// ---------- 02 You're in (participants) ----------

export type ParticipantInfo = { name: string; seatLabel: string; number: number; capacity: number; ticket: string; token: string };

export function youreInEmail(p: ParticipantInfo): Mail {
  const u = unsubscribe(p.token);
  const t = encodeURIComponent(p.token);
  const subject = `${p.name}, you're in for ${p.seatLabel}`;
  const onTheDay = `${cap1(NUM[p.capacity] ?? String(p.capacity))} of you are on ${p.seatLabel}. On the day, one of you sits in it. It could be you, but only if you show up.`;
  const html = renderEmail({
    title: subject,
    preheader: `You're number ${p.number} of ${p.capacity}. Join the WhatsApp group next.`,
    ticket: { title: p.ticket, line: `Participant · ${p.seatLabel}  ×  1  ×  Free`, buttons: [calendarBtn] },
    hero: {
      tag: 'Participant',
      headline: `You're in,\n${p.name}.`,
      body: `You're number ${p.number} on ${p.seatLabel}.`,
      image: { src: `${SITE()}/api/rsvp/seat-row.png?t=${t}`, width: 512, height: 44, alt: `${p.seatLabel}: you're number ${p.number}` },
    },
    notes: [
      { label: 'Get on the WhatsApp platform', text: "We'll post updates there, and any other info.", buttons: [{ label: 'Join the WhatsApp group', href: LINKS.whatsapp() }] },
      { label: 'On the day', text: onTheDay },
      { label: "Can't make it?", text: 'No worries. You can cancel your spot below.', buttons: [{ label: 'Cancel my spot', href: `${SITE()}/cancel?t=${t}`, style: 'outline', arrow: false }] },
    ],
    unsubscribeUrl: u.page,
  });
  const text = `You're in, ${p.name}.\nYou're number ${p.number} on ${p.seatLabel}.\n\nTicket: ${p.ticket}\nParticipant · ${p.seatLabel} × 1 × Free\n${EVENT.dateLine}\n${EVENT.venue}\n\nGet on the WhatsApp platform: ${LINKS.whatsapp()}\nWe'll post updates there, and any other info.\n\nOn the day: ${onTheDay}\n\nCan't make it? No worries. You can cancel your spot here: ${SITE()}/cancel?t=${t}` + textFooter(u.page);
  return { subject, html, text, headers: u.headers };
}

// ---------- 03 Guest list ----------

export type GuestInfo = { ticket: string; token: string };

export function guestListEmail(g: GuestInfo): Mail {
  const u = unsubscribe(g.token);
  const subject = "You're on the guest list";
  const html = renderEmail({
    title: subject,
    preheader: 'Saturday 9 Jan, 11am at City Park, Abuja. It\u2019s free.',
    ticket: { title: g.ticket, line: 'Guest · General entry  ×  1  ×  Free', buttons: [calendarBtn] },
    hero: { tag: 'Guest list', headline: "You're on the\nguest list." },
    notes: [mapNote(), { label: 'Tell a friend', text: 'They can sign up at onevacantseat.com' }],
    unsubscribeUrl: u.page,
  });
  const text = `You're on the guest list.\n\nTicket: ${g.ticket}\nGuest · General entry × 1 × Free\n${EVENT.dateLine}\n${EVENT.venue}\n\nHow to find us: ${EVENT.venueFull}\n${LINKS.maps}\n\nTell a friend: they can sign up at onevacantseat.com` + textFooter(u.page);
  return { subject, html, text, headers: u.headers };
}

// ---------- 04 Tomorrow ----------

export function tomorrowParticipantEmail(p: ParticipantInfo): Mail {
  const u = unsubscribe(p.token);
  const allergies = `${SITE()}/allergies?t=${encodeURIComponent(p.token)}`;
  const subject = `Tomorrow: be there by ${EVENT.participantsArrive}`;
  const body = `Please arrive by ${EVENT.participantsArrive} so we can get you set up. Show this email at the gate.`;
  const html = renderEmail({
    title: subject,
    preheader: 'Show this email at the gate.',
    ticket: { title: p.ticket, line: `Participant · ${p.seatLabel}  ×  1  ×  Free`, buttons: [directionsBtn, calendarBtn] },
    hero: { tag: 'Tomorrow', headline: `See you\ntomorrow, ${p.name}.`, body },
    notes: [{ text: 'Got any food allergies we should know about?', buttons: [{ label: 'Let us know', href: allergies }] }],
    unsubscribeUrl: u.page,
  });
  const text = `See you tomorrow, ${p.name}.\n${body}\n\nTicket: ${p.ticket}\n${EVENT.dateLine}\n${EVENT.venue}\nDirections: ${LINKS.maps}\n\nGot any food allergies we should know about? Let us know: ${allergies}` + textFooter(u.page);
  return { subject, html, text, headers: u.headers };
}

export function tomorrowGuestEmail(g: GuestInfo): Mail {
  const u = unsubscribe(g.token);
  const subject = 'See you tomorrow at City Park';
  const body = `Doors open at ${EVENT.doors}. Come any time before 6pm and show this email at the gate.`;
  const html = renderEmail({
    title: subject,
    preheader: "Doors open 11am. It's free.",
    ticket: { title: g.ticket, line: 'Guest · General entry  ×  1  ×  Free', buttons: [calendarBtn] },
    hero: { tag: 'Tomorrow', headline: 'See you\ntomorrow.', body },
    notes: [mapNote()],
    unsubscribeUrl: u.page,
  });
  const text = `See you tomorrow.\n${body}\n\nTicket: ${g.ticket}\n${EVENT.dateLine}\n\nHow to find us: ${EVENT.venueFull}\n${LINKS.maps}` + textFooter(u.page);
  return { subject, html, text, headers: u.headers };
}

// ---------- 05 Today ----------

export function todayParticipantEmail(p: ParticipantInfo): Mail {
  const u = unsubscribe(p.token);
  const subject = `Today: be there by ${EVENT.participantsArrive}`;
  const body = `Please arrive by ${EVENT.participantsArrive}. Show this email at the gate.`;
  const html = renderEmail({
    title: subject,
    preheader: 'Show this email at the gate.',
    ticket: { title: p.ticket, line: `Participant · ${p.seatLabel}  ×  1  ×  Free`, buttons: [directionsBtn, calendarBtn] },
    hero: { tag: 'Today', headline: `It's today,\n${p.name}.`, body },
    unsubscribeUrl: u.page,
  });
  const text = `It's today, ${p.name}.\n${body}\n\nTicket: ${p.ticket}\n${EVENT.venue}\nDirections: ${LINKS.maps}` + textFooter(u.page);
  return { subject, html, text, headers: u.headers };
}

export function todayGuestEmail(g: GuestInfo): Mail {
  const u = unsubscribe(g.token);
  const subject = "It's today: see you at City Park";
  const body = "We're open from 11am to 6pm. Show this email at the gate.";
  const html = renderEmail({
    title: subject,
    preheader: 'Open 11am to 6pm. Free entry.',
    ticket: { title: g.ticket, line: 'Guest · General entry  ×  1  ×  Free', buttons: [calendarBtn] },
    hero: { tag: 'Today', headline: "It's today.", body },
    notes: [mapNote()],
    unsubscribeUrl: u.page,
  });
  const text = `It's today.\n${body}\n\nTicket: ${g.ticket}\n\nHow to find us: ${EVENT.venueFull}\n${LINKS.maps}` + textFooter(u.page);
  return { subject, html, text, headers: u.headers };
}

// ---------- Livestream (guests who picked "Join livestream"): 03s, 04c, 05c ----------
// No ticket and no map: they aren't coming to the venue. Every link goes to /live, which always has the current streams.

const watchBtn: Btn = { label: 'Watch the livestream', href: LINKS.live() };
const streamCalendarBtn: Btn = { label: 'Add to calendar', href: LINKS.streamCalendar(), style: 'outline', arrow: false };

function streamEmail(g: GuestInfo, m: { subject: string; preheader: string; tag: string; headline: string; body: string; buttons: Btn[]; friend?: boolean }): Mail {
  const u = unsubscribe(g.token);
  const html = renderEmail({
    title: m.subject,
    preheader: m.preheader,
    hero: { tag: m.tag, headline: m.headline, body: m.body },
    notes: [
      { label: 'Where to watch', text: 'All our streams are on one page. If one of them has trouble, you can switch to another from there.', buttons: m.buttons },
      ...(m.friend ? [{ label: 'Tell a friend', text: 'Anyone can watch. Just send them onevacantseat.com/live' }] : []),
    ],
    unsubscribeUrl: u.page,
  });
  const text = `${m.headline.replace(/\n/g, ' ')}\n${m.body}\n\nWatch here: ${LINKS.live()}` + textFooter(u.page);
  return { subject: m.subject, html, text, headers: u.headers };
}

export const streamListEmail = (g: GuestInfo) => streamEmail(g, {
  subject: "You're on the livestream list", preheader: 'Here is where to watch on Saturday 9 January.',
  tag: 'Livestream', headline: "You're on the\nlivestream list.",
  body: "We start at 11am Nigerian time on Saturday 9 January. The link below is where you'll watch. The streams get added closer to the day, and we'll email you a reminder.",
  buttons: [{ ...watchBtn, label: 'Open the stream page' }, streamCalendarBtn], friend: true,
});

export const tomorrowStreamEmail = (g: GuestInfo) => streamEmail(g, {
  subject: "Tomorrow: we're live from 11am", preheader: 'Your link to watch is inside.',
  tag: 'Tomorrow', headline: "We're live\ntomorrow.", body: 'We start at 11am Nigerian time. Open the link below when you want to join.',
  buttons: [watchBtn, streamCalendarBtn],
});

export const todayStreamEmail = (g: GuestInfo) => streamEmail(g, {
  subject: "Today: we're live from 11am", preheader: 'Your link to watch is inside.',
  tag: 'Today', headline: "It's today.", body: 'We start at 11am Nigerian time, and you can join at any point before 6pm.',
  buttons: [watchBtn], friend: true,
});
