// Instant email to the team for every RSVP, guest sign-up, cancellation, allergy form and unsubscribe.
// Live site: goes to TEAM_ALERT_EMAIL (comma-separated for more than one); falls back to RSVP_NOTIFY_TO, then onevacantseat@gmail.com.
// Tests: on a Vercel preview (VERCEL_ENV is not "production") or with ALERTS_TEST_MODE=1, it goes to TEAM_ALERT_TEST_EMAIL instead,
// so test sign-ups never reach the team inbox.
import { env, resend } from './rsvp-otp';
import { sheetUrl } from './sheets';

export const FROM = () => env('RESEND_FROM') || 'Vacant Seat <seat@onevacantseat.com>';
export const testMode = () => env('ALERTS_TEST_MODE') === '1' || (!!env('VERCEL_ENV') && env('VERCEL_ENV') !== 'production');
const list = (v?: string) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const teamTo = () => {
  if (testMode() && list(env('TEAM_ALERT_TEST_EMAIL')).length) return list(env('TEAM_ALERT_TEST_EMAIL'));
  return list(env('TEAM_ALERT_EMAIL') || env('RSVP_NOTIFY_TO') || 'onevacantseat@gmail.com');
};

/** Never throws. */
export async function teamAlert(subject: string, lines: string[], replyTo?: string) {
  const key = env('RESEND_API_KEY');
  if (!key) return;
  const sheet = sheetUrl();
  try {
    const r = await resend('/emails', key, {
      from: FROM(), to: teamTo(), ...(replyTo ? { reply_to: replyTo } : {}),
      subject: (testMode() ? '[TEST] ' : '') + subject,
      text: lines.join('\n') + (sheet ? `\n\nSheet: ${sheet}` : ''),
    });
    if (!r.ok) console.error('[alert]', subject, r.status, await r.text().catch(() => ''));
  } catch (e) { console.error('[alert]', subject, (e as Error).message); }
}
