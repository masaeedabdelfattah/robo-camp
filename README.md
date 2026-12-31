# ROBO CAMP — منصة معسكر الروبوتكس / Robotics Bootcamp Platform

Static HTML/CSS/vanilla JS on Vercel + Supabase (PostgreSQL, Auth, Realtime). Arabic (default, RTL) and English.

## Structure
```
public/            the website (what Vercel serves)
  index.html  register.html  card.html  login.html  scanner.html  admin.html
  css/        base (design system), landing, forms, scanner, admin
  js/         i18n.js + locales/, supabase.js, auth.js, card.js, scanner.js, admin/
  vendor/     pinned libraries and fonts (no CDN needed)
supabase/          01_schema → 02_functions → 03_security → 04_add_staff (run in this order)
scripts/           build-config.mjs (env variables → public/js/env.js)
tests/             database tests
```

## 1. Supabase setup (SQL)
1. Create a project at supabase.com.
2. **SQL Editor**: run `supabase/01_schema.sql`, then `02_functions.sql`, then `03_security.sql`. Each runs once on an empty project.
3. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". Keep the Email provider on.
4. **Authentication → Users → Add user** (tick *Auto Confirm*): one admin account and one shared organizer account. Use strong passwords.
5. Edit the two emails in `04_add_staff.sql` and run it. It prints each account with its role.
6. **Authentication → Sessions**: leave *single session per user* **off**, so many phones can share the organizer account.
7. **Project Settings → API**: copy the Project URL and the **anon / publishable** key.

`03_security.sql` adds `attendance` and `members` to the Realtime publication; there is nothing else to enable.

## 2. Environment variables
| Name | Value | Secret? |
|---|---|---|
| `SUPABASE_URL` | `https://xxxx.supabase.co` | no |
| `SUPABASE_ANON_KEY` | anon or publishable key | no — access is enforced by RLS |

Never use the `service_role` / `sb_secret_` key. The build fails if you do.
Without these variables the site shows a "setup required" notice.

## 3. Deploy to Vercel
1. Push this folder to a GitHub repository.
2. Vercel → **Add New → Project** → import it. Framework preset: **Other** (`vercel.json` sets the build and output folder).
3. Add the two variables under **Environment Variables**, then **Deploy**. Redeploy after changing them.

The camera needs HTTPS, which Vercel provides.

Local run:
```bash
SUPABASE_URL=... SUPABASE_ANON_KEY=... npm run build
npm run dev          # http://localhost:3000
```
The build overwrites `public/js/env.js`; don't commit the filled version.

## 4. Before the event
1. Sign in → **Admin → Settings → Schedule**: pick the first date and press **Fill** (or set each date). **Check-in does not work until dates are set.**
2. Check the time zone (default `Africa/Cairo`). "Today" is decided by the database, not the phone.
3. Replace the placeholder day content, prizes, venue, contact and social links. Empty links are hidden.
4. Add team projects in Settings, and tick *Competing* on members (these feed the public statistics).

## Roles
| | Admin | Organizer (shared) |
|---|---|---|
| Scan / manual check-in | ✓ | ✓ |
| Read member data, edit, export | ✓ | ✗ |
| Correct attendance | ✓ | ✗ |

## 5. Testing
**Database (automated, local PostgreSQL):** `npm run test:db` — IDs, duplicate emails, RLS, forged QR codes, 20 simultaneous scans of one badge, audit log. `tests/local_supabase_stub.sql` is for local tests only; never run it on Supabase.

**On your live deployment (manual):**
1. Register a participant; download the card as PNG and PDF. Register the same email again → rejected.
2. Set day 1 to today. Sign in as organizer on **two phones**; scan the card on one → success; on the other → already checked in.
3. Keep Admin open on a laptop: the numbers update within about a second of a scan, and the dot shows *Live sync*.
4. Enter a wrong ID → invalid. Cancel a member → scan shows cancelled.
5. Sign out on one phone → the other stays signed in.
6. Try the flashlight on an Android phone (the button appears only if the browser supports it).

## Security notes and limits
- The QR carries a random token, not the Member ID, so codes cannot be guessed. The card link contains that token: treat it as private.
- A screenshot of someone's QR still scans. Organizers should check the name shown against the person.
- Lost card: Admin → member profile → **Copy card link**.
- Public registration has no CAPTCHA, rate limit or email verification. Close registration from Settings when full, and consider adding these if the link is widely shared.
- Member ID numbers are unique and permanent; a rare gap in numbering is normal.
- Attendance changes are logged in the `attendance_audit` table.

## Third-party libraries (in `public/vendor`)
supabase-js (MIT), qr-scanner (MIT), qrcode-generator (MIT), jsPDF (MIT), Cairo and Orbitron fonts (OFL).
