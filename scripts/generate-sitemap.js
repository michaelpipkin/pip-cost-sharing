import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

// Your production domain
const BASE_URL = 'https://pipsplit.com';

// Static pages outside the prerendered routes that belong in the sitemap.
const EXTRA_FILES = ['privacy-policy.html'];

const CANONICAL = /<link rel="canonical" href="([^"]+)"/;

function* prerenderedPages(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* prerenderedPages(path);
    } else if (entry.name === 'index.html') {
      yield path;
    }
  }
}

/**
 * The sitemap's URLs, read from the prerendered pages in `outputDir`: a page
 * at `<path>/index.html` is listed as `<baseUrl>/<path>/` only when that is
 * its own canonical URL, so duplicates (such as /home, whose canonical is the
 * root) and pages without a canonical stay out. Firebase Hosting serves these
 * directories at their trailing-slash URL. No route list to keep in sync:
 * PageTitleStrategyService decides each page's canonical.
 */
export function collectSitemapUrls(outputDir, baseUrl) {
  const urls = [];
  for (const file of prerenderedPages(outputDir)) {
    const dirPath = relative(outputDir, join(file, '..')).split(sep).join('/');
    const ownUrl = dirPath ? `${baseUrl}/${dirPath}/` : `${baseUrl}/`;
    const canonical = readFileSync(file, 'utf8').match(CANONICAL)?.[1];
    if (canonical === ownUrl) urls.push(ownUrl);
  }
  urls.sort();
  for (const name of EXTRA_FILES) {
    if (existsSync(join(outputDir, name))) urls.push(`${baseUrl}/${name}`);
  }
  // The root sorts first already (`${baseUrl}/` prefixes every other URL).
  return urls;
}

/** The sitemap XML. Google ignores priority and changefreq, so neither is written. */
export function buildSitemap(urls, lastmod) {
  const entries = urls
    .map(
      (url) => `  <url>
    <loc>${url}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>`;
}

function generateRobotsTxt() {
  return `# robots.txt for ${BASE_URL}
User-agent: *
Allow: /
# Disallow authenticated routes
Disallow: /administration/
Disallow: /expenses/
Disallow: /analysis/
Disallow: /memorized/
Disallow: /auth/account
Disallow: /auth/reset-password
Disallow: /auth/account-action
Disallow: /auth/confirm-group-email

# Sitemap location
Sitemap: ${BASE_URL}/sitemap.xml
`;
}

function main() {
  // Angular's output directory, after `ng build` has prerendered the pages.
  const outputDir = join(process.cwd(), 'dist', 'browser');
  const lastmod = new Date().toISOString().split('T')[0];
  const urls = collectSitemapUrls(outputDir, BASE_URL);

  writeFileSync(
    join(outputDir, 'sitemap.xml'),
    buildSitemap(urls, lastmod),
    'utf8'
  );
  console.log(`✓ sitemap.xml generated with ${urls.length} URLs`);

  writeFileSync(join(outputDir, 'robots.txt'), generateRobotsTxt(), 'utf8');
  console.log('✓ robots.txt generated successfully');

  console.log(`\nFiles generated in: ${outputDir}`);
}

// Run only when executed directly (node scripts/generate-sitemap.js), not
// when the tests import the functions above.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error('Error generating sitemap:', error);
    process.exit(1);
  }
}
