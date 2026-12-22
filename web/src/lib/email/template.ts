// One template for every Vacant Seat email (Figma: "✉️ EMAILS · TEMPLATE", page 2819:2).
// Ticker, logo, optional ticket, hero, notes, green footer. Tables and inline styles so Gmail, Apple Mail
// and Outlook all show the same thing. Fonts load from Google Fonts where the app allows it, with fallbacks.
import { EVENT, LINKS, SITE } from '../event';

export const C = {
  ink: '#071817', navy: '#0e102f', paper: '#f2f2f0', paper2: '#f4f3ef', white: '#ffffff',
  cyan: '#00eaff', orange: '#ed6e0f', green: '#013b22', cream: '#ebe694', outer: '#d9d8d3',
};
const F = {
  head: "'Hanken Grotesk','Arial Black',Arial,Helvetica,sans-serif",
  body: "Inter,'Helvetica Neue',Helvetica,Arial,sans-serif",
  mono: "'Geist Mono','SFMono-Regular',Menlo,Consolas,monospace",
};

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const img = (file: string) => `${SITE()}/email/${file}`;

// ---------- small parts ----------

export type Btn = { label: string; href: string; style?: 'solid' | 'outline'; arrow?: boolean };

export function button({ label, href, style = 'solid', arrow }: Btn) {
  const solid = style === 'solid';
  const showArrow = arrow ?? solid;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn"><tr>
<td bgcolor="${solid ? C.ink : C.paper}" style="border-radius:2px;${solid ? '' : `border:1px solid ${C.ink};`}">
<a href="${esc(href)}" target="_blank" style="display:inline-block;padding:14px 20px;font-family:${F.body};font-size:14px;line-height:17px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${solid ? C.paper2 : C.ink};text-decoration:none;border-radius:2px;">${esc(label)}${showArrow ? '&nbsp;&nbsp;&#8599;' : ''}</a>
</td></tr></table>`;
}

function buttons(list: Btn[]) {
  if (!list.length) return '';
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="stack"><tr>${list
    .map((b, i) => `<td class="stack-cell" style="padding:${i ? '0 0 0 10px' : '0'};">${button(b)}</td>`)
    .join('')}</tr></table>`;
}

function tag(label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td bgcolor="${C.cyan}" background="${img('hatch-cyan.png')}" style="background-color:${C.cyan};background-image:url('${img('hatch-cyan.png')}');background-size:8px 8px;border:1px solid ${C.navy};border-radius:2px;padding:6px 10px;font-family:${F.mono};font-size:11px;line-height:14px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:${C.navy};">
<span style="background-color:${C.cyan};padding:0 2px;">${esc(label)}</span></td></tr></table>`;
}

// ---------- ticket ----------

export type Ticket = {
  title: string;               // "A07-TUNDE" or "G0142"
  line: string;                // "Participant · Seat A  ×  1  ×  Free"
  buttons: Btn[];
};

function ticket(t: Ticket) {
  return `<tr><td class="px" style="padding:0 44px 40px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
<tr><td bgcolor="${C.white}" style="background-color:${C.white};border:1.5px solid ${C.ink};border-right:5px solid ${C.ink};border-bottom:5px solid ${C.ink};border-radius:3px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td bgcolor="${C.cyan}" background="${img('hatch-cyan.png')}" style="background-color:${C.cyan};background-image:url('${img('hatch-cyan.png')}');background-size:8px 8px;padding:10px 16px;border-bottom:1.5px solid ${C.ink};">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="font-family:${F.mono};font-size:11px;line-height:14px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.navy};"><span style="background-color:${C.cyan};">Your ticket</span></td>
        <td align="right" style="font-family:${F.mono};font-size:11px;line-height:14px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.navy};"><span style="background-color:${C.cyan};">Admit one</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:22px 24px 20px 24px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="72" valign="top" class="date-cell" style="width:72px;">
          <table role="presentation" width="72" cellpadding="0" cellspacing="0" border="0"><tr>
            <td align="center" bgcolor="${C.paper2}" style="background-color:${C.paper2};border:1.5px solid ${C.ink};border-radius:3px;padding:8px 0;">
              <div style="font-family:${F.mono};font-size:10px;line-height:13px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.orange};">${EVENT.tile.month}</div>
              <div style="font-family:${F.head};font-size:34px;line-height:36px;font-weight:900;letter-spacing:-0.02em;color:${C.ink};">${EVENT.tile.day}</div>
              <div style="font-family:${F.mono};font-size:10px;line-height:13px;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;color:#6a7473;">${EVENT.tile.weekday}</div>
            </td></tr></table>
        </td>
        <td width="18" style="width:18px;font-size:0;line-height:0;">&nbsp;</td>
        <td valign="top">
          <div class="tk-title" style="font-family:${F.head};font-size:26px;line-height:29px;font-weight:900;letter-spacing:-0.01em;text-transform:uppercase;color:${C.ink};">${esc(t.title)}</div>
          <div style="padding-top:8px;font-family:${F.body};font-size:16px;line-height:24px;font-weight:500;color:${C.ink};">${esc(t.line).replace(/ {2}/g, '&nbsp; ')}</div>
          <div style="padding-top:8px;font-family:${F.body};font-size:16px;line-height:24px;font-weight:500;color:${C.ink};">${esc(EVENT.dateLine)}</div>
          <div style="padding-top:8px;font-family:${F.body};font-size:14px;line-height:21px;font-weight:500;color:#5a6463;">${esc(EVENT.venue)}</div>
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:0 14px;"><div style="border-top:1.5px dashed #8e9493;font-size:0;line-height:0;height:0;">&nbsp;</div></td></tr>
    <tr><td style="padding:18px 24px 20px 24px;">
      <div style="font-family:${F.mono};font-size:11px;line-height:14px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${C.ink};padding-bottom:14px;">One Vacant Seat - EXB 2027</div>
      ${buttons(t.buttons)}
    </td></tr>
  </table>
