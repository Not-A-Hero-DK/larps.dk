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
