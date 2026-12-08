# Thealight website

A redesigned, animated theatre website with a full admin panel.
No database, no `npm install`: it only needs **Node.js 18 or newer**.

## Run it

```bash
node server.js
```

- Website: http://localhost:3000
- Admin panel: http://localhost:3000/admin/

**First login:** ID `admin`, password `thealight@2026`.
The panel **forces you to set a new password on first login** and won't let you edit anything until you do.
(To pick your own before the first run: `ADMIN_ID=me ADMIN_PASS=MySecret123 node server.js`.)

Other options: `PORT=8080 node server.js`. Behind HTTPS, the session cookie is marked Secure automatically
(when your proxy sends `X-Forwarded-Proto: https`, or set `SECURE_COOKIE=1`).

## What you can manage from the admin panel

| Section | What it controls |
|---|---|
| Dashboard | Counts, quick actions, latest messages, default-password warning |
| Events | News & Events section: date, venue, image, time slots, "Book now" button |
| Event ribbon | The scrolling red strip at the top of every page |
| News | News posts with cover image and full story |
| Productions | Posters, trailer link, booking link, and a **Cast** and **Crew** section (name, role, round photo for each person) |
| Workshops | Cards on the home page |
| Gallery | Albums of photos and YouTube videos. Import a whole folder in one click |
| Team | Members, order, core team vs members, photo, summary, **Facebook and Instagram links** (shown when a visitor clicks the member) |
| Site settings | Hero text and photo, numbers, director, mission, donate/UPI, contact, social links, logo |
| Media library | Folders and images. Upload files, **upload a whole folder from your computer**, or drag folders in |
| Inbox | Contact messages and booking requests. **Confirm booking** asks for the seat numbers, previews the email, and sends a branded confirmation to the customer |
| Email settings | The mail account (SMTP) used to send confirmations, with a test button |
| Subscribers | Footer sign-ups, CSV download |
| Password & backup | Change ID/password, download or restore a content backup |

Every item has a **show/hide switch** (keep drafts hidden), edit/delete, and up/down arrows where order matters.

### Adding images
Anywhere an image is needed, press **Choose or upload image**. You get the media library:
pick a folder, click a picture, or upload new ones right there. Large photos are shrunk in the browser
before upload (tick/untick "Shrink very large photos"). Supported: JPG, PNG, WebP, GIF, up to 30 MB each.

### Phones
The site and the admin panel are built for phones (tested from 320 px to 430 px wide, portrait and landscape): pop-ups become bottom sheets, carousels swipe, the gallery and team use compact grids, and the admin works fully from a phone.

## Files

```
server.js          the whole backend (API, login, uploads)
public/            the website (index.html, productions.html, events.html, gallery.html, team.html, about.html, contact.html)
public/admin/      the admin panel
data/db.json       all your content (created from the starter content; back this up)
uploads/           all images, organised in folders
```

**Back up** the `data/` and `uploads/` folders (or use Admin → Download backup for the text content).

## Booking confirmation emails
1. Open **Admin → Email settings**, enter your mail provider's SMTP details (Gmail needs an *App password*), save, and press **Send test**.
2. When a visitor sends a booking request, open **Inbox → Confirm booking**. Details are filled in from the event they booked. Enter the **seat numbers**, optionally pick another event/time slot, add a note, and press **Preview email**.
3. **Confirm & send email** sends the message (show name, date, time, venue, seats, thank-you and the event image) and marks the booking *Confirmed*. For phone-only customers, tick *Mark as confirmed without sending an email*.

The mail password is kept in `data/mail.json` (owner-only file) and never shown again. Alternatively set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` as environment variables. Images over 2.5 MB are left out of the email automatically.

## Security
- **Sessions:** random 256-bit tokens kept server-side (only a hash is stored), HTTP-only + SameSite=Strict cookie (+ Secure on HTTPS). They end after 30 minutes idle or 12 hours total, on logout, and on password change. **Admin → Password & backup** lists signed-in devices and can sign out all the others.
- **Login:** passwords hashed with scrypt, 8 attempts per 10 minutes per IP then blocked, a deliberate delay on wrong guesses, identical error for wrong ID or password, and a security log of sign-ins and changes. New passwords need 10+ characters with a letter and a number; the starting password must be replaced before any editing.
- **No SQL database:** content lives in a JSON file, so SQL injection does not apply. All input is still validated against fixed schemas; unknown fields are dropped, links must be http(s) or site paths, and everything is HTML-escaped on display.
- **URLs and files:** path traversal and hidden files are blocked; only images are served from `uploads/`, `data/` is never served; uploads are checked by file content (no SVG/HTML); cross-site writes are refused.
- **Browser protections:** Content-Security-Policy, anti-clickjacking, no-sniff, referrer and permissions policies; HSTS over HTTPS.
- **Options (environment variables):** `SESSION_IDLE_MIN` (default 30), `SECURE_COOKIE=1`, and `TRUST_PROXY=1` **only** when running behind a reverse proxy you control (so real visitor IPs are used for rate limits).
- Run it behind HTTPS (Nginx, Caddy) when public, and back up `data/` and `uploads/`.

## Starter content
Productions, team and event details come from your original site. Workshop titles, the numbers under the
headline (25 years, 45 plays, 8 festivals, 1000+ awards) and the hero headline are drafts based on your original
text. Please review and edit them in the admin panel.