</td></tr></table>
</td></tr>`;
}

// ---------- OTP card (email 01) ----------

export type Otp = { code: string; validTill: string; href: string };

function otpCard(o: Otp) {
  const digits = o.code.split('').map((d, i) => `<td style="padding:0 ${i < o.code.length - 1 ? 10 : 0}px 0 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="digit" width="66" height="74" align="center" valign="middle" bgcolor="${C.paper2}" style="width:66px;height:74px;background-color:${C.paper2};border:1.5px solid ${C.ink};border-radius:3px;font-family:${F.mono};font-size:40px;line-height:52px;font-weight:600;color:${C.ink};">${esc(d)}</td></tr></table></td>`).join('');
  return `<tr><td class="px" style="padding:0 44px 40px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
<tr><td bgcolor="${C.white}" style="background-color:${C.white};border:1.5px solid ${C.ink};border-right:5px solid ${C.ink};border-bottom:5px solid ${C.ink};border-radius:3px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td bgcolor="${C.cyan}" background="${img('hatch-cyan.png')}" style="background-color:${C.cyan};background-image:url('${img('hatch-cyan.png')}');background-size:8px 8px;padding:10px 16px;border-bottom:1.5px solid ${C.ink};">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="font-family:${F.mono};font-size:11px;line-height:14px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.navy};"><span style="background-color:${C.cyan};">Your OTP</span></td>
        <td align="right" style="font-family:${F.mono};font-size:11px;line-height:14px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.navy};"><span style="background-color:${C.cyan};">Valid till ${esc(o.validTill)} WAT</span></td>
      </tr></table>
    </td></tr>
    <tr><td align="center" style="padding:24px 16px 14px 16px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${digits}</tr></table></td></tr>
    <tr><td align="center" style="padding:0 16px 18px 16px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>
      <td valign="middle" style="font-family:${F.mono};font-size:18px;line-height:22px;font-weight:600;letter-spacing:0.12em;color:${C.ink};-webkit-user-select:all;user-select:all;">${esc(o.code)}</td>
      <td valign="middle" style="padding-left:8px;"><img src="${img('icon-copy.png')}" width="18" height="18" alt="Copy" style="display:block;width:18px;height:18px;border:0;"></td>
    </tr></table></td></tr>
    <tr><td align="center" style="padding:0 16px 22px 16px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td>${button({ label: 'Verify your email', href: o.href })}</td></tr></table></td></tr>
  </table>
</td></tr></table>
</td></tr>`;
}

