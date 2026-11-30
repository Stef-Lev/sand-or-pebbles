# Sand or Pebbles

![Next.js](https://img.shields.io/badge/Next.js-%23000000.svg?style=flat&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-%2361DAFB.svg?style=flat&logo=react&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-%23F7DF1E.svg?style=flat&logo=javascript&logoColor=black)
![SASS](https://img.shields.io/badge/SASS-%23CC6699.svg?style=flat&logo=sass&logoColor=white)
![Node](https://img.shields.io/badge/Node-%23339933.svg?style=flat&logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-%2347A248.svg?style=flat&logo=mongodb&logoColor=white)
![Radix UI](https://img.shields.io/badge/Radix_UI-%23161618.svg?style=flat&logo=radixui&logoColor=white)
![Better Auth](https://img.shields.io/badge/Better_Auth-%23000000.svg?style=flat)

A Greek beach directory built with Next.js 16.4.6 (App Router), React 19,
MongoDB/Mongoose, and Radix Themes for accessible inputs, selects, sliders,
buttons, cards, and confirmation dialogs. Better Auth provides MongoDB-backed
email/password accounts. JavaScript is retained from the
original project.

## Run locally

Requires Node.js 20.19+ and a running MongoDB instance or MongoDB Atlas database.

```sh
npm install
cp .env.example .env.local
# Set MONGO_URL, BETTER_AUTH_URL, and BETTER_AUTH_SECRET in .env.local.
# Generate a unique secret (do not commit it):
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
npm run dev
```

Open http://localhost:3000. `./runAll.sh` also starts the single app; separate
frontend and Express processes are no longer needed.

```sh
npm test
npm run build
npm start
```

`npm run fix` formats the app with Prettier.

### Database-free development demo

Stop any existing dev server for this project first, then run:

```sh
npm run dev:demo
```

Open http://localhost:3000 and use the normal sign-in form:

- Email: `demo@example.test`
- Password: `Demo-beach-1234`
- Display name: Demo Explorer

This is an explicit development-only mode, not a fallback when MongoDB is down.
It requires no MongoDB connection or configured signing secret. Better Auth's
memory adapter provides real password hashing, cookies, sessions, registration,
profile/password updates, and sign-out. Demo sessions use a separate cookie
prefix and a randomly generated in-memory secret.

Three clearly fictional beaches are included: two belong to the demo account,
and one is an unowned legacy-style record. Beach CRUD, validation, and ownership
rules still apply. Accounts, profile changes, and beach edits are kept in server
memory and reset on a full server restart; hot reload normally preserves them.
Changing the demo password also lasts until restart, which restores the initial login.
The page displays a demo notice, and ratings must not be treated as real beach data.

The demo server binds to localhost. `BETTER_AUTH_URL` defaults to
`http://localhost:3000` in demo mode; set it to your exact loopback origin if using
another port or host. An existing `BETTER_AUTH_URL` still takes precedence.
You can alternatively set `DEV_DEMO_MODE=true` in `.env.local` and run `npm run dev`.
Disable the flag for normal MongoDB development. Production and builds reject
an enabled demo flag; these public demo credentials never create a MongoDB user.

Authentication integration tests use a real, disposable local MongoDB database:

```sh
AUTH_TEST_MONGO_URL=mongodb://127.0.0.1:27017/snp_auth_test_local npm run test:integration
```

The integration suite rejects non-local URLs and database names without the
`snp_auth_test_` prefix. It appends a random suffix to create a fresh test database,
generates temporary credentials, and removes only that per-run database afterward.
It covers registration, password hashing,
profile edits, ownership, password changes, session revocation, rate limits,
and MongoDB image storage/private access.

## Accounts and permissions

- `/`: coastal landing page for guests, with sign-in/registration
  calls to action in the page rather than the navbar. Signed-in users are
  redirected server-side to `/beaches` after their session is validated.
- `/register`: email/password registration, with 12-128 character passwords.
- `/login`: sign in, with safe local return destinations.
- `/profile`: private profile with display name, avatar URL or gallery upload, bio, read-only
  email, password changes, a list of the user's beaches, and the sign-out action.
- `/logout`: automatically signs out on page load and returns to `/`. It uses
  Better Auth's POST sign-out request, so server rendering/prefetching the page
  does not mutate sessions. Failures remain visible with a retry action.
- Guests see only the brand in the header; navigation links (Home, Beaches,
  New beach, My profile) appear only for signed-in users. At widths up to 1024px,
  these links are in a burger-menu drawer with keyboard focus trapping, Escape
  and backdrop dismissal. Sign-out is in the profile, not the navbar, and returns
  to the guest landing page. Landing-page account actions return to
  `/beaches` after authentication. Sessions use HttpOnly cookies, expire after
  seven days, and are checked against MongoDB for protected requests.
- Account-service warnings appear in the page content, not the header.
- Only signed-in users can add beaches. Ownership is assigned from the server
  session; a submitted `ownerId` is ignored. Only that owner can edit/delete.
- Existing beaches without an owner remain publicly readable but cannot be
  claimed, edited, or deleted by ordinary users. Assigning historical ownership
  requires a deliberate administrator migration.

Set `BETTER_AUTH_URL` to the exact app origin (e.g. `http://localhost:3000` during
development). Set a unique `BETTER_AUTH_SECRET` with at least 32 characters.
Production requires HTTPS and uses Secure cookies; HTTP is allowed only on
loopback hosts for local testing. Use the same origin in the browser and config.
Authentication, API responses, and uploaded images are marked `no-store`.
Uploaded images are not cached so moderation and deletion apply to subsequent requests.

Better Auth owns the `user`, `account`, `session`, and rate-limit collections.
Required unique email/session indexes are awaited before serving auth requests.
The adapter enables transactions for replica sets/sharded clusters; standalone
MongoDB works locally without transactions.

Rate limiting uses MongoDB storage. The safe default does not trust forwarded IP
headers, so clients share per-endpoint counters (10 sign-in attempts per minute,
5 registrations and password changes per minute). Before a multi-user deployment,
configure `advanced.ipAddress` in [lib/auth.mjs](lib/auth.mjs) for the trusted
header or exact proxy addresses your hosting provider supplies. The proxy must
replace client-supplied headers and prevent clients from bypassing it.

### Email and account lifecycle

Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, and `SMTP_FROM`; optional
`SMTP_USER` and `SMTP_PASSWORD` must be supplied together. See [.env.example](.env.example).
Use your provider's secure SMTP settings. Credentials stay on the server.

- Profile account settings can send verification emails. Registration remains
  usable without SMTP and does not grant verified-email status.
- `/forgot-password` sends a reset link to `/reset-password`. Missing or failed
  SMTP delivery returns an explicit error, not a success notification.
- Verification links return to `/profile`; password reset revokes existing sessions.
- Profile settings export account/contribution data and offer password-confirmed
  deletion. Deletion removes the user's beaches, reviews, saved beaches, reports,
  and uploaded images; reviews/favourites/reports attached to deleted beaches
  are also removed. Password verification happens before deletion starts.
- `/privacy` explains stored data, functional cookies, map/email services and
  account controls; `/guidelines` describes contribution and safety rules.
  Before a public launch, add the operator's contact details and review applicable
  privacy/retention obligations. Email changes are still unsupported.

### Community reviews and moderation

Each signed-in visitor has one editable review per beach: required 1–5 overall
stars and a comment (up to 2,000 characters), plus optional visit date, 1–5 water
drops and 1–6 surface observation. Visitors cannot overwrite others' reviews.
The review surface slider uses the same live texture-image preview as beach forms.
Overall/water averages exclude missing observations and hidden reviews and show
sample counts. Surface classification uses the uniquely most common reported
texture; ties show no consensus. The complete vote distribution and a clearly
labeled surface average are also shown. Original creator observations remain
as a fallback when no community observations exist, not as invented reviews.

Users can save beaches to their profile's **Want to visit** list and report beach
information, reviews or inappropriate cover photos. `/moderation` is restricted
to **verified** users whose emails are in the comma-separated `ADMIN_EMAILS`
environment variable. Moderators can dismiss reports and hide/restore content;
hidden reviews do not count toward aggregates. Hidden beaches disappear from
public discovery. Hiding a beach also hides its owner-uploaded cover image;
external images cannot be removed from their external host.

`DEV_DEMO_ADMIN=true` optionally gives the original demo account moderation
access, only in development demo mode. It never grants production privileges.
Review writes, reports, favourites and uploads have per-user hourly limits
(30, 10, 120 and 20 respectively), with HTTP 429 and `Retry-After`.

### Discovery

Beaches support optional region/island-group tags, paired latitude/longitude
coordinates, and observed facilities/access tags. Coordinates are checked against
a documented Greece bounding box, not a precise national-border geofence.
Unknown legacy coordinates are never fabricated, including for fictional demo beaches.
OpenStreetMap/Leaflet maps load only after the visitor requests them, with visible
attribution; directions links use the supplied coordinates.

Discovery combines accent-insensitive text search, region, surface, minimum water
score and facility filters, with 12 results per page. Filters use community water
averages and surface consensus when available. Normalized title/location duplicate
guards protect both new and legacy entries; MongoDB adds a partial unique index
for normalized keys on newly saved records.

## Styling

The coastal palette is [Clay, Sky, Mist, Navy, and Sand](https://coolors.co/b49082-63adf2-a7cced-304d6d-e5be9e):
`#B49082`, `#63ADF2`, `#A7CCED`, `#304D6D`, and `#E5BE9E`.
White surfaces and palette-derived tints/shades keep text and controls readable.
Warm clay accents distinguish destructive actions and error notices.
Sign-in and registration use compact cards, spaced action rows, and a separated
account-switch footer; action links wrap on small screens.

[styles/_tokens.scss](styles/_tokens.scss) holds reusable palette, spacing,
radius, typography, shadow, responsive, and Radix color-scale tokens.
[app/globals.scss](app/globals.scss) applies them to the layout, cards, forms,
dropdown menus, and dialogs. Manrope is self-hosted through Fontsource, so font
loading requires no third-party requests or build-time font downloads.

Shared UI lives in [components/ui.js](components/ui.js) (form-page headers,
status notices, loading and beach visuals), [components/form-controls.js](components/form-controls.js)
(labeled text/password fields and catalog selects), and
[components/surface-slider.js](components/surface-slider.js) (texture preview and slider).
Beach and review forms reuse the same surface control; account forms share field
markup while keeping their own validation and submission flows.

The shared loading indicator uses two SVG waves animated in SCSS, without
Lottie or extra dependencies. It announces loading through a status region.

## Languages

Application copy, accessibility labels, metadata, validation errors, and initial
demo fixture text live in [messages/en.json](messages/en.json) and
[messages/gr.json](messages/gr.json). `next-intl` uses the standard locale codes
`en` and `el`; `el` loads the requested `gr.json` filename.

English is the default. The language selector in the page content persists the
choice in the `sand-or-pebbles-locale` cookie without changing existing URLs or
signing users out. User-authored beach/profile data is not translated. Demo data
is seeded in the language of the first account/data request and subsequently
behaves like user data. Native browser validation and file-picker text follow
the browser/device language.

## Image URLs and gallery uploads

Beach and profile forms retain their URL fields and also offer a native file
picker for desktop files or mobile photo galleries, without forcing the camera.
Font Awesome icons identify upload/language/back controls.

- Supported uploads: still JPG, PNG, and WebP, at most **4 MiB**
  (4 × 1024 × 1024 bytes). Convert HEIC/other unsupported formats first.
- The server bounds multipart input before parsing, verifies the decoded image,
  rejects animations and images exceeding 40 million pixels, applies orientation,
  and resizes within 1600 × 1600 pixels without enlarging smaller photos.
- Re-encoding to WebP removes original EXIF/location metadata. Normalized bytes,
  owner, purpose, and timestamps are stored in MongoDB's separate `images`
  collection; beach/user records keep an `/api/images/:id` URL.
- Beach uploads are public. Profile uploads are owner-private and require the
  owner's session to view. External profile-image URLs retain the hosting
  site's own access rules.
- Uploading shows a preview; **save the parent form to apply it**. Saving is
  disabled while an upload is in progress. Demo uploads use server memory and
  reset on restart, like other demo data.

Each beach still has exactly one cover photo; multi-photo galleries are not included.
Upload rate limits and report-based moderation are implemented. Storage quotas and
automatic cleanup of abandoned/replaced uploads remain launch requirements.
Deleting an account removes its uploaded images. Deleting a beach alone does not
delete its image record, since a public image URL may be reused elsewhere.
Copies previously downloaded cannot be recalled. Share only photos you have rights to use.

For deployment, configure `MONGO_URL`, `BETTER_AUTH_URL`, and `BETTER_AUTH_SECRET`
on the server. Never expose database credentials or the secret through a
`NEXT_PUBLIC_` variable. Missing configuration or an unavailable database produces an explicit
error; the app does not substitute fake beach data.

### Image credits

[public/assets/landing-coast.jpg](public/assets/landing-coast.jpg) uses
[the Lefkada beach photo by Valdemaras D.](https://www.pexels.com/photo/body-of-water-and-cliff-2273664/),
under the [Pexels License](https://www.pexels.com/license/).
The photo was resized to 1280x1280 and optimized as JPEG, with metadata removed.

[public/assets/sand-pebbles.png](public/assets/sand-pebbles.png) uses
["Beach pebbles" by Burnt Pineapple Productions](https://www.flickr.com/photos/51686021@N07/41058668600),
released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
The photo was center-cropped, resized to 600x600, and converted to PNG.

## Beach data and ratings

List, view, create, edit, and delete flows keep the original page URLs:
`/beaches`, `/beaches/new`, `/beaches/:id`, and `/beaches/:id/edit`.
Guests see the landing page at `/`; signed-in users are redirected to the directory.

The existing MongoDB `beaches` collection and fields (`title`, `location`,
`description`, `imageUrl`, `sandQuality`) are preserved. Point `MONGO_URL` at
your existing database to keep its records. No data migration or reseeding is
required. Descriptions remain limited to 280 characters.

- `sandQuality`: six integer steps, preserving existing values: 1 very fine
  powder sand, 2 medium sand, 3 granules, 4 mixed sand/pebbles, 5 pebbles,
  6 huge pebbles/cobbles. This describes grain size, not soil contamination.
  The form uses the slider with a surface preview, without a duplicate dropdown.
  Clearing the surface preserves "not recorded"; recording it enables the slider.
- `waterQuality`: optional integer from 1 (very dirty) to 5 (very clean).
  Missing/null values mean "not rated", including for existing records.
  The form uses five outlined/filled water drops, with keyboard-accessible
  radio controls and a clear action to return to "not rated".
  Beach details show the same drops as a read-only rating, aligned with the
  surface preview; unrated water shows five outlined drops.
  Ratings are user-reported observations, not verified laboratory results,
  official water-quality insights, or swimming-safety advice.

The original beach observations remain editable by their creator. Community
reviews live in a separate collection and determine the displayed community
scores. All new beaches have server-assigned ownership and timestamps.
Official water reports are deliberately excluded; this app uses community
observations only, never certified bathing-water measurements.

## API

Next.js Route Handlers replace Express at `/api/beaches` (GET, POST) and
`/api/beaches/:id` (GET, PUT, DELETE). Success responses use
`{ result: "success", data }`; errors use
`{ result: "error", type, code, values, message, status }` with the corresponding HTTP status.
Messages follow the locale cookie; semantic codes let clients retranslate errors.
Create/update require `title` and `location`; the remaining fields are optional.
Mutations require a valid session cookie and an `Origin` header matching
`BETTER_AUTH_URL`. Unauthenticated writes return 401; non-owner writes return 403.
`GET /api/beaches?mine=true` returns only the signed-in user's contributions.
Delete requires confirmation in the UI and reports success only after removal.
Listing GET remains an array without `page`. With `page`, it returns
`{ beaches, total, page, pageSize }`; filters are `q`, `region`, `surface`, `water`
and repeated `facility` parameters. Beach results include a `community` summary.

- `/api/beaches/:id/reviews`: public paginated GET (20 per page), authenticated
  PUT to upsert the current user's review, DELETE for that user's review.
- `/api/beaches/:id/favourite`: authenticated GET/PUT/DELETE for saved status.
- `/api/community/profile`: private saved beaches, reviews and moderation access.
- `/api/reports`: authenticated POST to report content.
- `/api/moderation`: moderator-only GET queue and PATCH hide/restore/dismiss.
- `/api/account/export`: authenticated account/contribution export.

`POST /api/images` accepts multipart `file` and `purpose` (`beach` or `profile`)
fields with the same session/origin protections. It returns
`{ result: "success", data: { id, url } }`.
`GET /api/images/:id` serves normalized WebP bytes, with owner-only access for
profile images and `no-store` caching for private/demo images.

The beach model is [lib/models/beach.mjs](lib/models/beach.mjs). It keeps the
existing `beaches` collection; no reseeding or destructive migration is required.

## App audit and next priorities

Removed the unused React logos/favicon, destructive non-Greek demo seeds,
obsolete backend config/package namespace, and the seed-only `dotenv` dependency.
The model is now in the app's shared library; the favicon matches the wave brand.
Keep `package-lock.json`, the six surface images, `public/robots.txt`, and the
shared loading/error components. `.next/` and `node_modules/` are necessary
generated local artifacts and remain ignored. `runAll.sh` is a convenience
launcher, `.vscode/settings.json` is optional contributor configuration, and the
legacy error URL route is retained for backward compatibility.

Remaining launch work:

1. Curate real beach locations and facilities, with precise geographic checks
   and moderation operations. Historical unowned beaches still need deliberate
   administrator ownership assignment.
2. Add storage quotas and safe orphan-image cleanup/retention policies.
3. Configure production SMTP, verified moderator accounts and operator contact/
   legal information. Account email changes remain unsupported.
4. Establish CI/browser automation, database backups, monitoring and error
   reporting, and production SEO/sitemap policies for a curated real catalog.
5. Scale discovery beyond its current in-memory filtering of database results,
   with indexed database search/aggregation as the real catalog grows.

Authentication is now a functional foundation, not a claim that the app is ready
to launch publicly or that its ratings certify swimming safety.
