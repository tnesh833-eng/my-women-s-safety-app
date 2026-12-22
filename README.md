# EmpowerHer — Women's Safety Tools

EmpowerHer is a static women's safety web app prototype for India. It provides quick access to emergency numbers, location sharing, trusted contacts, a local journey check-in reminder, and an optional AI safety assistant.

## Features

- **Emergency actions:** Quick-call links for 112 (India emergency) and 181 (women's helpline). Calls open the device dialer — the website does not place calls.
- **Local safety alarm:** Plays a sound on the user's device only (no notifications are sent).
- **Location sharing:** Captures a one-time location snapshot (with permission) and creates a Google Maps link the user can copy/share manually.
- **Trusted contacts:** Saved locally in the browser (optional `localStorage`) for fast call/SOS message drafts.
- **Journey check-in reminder:** Local timer reminder while the page remains open (no background tracking/alerts).
- **AI safety assistant:** Chat UI backed by a Vercel server-side API route (`/api/gemini`) that calls Gemini. The API key is never exposed to the browser.
- **Verified resources:** Links to official support resources.

## Important limitations

- This is **not** an emergency dispatch service and does not monitor users.
- No automatic calling, messaging, or alert delivery.
- Location is a snapshot, not live tracking.
- Journey reminder works only while the page is open.
- Trusted contacts stored in browser storage are not encrypted or synced.
- The AI assistant is informational only and may be wrong; it is not a substitute for police, lawyers, or medical professionals.

## Gemini AI (Vercel server-side)

The assistant uses a server-side Vercel function at `api/gemini.js`.

Set these **Vercel Project Environment Variables** (server-side):

- `GEMINI_API_KEY` — your Gemini API key (secret)
- `GEMINI_MODEL` — optional; defaults to `gemini-3.5-flash-lite`

Recommended default model: `gemini-3.5-flash-lite` (configured as the default in code). You can override with any compatible Gemini model available to your key.

**Security:** Never put the API key in frontend code, GitHub, logs, or chat.

## Run locally (static UI)

The static UI can be served locally, but the `/api/gemini` endpoint requires a Vercel-compatible server/runtime.

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

For local API testing with Vercel:

```bash
vercel dev
```

## Deploy (Vercel)

- Framework preset: **Other**
- Root directory: repository root
- Build command: none
- Output directory: none (static)

The `api/` folder is deployed as Vercel serverless functions.

## Image asset note

The hero/support image file is `safety.png` (referenced by `index.html`, `sw.js`, and social meta tags). Keep this filename consistent to avoid broken image references.

## Test safely

- Use simulated locations and dummy contacts.
- Do **not** dial real emergency services to test.
- Test location permission denied/timeout, mobile layout, offline shell, and assistant error/loading states.
- Verify the live deployment after setting Vercel environment variables.

## Official references

- https://112.gov.in/
- https://www.mha.gov.in/en/women-safety-division
- https://www.wcd.gov.in/offerings/women--helpline--scheme
- https://cybercrime.gov.in/
- https://nalsa.gov.in/
