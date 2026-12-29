// Facts about the day, in one place, for the emails and the pages they link to.
import { env } from './rsvp-otp';

export const SITE = () => (env('SITE_URL') || 'https://onevacantseat.com').replace(/\/$/, '');
export const EVENT = {
  name: 'One Vacant Seat EXB 2027',
  dateShort: 'Sat 9 Jan 2027',
  dateLine: 'From 11:00am Sat 9 Jan 2027 to 6:00pm Sat 9 Jan 2027 (WAT)',
  venue: 'Bali Recreational Centre, City Park, Abuja',
  venueFull: 'Bali Recreational Centre, City Park, Wuse 2, Abuja',
  tile: { month: 'Jan', day: '09', weekday: 'Sat' },
  doors: '11:00am',
  participantsArrive: '11:00am',
  // ISO times in UTC (WAT is UTC+1)
  startUtc: '20270109T100000Z',
  endUtc: '20270109T170000Z',
};

export const LINKS = {
  maps: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Bali Recreational Centre, City Park, Wuse 2, Abuja'),
  calendar: () =>
    'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    `&text=${encodeURIComponent(EVENT.name)}` +
    `&dates=${EVENT.startUtc}/${EVENT.endUtc}` +
    `&location=${encodeURIComponent(EVENT.venueFull)}` +
    `&details=${encodeURIComponent('Show your ticket email at the gate. ' + SITE())}`,
  // people watching online: the page with every platform's link (lib/live.ts), and a calendar entry that points to it
  live: () => `${SITE()}/live`,
  streamCalendar: () =>
    'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    `&text=${encodeURIComponent(`${EVENT.name} (livestream)`)}` +
    `&dates=${EVENT.startUtc}/${EVENT.endUtc}` +
    `&location=${encodeURIComponent(`${SITE()}/live`)}` +
    `&details=${encodeURIComponent(`Watch here: ${SITE()}/live`)}`,
  whatsapp: () => env('WHATSAPP_GROUP_URL') || `${SITE()}/rsvp`,
  x: 'https://x.com/onevacantseat',
  instagram: 'https://www.instagram.com/onevacantseat/',
  mail: 'mailto:onevacantseat@gmail.com',
};
