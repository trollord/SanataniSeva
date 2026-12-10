# Site analytics: visitors, returning users, downloads, traffic (2026-11-23)

First-party, stored in Supabase, shown on `/admin/analytics`. GA4 / Clarity /
Vercel Analytics stay as they are. Migration written, NOT applied (local .env is
production).

**Privacy:** no IP address, no name, no email. A visitor is an anonymous random ID
in a first-party cookie (`ss_vid`, httpOnly, one year). Bots, `/admin`,
`/dashboard` and `/api` are not counted.

- [x] Schema: `AnalyticsEvent { id, type (PAGEVIEW | READ | DOWNLOAD), visitorId, path, refId?, referrer? (host only), device (mobile/desktop), createdAt }`; indexes `[type, createdAt]`, `[visitorId, createdAt]`, `[refId]`; hand-written migration with RLS; `prisma generate`
- [x] `src/lib/analytics.ts` (server): read/issue visitor cookie, bot filter, `recordEvent()` written in `after()` so it never slows a response
- [x] `POST /api/track`: page-view beacon; sets the cookie on first visit
- [x] `<PageTracker />` in the root layout: one `sendBeacon` per route change (usePathname), skips admin/dashboard
- [x] Newspaper route `/api/newspaper/[id]`: record DOWNLOAD for `?download=1` (server-side, so it can't be ad-blocked); skip drafts
- [x] READ counted by `NewsViewer` once the PDF loads, NOT in the route: `EditionCover` thumbnails on /newspaper load the same URL and would each count as a read
- [x] `/admin/analytics`: new "Website traffic" section above the existing one, with a 7 / 30 / 90-day switch
  - KPI cards: Unique visitors · Returning visitors (+ %) · Page views · Newspaper reads · Downloads
  - Daily chart: visitors vs page views (same `TrendsChart` style)
  - Top pages · Top referrers (Google, WhatsApp, direct…) · Mobile vs desktop
  - Per-edition table: reads, downloads, unique readers
- [x] Verify: tsc, eslint, scratch build, curl the beacon + newspaper route against a scratch DB check, then a browser check of the admin page

**Definitions**
- *Unique visitors*: distinct visitor IDs in the window.
- *Returning visitor*: a visitor in the window who was also seen on an earlier day (before the window, or on 2+ different days within it).
- *Traffic*: page views + where visitors came from.

**Open:** "something else" under downloads: still not specified.

### Review
- Verified: `tsc` clean; eslint clean on every new/changed file; scratch build
  lists `/api/track` and `/admin/analytics`; migration DDL identical to
  `prisma migrate diff`.
- Scratch Postgres (local, timezone UTC like Supabase) + dev server on :3137:
  - Beacon: cookie set once then reused; query string stripped; bot UA, `/admin`
    path and bad JSON ignored (204, no row); internal new tab → no referrer.
  - Download route: failed S3 fetch (500) and non-admin draft (404) record nothing.
  - Seeded 6 visitors with known answers: 7d = 5 visitors / 3 returning, 30d =
    6 / 3, all page/read/download/source/device/edition counts as expected. IST
    edges hold: 23:50→00:10 IST counts as two days (returning); 01:00 and 23:00
    IST on one day stays new though it spans two UTC days.
  - Browser (desktop + 390px): section renders, range tabs work, real browser
    beacon recorded `/login` and nothing for `/admin`.
- NOT verified: a *successful* download writing its row. It needs a real S3
  object, and reading one from production was (rightly) not allowed. The write
  path is the same `recordEvent()` the beacon uses, which was verified.
- Order matters: apply the migration BEFORE pushing. `/api/track` only logs a
  write error, but `/admin/analytics` would 500 without the table.
- Added "All time" range: window opens on the first recorded IST day, so all
  queries are unchanged. Scratch check: visitor seen 120d ago + today, another
  once 100d ago → 90d = 1 visitor (returning), all time = 2 visitors / 1
  returning, chart 121 days from 26 Jul to 23 Nov.
- Migration applied to production 2026-11-23 (only pending migration; table,
  4 indexes, RLS verified).
- Back-fill: `scripts/import-vercel-analytics.ts` imported 664 production page
  views from Vercel Web Analytics (848 total, matches Vercel's own 30d figure;
  184 admin/dashboard views excluded), 15-23 Nov IST, `--until` 07:00 UTC.
  Vercel visitor ids reset daily, so imported visitors are per-day (none can
  be "returning"). Hobby plan = 31 days of history; nothing existed before 15 Nov.
  RE-RUN with `--until <production deploy time>` once tracking is live in
  production, to fill the gap between the import and the deploy.
- Preview deployments write to the production DB (2 rows from the preview
  URL at 06:25 UTC).
- Known limits: Android WhatsApp sends no referrer, so those shares show as
  "Direct". Repeat downloads within an hour are served from browser cache and
  not recounted. Admins browsing the public site are counted.

# Promotions tab, first version (2026-11-16)

Paid local-business promotions, added by admins only. Migration written, NOT
applied (local .env is production).

- [x] Schema: `Promotion` (+ `DirectoryCategory.promotions` relation, SetNull); hand-written migration with RLS; `prisma generate`
- [x] `src/lib/promotions.ts` (pure): IST visibility + status pill, slug, Instagram/website normalisation, maps URL, search, shared zod form schema
- [x] `src/lib/promotions-data.ts` (server): cached loader + tag, revalidation, slug dedupe, S3 key derivation
- [x] Admin API `/api/admin/promotions` (POST) and `[id]` (PUT, PATCH hide/move, DELETE + S3 cleanup)
- [x] `/admin/promotions` page: list, status pill, spotlight badge, reorder, hide/show, edit/add Modal, delete; sidebar entry
- [x] `/promotions`: heading, spotlight slider, chips + search, card grid, empty state, closing band
- [x] `/promotions/[slug]`: gallery, about, offer + valid till, hours, address, directions, contact buttons, metadata, 404
- [x] Nav (after Resell / Giveaway), footer Explore, sitemap; CONTACT_PHONE moved to constants
- [x] Categories admin: warn how many promotions lose their category on delete
- [x] Verify: tsc, eslint, scratch build, tsx helper checks, curl

### Review
- Verified: `tsc` clean; eslint 0 new errors on every new/changed file (the one
  error in `resizable-navbar.tsx`, setState in an effect, predates this);
  scratch `next build` passes and lists `/promotions`, `/promotions/[slug]`,
  `/admin/promotions` and both API routes; 13 `tsx` checks of the pure helpers
  pass (IST rollover, status pill, slug + dedupe, Instagram/website, directions,
  form schema, field normalisation, S3 keys).
- curl: `/promotions` and `/sitemap.xml` 500 locally (the running dev server
  still holds the pre-`generate` Prisma client; a fresh client gets P2021, table
  missing, confirmed read-only). Admin APIs return 401 unauthenticated.
- NOT verified in a browser: needs the migration.
- Order matters: apply the migration BEFORE pushing. /promotions, the detail
  pages, the sitemap and /admin/categories (promotion counts) all query the new
  table and would 500 without it.
- Desktop nav: seven links did not fit a 1024px row at 15px / gap-5 (estimate,
  not measured), so below xl the links are 14px with gap-4.

# Directory categories + subcategories, admin-managed (2026-11-15)

Supersedes the 2026-11-11 proposal further down. Migration written, NOT applied
(local .env is production).

- [x] Schema: `DirectoryCategory`, `DirectorySubcategory`, `CommunityContact.subcategoryId` (+ category FK if every row's key is known)
- [x] Hand-written migration: tables, FKs, indexes, RLS, INSERT the 24 categories; `prisma generate`
- [x] `src/lib`: cached category loader + tag, icon registry with fallback, pure helpers (slugify, filter, counts)
- [x] Swap every `COMMUNITY_CATEGORIES` read to the DB (public directory, admin list/form, CSV, APIs, home-v2, import script)
- [x] Admin API `/api/admin/directory-categories/**` + `/admin/categories` page + sidebar entry
- [x] Contact form: subcategory select, server checks it belongs to the category; list shows it
- [x] CSV: subcategory column by label on export, template and import (no match = unassigned + reported)
- [x] Public directory: subcategory ticks under a ticked category (rail + mobile pills), filtering, counts, "Category · Sub" column
- [x] Verify: tsc, lint, scratch `next build`, tsx checks of the pure helpers

### Review
- Read-only check: all 338 contacts use one of the 24 keys (23 in use, `laundry`
  empty), so the migration adds the `category` foreign key (RESTRICT).
- Verified: `tsc` clean; eslint 0 errors on every touched/new file; scratch
  `next build` passes and lists `/admin/categories` and the four new API routes;
  `tsx` checks of slugify, filter, counts, toggles, CSV label match, reorder and
  delete-blocker all pass; the migration INSERT matches the old constant exactly.
- NOT verified in a browser: the new code needs the migration, which is not
  applied (local .env is production).
- Order matters: apply the migration BEFORE pushing. Every page renders per
  request (the root layout calls `auth()`), so the build will pass without the
  migration and /community would then fail at runtime.
- Also fixed in passing: the xlsx template's dropdowns were on the wrong columns
  (category list on `number`, locality on `service`, Yes/No on `hours`); the
  letters now come from the header list.

# News section revamp

**Problem.** A post's body is clamped to three lines in a carousel with no way
through, so the registration link in the Dr Hema post — the whole reason it was
posted — is unreachable. Line breaks collapse into one run-on paragraph and URLs
render as dead text. Portrait flyers are cropped to a landscape hero, losing
their titles, and the headline sits on top of busy artwork.

## Tasks
- [x] `NewsBody` — preserve line breaks, linkify URLs and phone numbers
- [x] `/news/[id]` — own page per post: full poster, full text, live links
- [x] SEO + share metadata (OpenGraph image = the poster)
- [x] Replace the hero carousel with a featured card + grid, each linking out
- [x] Posters shown contained, never cropped through their own titles
- [x] Drafts 404 for the public, readable by an admin
- [x] Polish pass: empty states, spacing, content clearing the fixed navbar
- [x] Build, verify at three widths, commit

## Decisions
- A post gets a real URL (user's call), so it can be pasted into the estate
  WhatsApp group and indexed. A modal would have left it unshareable.
- Carousel replaced by a grid rather than restyled: with three or four posts
  nothing should be hidden behind a rotation, and auto-advance interrupts
  someone mid-read.
- Posters are `object-contain`, not `cover`. These are dense A4 flyers whose
  value is the text printed on them; cropping removes the title.

## Review

Every item above is done and checked in a running build.

**What changed**
- `src/components/news/NewsBody.tsx` — new. Keeps the line structure of a post
  pasted from WhatsApp and turns its URLs and phone numbers into live links.
  Splits on a token regex rather than replacing inside the text, so a phone
  number sitting inside a URL cannot match twice, and trailing punctuation is
  kept out of the href.
- `src/app/(public)/news/[id]/page.tsx` — new. The post's own page: poster at
  full size, body as written, OpenGraph image for WhatsApp previews. A draft
  404s for the public and renders for an admin behind a "only you can see this"
  banner.
- `src/components/newspaper/TodaysNewsFeed.tsx` — rewritten. The carousel is
  gone; a lead card and a grid now show every post at once, each linking to its
  page. Also dropped `framer-motion` and the client boundary from this file —
  it is a server component now.
- `src/app/sitemap.ts` — `/newspaper` and each published post added. Drafts are
  excluded.
- `MarketplaceGrid.tsx`, `ListingsContent.tsx` — an empty catalogue no longer
  claims "no match for your filters" when the visitor set no filters.

**Verified, not assumed**
- Clicked feed → post in a real browser: lands on `/news/<id>`, 37 line breaks
  preserved, and all three links live — the Instagram reel, the Art of Living
  registration URL, and `tel:+919833581950`. That registration link was the
  reachability bug this work existed to fix.
- Draft post: anonymous 404 with no headline in the body; signed in as ADMIN,
  200 with the draft banner. Draft absent from the sitemap.
- No horizontal overflow at 390, 820 or 1440px.
- `npm run build` compiles clean, 58/58 static pages.

**Left alone, deliberately**
- The floating navbar still passes over content on scroll. That is how the
  navbar behaves on every page, so changing it is a site-wide design decision
  rather than a news fix.

## Admin-managed community categories (proposed 2026-11-11, superseded: see the top of this file)

Today the 24 categories are a fixed list in `src/lib/community.ts`; admin can only pick from it.

- [ ] Add `CommunityCategory` table (key, label, icon, active) + hand-written migration seeding the 24 existing rows
- [ ] `getCommunityCategories()` server helper (cached) replacing direct `COMMUNITY_CATEGORIES` reads
- [ ] Admin API: create / rename / deactivate a category (block delete while contacts use it)
- [ ] Admin UI: "Manage categories" dialog on /admin/community, plus "+ Add category" in the contact form dropdown
- [ ] Swap the four API validators, CSV tools, public directory, home page trade count to the DB list
- [ ] Icon picker limited to the icons already bundled; default icon for new categories
- [ ] Verify: add a category in admin, assign a contact, see it on /community and in CSV export

## Contact number on listing forms (2026-11-12)

Listings show the lister's account number (`User.phone`), which Google sign-in
never collects, so a listing could go live with no way to call about it.

- [x] Shared `ContactPhoneField` + `useAccountPhone()` (`src/components/ui/ContactPhoneField.tsx`),
      built on the registration `PhoneInput`; placeholder `9999999999`, helper
      line "Saved to your profile and used on all your listings."
- [x] Field added to all four listing forms: property new (beside the "Show my
      phone number publicly" toggle) and edit, marketplace item new and edit
      (`ItemForm`, beside its phone toggle). Required on the client.
- [x] Pre-fill: new forms read `GET /api/user/phone` (session has no phone);
      edit forms read the listing owner's/seller's phone from the existing
      dashboard GETs, so an admin editing sees and saves the owner's number.
- [x] Server: `saveContactPhone()` (`src/lib/contact-phone.ts`) in POST/PUT of
      `/api/properties` and `/api/items`. Validates with the registration rule
      (`validatePhone`, E.164 with country code), saves to the listing owner;
      400 if absent and the account has none.
- [x] Verified: tsc clean, eslint 0 errors on touched files, `/api/user/phone`
      401 unauthenticated, write routes 401 unauthenticated, form pages 307 to
      /login. No signed-in submit was made (production DB).

## Public "Add contact" on /community (2026-12-10)

Anyone can list a service provider from the community page; it goes live with
no approval step.

- [x] `ContactFormDialog` moved to `src/components/community/` and given
      `audience="public"`: hides status / verified / internal notes, posts to
      `POST /api/community/contacts`, stays open on a server error, starts
      with no category so the resident has to pick one.
- [x] Required fields marked `*` (Name, Phone numbers, Category, Service,
      Locality; Status in admin) with `aria-required` on the text inputs, and
      a "Fields marked * are required" line in the dialog description.
- [x] `POST /api/community/contacts`: no sign-in, saves as ACTIVE, accepts a
      subcategory, revalidates /community. Limits match the admin route.
      Hidden `website` honeypot returns a fake 201 with no write.
- [x] Button sits after the locality filter (paired with it on phones).
- [x] Verified: tsc clean, eslint 0 errors on touched files; empty submit
      shows an error on each required field only; signed-out API returns 400
      on bad input (not 401), honeypot 201 `{id:null}`, unknown category 400.
      No real submit made (local .env points at the production DB). Phone
      width not checked visually (window would not resize).
- Risk: no rate limit. If spam gets through the honeypot, add Vercel BotID
  or a per-IP limit; admins can delete or hide entries from /admin/community.

## Nav tabs "not responding" / slow (2026-12-10)

Reproduced on sanataniseva.com in Chrome: after opening Real Estate, the next
three nav clicks did nothing.

- [x] Cause 1: the /listings WelcomeTour (`GuidedTour`) is a full-screen
      `fixed inset-0 z-[100]` layer that swallowed every click, with no
      backdrop-click or Escape to close. Now the layer is pointer-events-none;
      a pointerdown outside the card ends the tour and the click still lands
      (nav works first time), Escape ends it too. Card buttons unchanged.
- [x] Cause 2: `/` and `/promotions` are force-dynamic with no loading.tsx,
      so a click showed nothing until the server answered (170-670 ms on
      fibre, longer on mobile data). Added skeletons for both, matching the
      existing marketplace/listings pattern. Home moved to `(public)/(home)/`
      so its skeleton only applies to `/`.
- [x] Verified on a local production build: with the tour open, a nav click
      navigates in 21 ms and marks the tour done; Start tour / Escape work;
      both skeletons render on click. Community sub-tabs paint in 11-17 ms.
- Note: the tour still waits for `hh_disclaimer_ack`, but the disclaimer
  popup was removed (ceeb31c), so new visitors never see the tour; only
  visitors who acked the old disclaimer do.

## Loading feedback on every admin API call (2026-12-10)

Audit found 30+ client fetches; many only went `disabled`, several had broken
error handling. Fixed across the admin panel, plus two public skeletons.

- [x] Spinner on the clicked control for every row action (bus, promotions,
      categories, users, items, community, listing review); selects get a
      spinner beside them.
- [x] useTransition with the post-await `router.refresh()`/`push()` nested in
      a transition, so controls stay locked until refreshed data renders (no
      stale flash, no double reorder). Per-row state so rows don't clobber.
- [x] News publish/delete: no more stuck spinner, res.ok checked, toasts.
      CSV import: real errors, preview kept, table refreshes. Export toast.
- [x] Failed loads (users, inquiries, inquiry/listing detail) show
      `LoadError` with Try again instead of a false empty / not-found.
- [x] ImageDropzone: tiles appear before compression, count toward the
      limit, overlapping drops append, failed tiles render; forms block
      submit while photos upload ("Uploading photos…").
- [x] Public: skeletons for /promotions/[slug] and /community/[category].
- [x] Verified in Chrome on a local prod build (fetch faked in-page, no
      writes): promotions Hide, news Unpublish, users Disable, community
      status select all spin on the right control and toast the error;
      promotions Hide with a fake success stayed locked ~5 s until a slowed
      refresh landed; inquiries load error + Try again; category arrow
      spinner visible. tsc clean, eslint 0 errors, next build passes.
- Not exercised at runtime: bus timings, items select, listing review (no
  pending listings), CSV import, upload spinner / submit lock (upload too
  fast to observe; upload itself works).
- Test incidents (see lessons.md): a promotion was hidden ~20 s and a
  category moved ~30 s by real writes when the in-page fetch patch dropped;
  both restored. One orphan test image left in S3 from the upload check.
