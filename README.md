# LARPs.dk

LARPs.dk offers free website hosting to LARP and roleplaying organizers.
The site introduces the service, showcases Altid Frejdig, and provides
a direct email contact in Danish and English.

## Development

Use Node.js 24.15 or newer in the Node 24 LTS series (the CI and production container use Node 24), then run:

```sh
npm ci
npm start
npm run lint
npm run test:coverage
npm run build
```

The build produces static files in `dist/`. The Nginx configuration
serves the Angular app on direct links such as `/contact`. Website
inquiries use `mailto:hosting@larps.dk`; the site does not store or
submit messages. The copy button copies only the email address.

The Crimson Pro and Lato fonts are self-hosted. Their licenses are
included under `public/fonts/`. The site illustration and the project
card decoration are original abstract SVGs, not event photographs.

## Community venue directory

The design is based on the existing LARPs.dk Stitch project's generated
community homepage and map/table directory screens. The directory uses
a read-only same-origin API at `GET /api/venues`. It loads both the
community sheet's venue and explanation tabs, checks the expected header
schema, caches a successful response for one minute and labels the last
successful data stale for temporary upstream failures, up to five minutes
from the successful fetch. Access denial, invalid source content or an expired
snapshot clears the cache. The dedicated personal acquaintance column is
never sent to the browser. The original source ID and URL are not
included in the client or public configuration.

For local review use the explicitly labeled synthetic data:

```sh
VENUE_DEMO=1 PORT=8081 node server/index.mjs
# in another terminal
npm start
```

For a production deployment, set `VENUE_SHEET_ID` in the **server-only**
Coolify runtime environment. Do **not** put the ID in the frontend or Git.
Leave `VENUE_SHEET_ID` unset and `VENUE_DEMO` unset or 0 until the sheet
maintainer approves publication:
- Confirm which rows are intended for public display. The current parser
  includes every named row; `Tilføjet til hjemmeside` is a source field,
  not a consent or publication gate.
- Approve public columns, including free-text descriptions, notes, map and
  media links. Dropping the acquaintance column and masking email addresses
  does not anonymize arbitrary text or linked content.
- If the original sheet is approved for anonymous access, change sharing
  from editor to **viewer**. Anyone with the viewer link can still read
  the original columns. Otherwise use an owner-approved automatically
  synchronized public projection (or a server-authenticated read integration)
  rather than publishing the private source. The maintainer should still
  edit only their original sheet.

Do not expose the original link. If configuration/access is missing, the
directory reports an error rather than showing fictional venues. A successful
refresh replaces the entire previous snapshot, including removed rows.
For an urgent withdrawal, unset the server-only sheet ID and redeploy to
clear the in-memory cache; previously downloaded data cannot be recalled.

The container still listens on port 80, but a small Node.js 24 runtime now
serves the static Angular files and venue API in the same container; it
retains direct SPA links and no-cache translation loading. GitHub Actions
runs build, lint and tests; Coolify deploys the production container. The old Nginx configuration is only a static-hosting
fallback, not the container entrypoint.

The map uses Leaflet and OpenStreetMap's public interactive tiles with
visible attribution. It only maps points actually identifiable in the
source's Maps URLs; center points are labeled approximate. Places without
coordinates remain available in the results. No paid geocoding service
is required. Source descriptions are not automatically translated.

Run `npm run test:coverage` (includes the Node parser/API unit suite),
`npm run lint` and `npm run build` before submitting changes.

The map uses OpenStreetMap tiles with attribution and a simplified local Natural Earth 1:50m country outline (public domain) as a geographic fallback. Source: https://www.naturalearthdata.com/about/terms-of-use/.

### Link previews

The production Node server returns Open Graph, X/Twitter and canonical metadata
directly in the initial HTML for each of the five public routes. Crawlers do
not need to execute Angular or query the venue source. Each route has a
separate 1200 × 630 PNG; the map illustration is decorative, not a depiction
of actual venue locations. The public URLs have no language parameter (the
language toggle is stored locally), so share previews use the site's default
Danish language. Home-page fragments such as `/#hosting` necessarily share
the home preview; share `/about` or `/projects` for their specific
cards. The former `/current-projects` and `/previous-projects` URLs redirect to `/projects`. The
venue map, table and legend are views within the single `/venues`
route and share its directory preview.

To change preview text, edit `server/share-pages.json`. Bump the image version
in `server/share.mjs` when regenerating artwork to avoid stale cached cards.
To regenerate the
artwork and favicon assets, run `python scripts/generate-share-images.py` with Pillow, FreeType
with WOFF2 support, and Inkscape installed; the generated PNGs are committed, so normal
builds and the production container need no Python or artwork dependency.
Run `npm run test:server` to validate response metadata, actual PNG dimensions,
404 behavior and the unchanged venue API.

### Brand identity

The Nordic Slate palette lives in `src/_brand.scss`. Contrast-safe variants
for text, controls and dark mode are defined in the theme. The approved
Connected Stories emblem is kept as the exact vector in
`public/assets/brand/connected-stories-v1/larps-icon.svg`. Its rounded
Birch-backed variant is used for browser favicons, Apple touch icon and
the social cards. The generator
derives those assets from the source SVG and shared brand tokens.
The versioned directory avoids stale browser and CDN icon caches; when
changing the emblem or generated icons, use a new versioned path and update
the references, compatibility aliases and generator together.

The Not A Hero footer icon uses the official vector at
https://notahero.dk/assets/images/logo.svg, stored locally.
