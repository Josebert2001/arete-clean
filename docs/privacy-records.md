# Privacy records

What personal data Areté holds, why, who receives it and when it goes. Nigeria's
Data Protection Act 2023 (NDPA) and its 2025 directive (GAID) expect a controller
to be able to show this. It is a working record, not legal advice.

Keep this file, section 4 of the privacy policy and
`supabase/migrations/20261222100000_retention_cleanup.sql` saying the same thing.
This repository is public: never write names, registration certificates, incident
details or student counts here.

## What is held and for how long

The owner approved these periods on 22 December 2026. Deletion runs only once it is
scheduled (last section); `SELECT * FROM cron.job;` shows whether it is.

| Data | Why | Deleted |
|---|---|---|
| Account: name, email, level, department, optional reg number | Sign-in, course list, class rosters | When the student deletes the account |
| Progress, quiz scores, reading marks | Sync across devices, study advice | With the account |
| Course registers and attendance | Class attendance for the session | 6 months after the academic session ends (31 December of its second year) |
| Check-in coordinates (location-checked classes only) | Refuse check-ins from outside the class | Coordinates cleared after 30 days; the attendance mark stays |
| Attendance change log | Show who changed a mark | With its course register |
| Device hash | One device per student | Class copy with the register; account copy with the account |
| Tutorial class activity and messages | The tutor's live board | 6 months after the class closes, or after 1 year unused |
| Feedback | Improve the app | 1 year |
| Reports about uploaded files | Moderation | 6 months after being resolved |
| Lecturer invites never used | Give a lecturer access | 6 months after expiry |
| Usage counters | Fair-use limits | 7 days after they expire |
| Uploaded course files | Shared study material | When the uploader deletes the file or the account |
| Payments | Proof of purchase | Link to the student removed with the account; amount and dates kept for accounts |

Not covered by automatic deletion: accounts nobody has used for years. Deleting
someone's account needs a warning email first, which the app cannot send yet.
Database backups keep deleted rows until the backup itself expires, so backups
need an end date too.

## Who receives it

| Service | Receives | Terms to keep on file |
|---|---|---|
| Supabase | Everything above | Data processing agreement |
| Vercel | Requests in transit, short server logs | Data processing agreement |
| Google Gemini | AI questions, pasted code, note text, photos and scans for text reading | [Gemini API terms](https://ai.google.dev/gemini-api/terms) |
| Groq | AI questions, pasted code, highlighted text | [Services agreement](https://console.groq.com/docs/legal/services-agreement) |
| OpenRouter | The same, only when the others fail | [Privacy](https://openrouter.ai/privacy) |
| JDoodle | Code run in the playground | [Privacy](https://www.jdoodle.com/privacy-policy) |
| Brevo | Email address, for sign-in codes | Data processing agreement |
| Paystack | Email address and payment details | [Privacy](https://paystack.com/privacy) |
| Sentry | Error reports, when switched on | Data processing agreement |

These services run outside Nigeria, so sections 41 to 43 of the Act on transfers
abroad apply.

## AI providers

- The tutor prompt carries level and department, never a name, email or reg number.
- `api/_lib/redact.js` replaces the student's own details in what they type.
- On Gemini's free tier Google may use the content to improve its products and
  people may read it; the terms say not to submit personal information. A key
  from a project with billing turned on is not used that way.
- Groq does not train on inputs. Zero Data Retention is a switch under Data
  Controls in its console.
- OpenRouter is told to skip providers that store or train on prompts.

## Switching deletion on

1. Apply `20261222100000_retention_cleanup.sql`. It deletes nothing.
2. Make sure a backup exists that you can restore.
3. Run `SELECT * FROM public.apply_arete_retention();` and read the counts.
4. Run the two statements under "TO SWITCH ON" at the end of the file. Do it the
   day the matching privacy policy goes live, since the policy says this runs.
5. After a day, `SELECT * FROM public.retention_runs ORDER BY ran_at DESC LIMIT 5;`
   shows what each run removed.

## If data leaks

The incident plan is kept privately by the owner. It covers the notice to the
Nigeria Data Protection Commission, due within 72 hours of learning of a breach.
