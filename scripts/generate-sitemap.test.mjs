import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildSitemap, collectSitemapUrls } from './generate-sitemap.js';

const BASE = 'https://pipsplit.com';

let dir;

function page(relPath, canonical) {
  const file = join(dir, relPath);
  mkdirSync(dirname(file), { recursive: true });
  const link = canonical ? `<link rel="canonical" href="${canonical}">` : '';
  writeFileSync(file, `<!doctype html><html><head>${link}</head></html>`);
}

describe('collectSitemapUrls', () => {
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'sitemap-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('keeps pages whose canonical is their own URL, root first', () => {
    page('help/settling-up/index.html', `${BASE}/help/settling-up/`);
    page('index.html', `${BASE}/`);
    page('help/index.html', `${BASE}/help/`);

    assert.deepEqual(collectSitemapUrls(dir, BASE), [
      `${BASE}/`,
      `${BASE}/help/`,
      `${BASE}/help/settling-up/`,
    ]);
  });

  it('drops a page whose canonical points elsewhere', () => {
    page('index.html', `${BASE}/`);
    page('home/index.html', `${BASE}/`);

    assert.deepEqual(collectSitemapUrls(dir, BASE), [`${BASE}/`]);
  });

  it('drops a page with no canonical', () => {
    page('index.html', `${BASE}/`);
    page('orphan/index.html', null);

    assert.deepEqual(collectSitemapUrls(dir, BASE), [`${BASE}/`]);
  });

  it('ignores index.csr.html', () => {
    page('index.html', `${BASE}/`);
    page('index.csr.html', `${BASE}/`);

    assert.deepEqual(collectSitemapUrls(dir, BASE), [`${BASE}/`]);
  });

  it('adds privacy-policy.html when present', () => {
    page('index.html', `${BASE}/`);
    writeFileSync(join(dir, 'privacy-policy.html'), '<html></html>');

    assert.deepEqual(collectSitemapUrls(dir, BASE), [
      `${BASE}/`,
      `${BASE}/privacy-policy.html`,
    ]);
  });
});

describe('buildSitemap', () => {
  it('writes one url element per URL with lastmod', () => {
    const xml = buildSitemap([`${BASE}/`, `${BASE}/help/`], '2026-12-17');

    assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
    assert.equal(xml.match(/<url>/g).length, 2);
    assert.match(
      xml,
      /<url>\s*<loc>https:\/\/pipsplit\.com\/help\/<\/loc>\s*<lastmod>2026-12-17<\/lastmod>\s*<\/url>/
    );
    assert.doesNotMatch(xml, /priority|changefreq/);
  });
});
