# LARPs.dk

LARPs.dk offers free website hosting to LARP and roleplaying organizers.
The site introduces the service, showcases Altid Frejdig, and provides
a direct email contact in Danish and English.

## Development

Use Node.js 24 and run:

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
successful data stale if a later refresh fails. Personal acquaintance names
are never sent to the browser. The original source ID and URL are not
included in the client or public configuration.

For local review use the explicitly labeled synthetic data:

```sh
VENUE_DEMO=1 PORT=8081 node server/index.mjs
# in another terminal
npm start
```

For a production deployment, set `VENUE_SHEET_ID` in the **server-only**
Coolify runtime environment. Do **not** put the ID in the frontend or Git.
The source needs an anonymous **viewer** link, not an anonymous editor link;
ask the sheet owner to change sharing before enabling the live public
directory. Do not expose the original link. Set `VENUE_DEMO` unset or 0
for production. If configuration/access is missing, the directory reports
an error rather than showing fictional venues. The text and link fields
are community-maintained and should be reviewed before publication.

The container still listens on port 80, but a small Node.js 24 runtime now
serves the static Angular files and venue API in the same container; it
retains direct SPA links and no-cache translation loading. The existing
static GitHub Pages build can still show the homepage and hosting/contact
pages, but needs the Node runtime for the live directory. The old Nginx
configuration is only a static-hosting fallback, not the container entrypoint.

The map uses Leaflet and OpenStreetMap's public interactive tiles with
visible attribution. It only maps points actually identifiable in the
source's Maps URLs; center points are labeled approximate. Places without
coordinates remain available in the results. No paid geocoding service
is required. Source descriptions are not automatically translated.

Run `npm run test:coverage` (includes the Node parser/API unit suite),
`npm run lint` and `npm run build` before submitting changes.

The map uses OpenStreetMap tiles with attribution and a simplified local Natural Earth 1:50m country outline (public domain) as a geographic fallback. Source: https://www.naturalearthdata.com/about/terms-of-use/.