// ---------- hero, notes, footer ----------

export type Hero = { tag: string; headline: string; body?: string; image?: { src: string; width: number; height: number; alt: string } };

function hero(h: Hero) {
  const lines = h.headline.split('\n').map(esc).join('<br>');
  return `<tr><td class="px" style="padding:4px 40px 32px 40px;">
  ${tag(h.tag)}
  <div class="h1" style="padding-top:16px;font-family:${F.head};font-size:56px;line-height:50px;font-weight:900;letter-spacing:-0.02em;text-transform:uppercase;color:${C.ink};">${lines}</div>
  ${h.body ? `<div style="padding-top:16px;font-family:${F.body};font-size:16px;line-height:25px;font-weight:500;color:#2a3534;">${esc(h.body)}</div>` : ''}
  ${h.image ? `<div style="padding-top:16px;"><img src="${esc(h.image.src)}" width="${h.image.width}" height="${h.image.height}" alt="${esc(h.image.alt)}" class="fluid" style="display:block;width:${h.image.width}px;max-width:100%;height:auto;border:0;"></div>` : ''}
</td></tr>`;
}

export type Note = { label?: string; text: string; image?: { src: string; href?: string; width: number; height: number; alt: string }; place?: string; buttons?: Btn[] };

function notes(list: Note[]) {
  if (!list.length) return '';
  let n = 0;
  const one = (x: Note, i: number) => {
    const label = x.label ? `${String(++n).padStart(2, '0')}&nbsp;&nbsp;&nbsp;${esc(x.label)}` : '';
    const im = x.image
      ? `<div style="padding-top:12px;">${x.image.href ? `<a href="${esc(x.image.href)}" target="_blank">` : ''}<img src="${esc(x.image.src)}" width="${x.image.width}" height="${x.image.height}" alt="${esc(x.image.alt)}" class="fluid" style="display:block;width:${x.image.width}px;max-width:100%;height:auto;border:1.5px solid ${C.ink};border-radius:3px;">${x.image.href ? '</a>' : ''}</div>`
      : '';
    return `<tr><td style="padding-top:${i ? 28 : 0}px;">
  <div style="height:2px;background-color:${C.ink};font-size:0;line-height:0;">&nbsp;</div>
  ${label ? `<div style="padding-top:12px;font-family:${F.mono};font-size:11px;line-height:14px;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;color:${C.ink};">${label}</div>` : ''}
  ${x.place ? `<div style="padding-top:12px;font-family:${F.body};font-size:15px;line-height:23px;font-weight:500;color:#2a3534;">${esc(x.place)}</div>` : ''}
  ${im}
  ${x.text ? `<div style="padding-top:12px;font-family:${F.body};font-size:15px;line-height:23px;font-weight:500;color:#2a3534;">${esc(x.text)}</div>` : ''}
  ${x.buttons?.length ? `<div style="padding-top:12px;">${buttons(x.buttons)}</div>` : ''}
</td></tr>`;
  };
  return `<tr><td class="px" style="padding:0 40px 44px 40px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${list.map(one).join('')}</table></td></tr>`;
}

