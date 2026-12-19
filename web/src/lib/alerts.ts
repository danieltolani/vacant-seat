// Instant email to the team for every RSVP, guest sign-up, cancellation, allergy form and unsubscribe.
// Goes to TEAM_ALERT_EMAIL (comma-separated for more than one). Falls back to RSVP_NOTIFY_TO, then onevacantseat@gmail.com.
import { env, resend } from './rsvp-otp';
import { sheetUrl } from './sheets';

export const FROM = () => env('RESEND_FROM') || 'Vacant Seat <seat@onevacantseat.com>';
const teamTo = () => (env('TEAM_ALERT_EMAIL') || env('RSVP_NOTIFY_TO') || 'onevacantseat@gmail.com').split(',').map((s) => s.trim()).filter(Boolean);

/** Never throws. */
export async function teamAlert(subject: string, lines: string[], replyTo?: string) {
  const key = env('RESEND_API_KEY');
  if (!key) return;
  const sheet = sheetUrl();
  try {
    const r = await resend('/emails', key, {
      from: FROM(), to: teamTo(), ...(replyTo ? { reply_to: replyTo } : {}),
      subject,
      text: lines.join('\n') + (sheet ? `\n\nSheet: ${sheet}` : ''),
    });
    if (!r.ok) console.error('[alert]', subject, r.status, await r.text().catch(() => ''));
  } catch (e) { console.error('[alert]', subject, (e as Error).message); }
}
