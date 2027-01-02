import pages from './share-pages.json' with { type: 'json' };

const origin = 'https://larps.dk';
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const meta = (attribute, name, content) => `<meta ${attribute}="${name}" content="${escape(content)}">`;

export function resolveSharePage(path) {
  const canonicalPath = path.replace(/\/+$/, '') || '/';
  const route = canonicalPath === '/index.html' ? '/' : ['/current-projects', '/previous-projects'].includes(canonicalPath) ? '/projects' : canonicalPath;
  const page = Object.hasOwn(pages, route) ? pages[route] : undefined;
  return { page, route };
}

export function renderShareHtml(html, path) {
  const { page, route } = resolveSharePage(path);
  const title = page?.title ?? 'Siden blev ikke fundet | LARPs.dk';
  const description = page?.description ?? 'Denne side findes ikke på LARPs.dk.';
  const tags = [meta('name', 'description', description)];
  if (page) {
    const url = origin + route;
    const image = `${origin}/assets/share/${page.image}.png?v=${route === '/venues' ? 3 : 2}`;
    const alt = `LARPs.dk: ${page.heading.join(' ')} ${page.caption.join(' ')}.`;
    tags.push(
      `<link rel="canonical" href="${url}">`,
      meta('property', 'og:type', 'website'),
      meta('property', 'og:site_name', 'LARPs.dk'),
      meta('property', 'og:locale', 'da_DK'),
      meta('property', 'og:url', url),
      meta('property', 'og:title', title),
      meta('property', 'og:description', description),
      meta('property', 'og:image', image),
      meta('property', 'og:image:secure_url', image),
      meta('property', 'og:image:type', 'image/png'),
      meta('property', 'og:image:width', '1200'),
      meta('property', 'og:image:height', '630'),
      meta('property', 'og:image:alt', alt),
      meta('name', 'twitter:card', 'summary_large_image'),
      meta('name', 'twitter:title', title),
      meta('name', 'twitter:description', description),
      meta('name', 'twitter:image', image),
      meta('name', 'twitter:image:alt', alt),
    );
  } else {
    tags.push(meta('name', 'robots', 'noindex'));
  }
  return html
    .replace(/<title>[^<]*<\/title>/i, () => `<title>${escape(title)}</title>`)
    .replace(/<meta\b[^>]*\bname\s*=\s*(?:"description"|'description'|description)[^>]*>/i, '')
    .replace(/<\/head>/i, () => `  ${tags.join('\n  ')}\n</head>`);
}

// Generate discovery from the same declared canonical routes as share metadata.
// Do not invent lastmod values, aliases, locale URLs, or per-venue paths.
export function renderSitemap() {
  const urls = Object.keys(pages).map(route => `  <url><loc>${escape(origin + route)}</loc></url>`);
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n';
}

// Cloudflare prepends its managed crawler policy to an origin robots.txt.
// Only advertise discovery here; do not broaden existing crawler permissions.
export function renderRobots() {
  return `Sitemap: ${origin}/sitemap.xml\n`;
}