function footer(unsubscribeUrl: string) {
  const icon = (file: string, href: string, alt: string) =>
    `<td style="padding-right:10px;"><a href="${esc(href)}" target="_blank"><img src="${img(file)}" width="40" height="40" alt="${alt}" style="display:block;width:40px;height:40px;border:0;"></a></td>`;
  return `<tr><td bgcolor="${C.green}" class="px" style="background-color:${C.green};padding:44px 40px 40px 40px;">
  <div class="h2" style="font-family:${F.head};font-size:34px;line-height:31px;font-weight:900;letter-spacing:-0.02em;text-transform:uppercase;color:${C.cream};">Fight for yourself.<br>Save Nigeria.</div>
  <div style="height:28px;font-size:0;line-height:0;">&nbsp;</div>
  <div style="height:1px;background-color:#3a6340;font-size:0;line-height:0;">&nbsp;</div>
  <div style="height:28px;font-size:0;line-height:0;">&nbsp;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td valign="bottom"><a href="${SITE()}" target="_blank"><img src="${img('logo-cream.png')}" width="104" height="53" alt="Vacant Seat" style="display:block;width:104px;height:53px;border:0;"></a></td>
    <td valign="bottom" align="right"><img src="${img('footer-tiles.png')}" width="132" height="30" alt="" style="display:block;width:132px;height:30px;border:0;"></td>
  </tr></table>
  <div style="height:28px;font-size:0;line-height:0;">&nbsp;</div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
    ${icon('icon-web.png', SITE(), 'Website')}${icon('icon-x.png', LINKS.x, 'X')}${icon('icon-ig.png', LINKS.instagram, 'Instagram')}${icon('icon-mail.png', LINKS.mail, 'Email')}
  </tr></table>
  <div style="height:28px;font-size:0;line-height:0;">&nbsp;</div>
  <div style="font-family:${F.body};font-size:12px;line-height:19px;font-weight:500;color:#a9ab78;">We don't back any party or candidate. You're getting this because you signed up on onevacantseat.com.</div>
  <div style="padding-top:12px;font-family:${F.body};font-size:12px;line-height:15px;font-weight:500;"><a href="${esc(unsubscribeUrl)}" target="_blank" style="color:${C.cream};text-decoration:underline;">Unsubscribe</a></div>
</td></tr>`;
}

// ---------- the whole email ----------

export type EmailParts = {
  title: string;               // <title>, also used as the subject if none given
  preheader: string;
  ticket?: Ticket;
  otp?: Otp;
  hero?: Hero;
  notes?: Note[];
  unsubscribeUrl: string;
};

export function renderEmail(p: EmailParts) {
  const tickerItem = ['onevacantseat.com', EVENT.dateShort, 'Bali, City Park, Abuja', 'Free entry'].map(esc).join('&nbsp;&nbsp;&#9679;&nbsp;&nbsp;');
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${esc(p.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@900&family=Inter:wght@500;700&family=Geist+Mono:wght@500;600&display=swap" rel="stylesheet">
<style>
  body{margin:0;padding:0;-webkit-text-size-adjust:100%;}
  table{border-collapse:collapse;}
  img{-ms-interpolation-mode:bicubic;}
  a{color:${C.ink};}
  @media (max-width:620px){
    .wrap{width:100%!important;}
    .ticker{width:343px!important;max-width:343px!important;}
    .outer{padding:0!important;}
    .px{padding-left:24px!important;padding-right:24px!important;}
    .h1{font-size:40px!important;line-height:36px!important;}
    .h2{font-size:30px!important;line-height:28px!important;}
    .tk-title{font-size:21px!important;line-height:24px!important;}
    .stack,.stack>tbody,.stack>tbody>tr{display:block!important;width:100%!important;}
    .stack-cell{display:block!important;width:100%!important;padding:0 0 10px 0!important;}
    .btn{width:100%!important;}
    .btn a{display:block!important;text-align:center!important;}
    .fluid{width:100%!important;height:auto!important;}
    .digit{width:40px!important;height:56px!important;font-size:28px!important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${C.outer};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(p.preheader)}${'&#8204;&nbsp;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.outer}" style="background-color:${C.outer};">
<tr><td align="center" class="outer" style="padding:24px 0;">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.paper}" style="width:600px;max-width:600px;background-color:${C.paper};">
  <tr><td bgcolor="${C.cyan}" style="background-color:${C.cyan};padding:8px 16px;font-family:${F.mono};font-size:11px;line-height:14px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.navy};"><div class="ticker" style="width:568px;max-width:568px;white-space:nowrap;overflow:hidden;">${tickerItem}&nbsp;&nbsp;&#9679;&nbsp;&nbsp;${tickerItem}</div></td></tr>
  <tr><td class="px" style="padding:28px 40px 24px 40px;"><a href="${SITE()}" target="_blank"><img src="${img('logo-ink.png')}" width="72" height="37" alt="Vacant Seat" style="display:block;width:72px;height:37px;border:0;"></a></td></tr>
  ${p.otp ? otpCard(p.otp) : ''}
  ${p.ticket ? ticket(p.ticket) : ''}
  ${p.hero ? hero(p.hero) : ''}
  ${notes(p.notes ?? [])}
  ${footer(p.unsubscribeUrl)}
</table>
</td></tr></table>
</body></html>`;
}
