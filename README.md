# EmpowerHer 2.0 — safety tools prototype

This replacement for the publicly inspected HTML/CSS/JavaScript app removes simulated authentication and fabricated proximity data. No backend or API keys are required.

## Run locally (Windows)
Open CMD inside this folder:
```cmd
python -m http.server 8000
```
Open http://localhost:8000. Location and service workers require HTTPS or localhost. On Vercel select Other as framework; deploy this folder as the static site root, without a build command.

## Apply to existing GitHub repository
Create a backup branch first. Extract this ZIP and copy its files into the existing project root, replacing index.html, styles.css, script.js, app.js and README.md. Existing safety.png and archive can remain. Review the diff, then commit and push using your authorized account. This package does not include your existing Git history or original image assets.

## Features and limitations
- India 112 and 181 dial links, trusted-contact call and SMS drafts. No automatic calling or messaging, dispatch integration, or delivery guarantees.
- Geolocation requests only after a click; explicit map/copy/share actions. Location is a snapshot, not live tracking.
- Local siren, with device-dependent sound.
- Trusted contacts optionally stored in browser localStorage, not encrypted or synced.
- Journey reminder while page remains open; no background tracking or guaranteed notifications.
- Official support links and external map search, not verified live nearest-station data.
- Offline shell, not offline maps or guaranteed communications. Install support varies by browser.
- Feedback link to GitHub issues; never submit private information there.
- No server authentication, admin dashboard, remote alert service, or backend database. To build those, add a properly secured backend and tested infrastructure. Never market this as a reliable emergency response system.

## Official references
- https://112.gov.in/
- https://www.mha.gov.in/emergency-response-support-system-erss/
- https://www.wcd.gov.in/offerings/women--helpline--scheme
- https://cybercrime.gov.in/
- https://nalsa.gov.in/

## Test safely
Use simulated locations and dummy contacts. Do not dial real emergency services to test the application. Test permissions denied, location timeout, offline shell, mobile SMS composer, accessibility, and device alarm volume. Confirm actual device behavior before public release.
