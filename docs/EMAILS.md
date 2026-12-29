# Event emails

All the emails for One Vacant Seat EXB 2027 come from one template, built from the approved Figma page "✉️ EMAILS · TEMPLATE".

| # | Email | Who gets it | When |
|---|---|---|---|
| 01 | Your OTP | Anyone who taps Get code on /rsvp | Straight away |
| 02 | You're in | Participants (on a seat) | Straight after they confirm |
| 03 | You're on the guest list | Guests (watching only) | Straight after they sign up |
| 03s | You're on the livestream list | Guests who picked "Join livestream" | Straight after they sign up |
| 04a | Tomorrow (participants) | Everyone on a seat | Fri 8 Jan, 7pm Lagos |
| 04b | Tomorrow (guests) | Everyone on the guest list | Fri 8 Jan, 7pm Lagos |
| 04c | Tomorrow (livestream) | Guests watching online | Fri 8 Jan, 7pm Lagos |
| 05a | Today (participants) | Everyone on a seat | Sat 9 Jan, 7am Lagos |
| 05b | Today (guests) | Everyone on the guest list | Sat 9 Jan, 7am Lagos |
| 05c | Today (livestream) | Guests watching online | Sat 9 Jan, 7am Lagos |

Code: `web/src/lib/email/template.ts` (layout) and `web/src/lib/email/messages.ts` (the words).
Images the emails load: `web/public/email/`.

To see any email in the browser after deploy: `/api/rsvp/preview?key=<ADMIN_PASSWORD>` (pick 01 to 05c).

## Pages the emails link to

- `/cancel?t=…`: "Cancel my spot" in email 02. Asks first, then takes the person off their seat.
- `/allergies?t=…`: "Let us know" in email 04a. Answers go to the Google Sheet.
- `/unsubscribe?t=…`: the footer link. Stops all emails. For someone on a seat this also gives up their spot.
- `/api/rsvp/seat-row.png?t=…`: the live chair row in email 02. It's drawn again every time the email is opened.

`t` is a per-person code (a signature of their email). It can't be guessed and doesn't show the address.

## The livestream

`onevacantseat.com/live` is the one link to share. It shows a button for each platform, saved in `/admin` → Livestream (no deploy needed). Until there are links it says when the stream starts.
Who picked "Join livestream" is kept in the Upstash database that also counts visits (`web/src/lib/live.ts`). The `Guests` tab of the Sheet gets it as a fourth column: Livestream or In person.
Vercel previews share the live site's lists and links if they share its environment variables, so clean up after testing there.

## Team alerts and the Google Sheet

Every RSVP, guest sign-up, cancellation, allergy form and unsubscribe sends an email to the team straight away, and adds a row to the Google Sheet.
The allergy alert only says someone sent the form and links to the Sheet, so the details stay in the Sheet.

## Setup (Vercel → Project → Settings → Environment Variables)

| Variable | Needed? | What it is |
|---|---|---|
| `RESEND_API_KEY` | Already set | Resend key, Full access |
| `RESEND_FROM` | Optional | Sender, default `Vacant Seat <seat@onevacantseat.com>` |
| `TEAM_ALERT_EMAIL` | **New** | Where team alerts go. Comma-separate for several. Falls back to `RSVP_NOTIFY_TO`, then onevacantseat@gmail.com |
| `TEAM_ALERT_TEST_EMAIL` | **New** | Where alerts go while testing (comma-separated). Used on Vercel previews, or anywhere `ALERTS_TEST_MODE=1`. Subjects start with [TEST] |
| `ALERTS_TEST_MODE` | Optional | Set to `1` on the live site to send alerts to the test list while you try things out. Remove it before launch |
| `WHATSAPP_GROUP_URL` | **New** | The participants' WhatsApp group invite link (used in email 02) |
| `CRON_SECRET` | **New** | Any long random string. Vercel sends it to the scheduled sends, so nobody else can trigger them |
| `TOKEN_SECRET` | Optional | Signs the per-person links. Defaults to the Resend key. If you set it, set it before email 02 goes out and never change it |
| `SITE_URL` | Optional | Default `https://onevacantseat.com` |
| `GOOGLE_SHEET_ID` | **New** | The id in the Sheet's URL |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | **New** | `…@….iam.gserviceaccount.com` |
| `GOOGLE_PRIVATE_KEY` | **New** | The service account's private key (the whole `-----BEGIN PRIVATE KEY-----` block) |
| `ADMIN_PASSWORD` | Already set | Also opens the email preview and lets you run the sends by hand |

### Google Sheet, once

1. Make a Google Sheet with five tabs named exactly: `RSVPs`, `Guests`, `Cancellations`, `Allergies`, `Unsubscribes`.
2. In Google Cloud, make a service account, turn on the Google Sheets API, and make a JSON key for it.
3. Share the Sheet with the service account's email as an Editor.
4. Put the Sheet id, the service account email and the `private_key` from the JSON into Vercel.

If the Sheet isn't set up, everything else still works, and the allergy details go in the team email instead.

## Seats

Everyone on a seat is a contact in one Resend segment, `Seat A`. Resend's free plan only allows 3 segments, so there isn't one per seat: the contact's last name says which seat they are on (`Seat B`, `Seat C`, `Seat D`; blank means Seat A). Don't edit those last names in Resend.

To open a seat at a set time, add it to `OPENS_AT` in `web/src/lib/rsvp-seats.ts`. It opens by the clock, with no cron job. On Vercel previews those seats are already open so they can be tried early, and previews use the real list, so cancel any test sign-up. Open and Close in `/admin` work straight away for any seat. Closing only stops new sign-ups, and closing a seat before its planned time doesn't cancel the planned opening.

## Scheduled sends

`web/vercel.json` has two Vercel Cron jobs:

- `0 18 8 1 *` → `/api/rsvp/send?which=tomorrow` (18:00 UTC = 7pm Lagos, Fri 8 Jan)
- `0 6 9 1 *` → `/api/rsvp/send?which=today` (06:00 UTC = 7am Lagos, Sat 9 Jan)

On the Hobby plan, Vercel can run a job any time within that hour.
The endpoint only sends on the planned Lagos date, and it uses Resend's batch API with an idempotency key, so a repeat call won't send twice.

To check or test by hand (header `x-admin-key: <ADMIN_PASSWORD>`):

- `/api/rsvp/send?which=tomorrow&dry=1` shows how many people would get it, and sends nothing.
- `/api/rsvp/send?which=today&force=1&only=you@example.com` sends just to you. That address must be on a seat or the guest list.

Someone on a seat who is also on the guest list only gets the participant version.
