# Running the event clock

| Page | Who it's for |
|---|---|
| `/control` | The two people running the show, on their phones. Needs a code |
| `/screen` | The TV. Follows by itself. Click once for full screen |
| `/control?run=rehearse` and `/screen?run=rehearse` | The same thing 20 times faster (12 minutes in all), to practise |

These also open on `admin.onevacantseat.com` (same project, same clock). The bare address goes to the control.

## How it works

- **Start** (keep it pressed) begins the four-hour clock. It can't be paused. The real one only starts on Sat 9 Jan 2027, Lagos time.
- Every hour opens with a 7 second warning. If nobody taps **Hold**, the 45 minutes start by themselves.
- After **Hold**, keep **Start the task** pressed when you're ready. The hour doesn't move, so the interlude gets shorter by however long you held.
- A held task starts by itself 15 minutes into the hour, the last moment it can still finish in time.
- Once the 45 minutes start, nothing can pause them.
- The next challenge can be opened only during the interlude, and only to look. It starts when its hour does.
- If both people press at once, the first press counts.
- If a phone or the TV loses its connection, its clock keeps going, but Hold and Start need a connection.

The rules are in `web/src/lib/show.ts`. The server checks them again on every press (`web/src/pages/api/rsvp/control.ts`).

## Settings (Vercel → Environment Variables)

| Variable | What it is |
|---|---|
| `CONTROL_CODES` | The two operators: `Name:code,Name:code`. Codes need 8 characters or more. Until this is set, `ADMIN_PASSWORD` opens `/control` |
| `CONTROL_BRIEFS` | Optional. What happens in each challenge, four lines split by `\|`. Only people with a code see them. Don't put them in this repo, it's public |

The clock is kept in the Upstash database that also counts visits.

## If the clock was started by mistake

Open `/control?reset` and type the admin password. The old times are kept in the database under `show:old:…`.
