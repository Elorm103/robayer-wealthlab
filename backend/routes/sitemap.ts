/**
 * GET /sitemap.xml — the repository's sitemap.xml plus every published
 * article and active book in the database.
 *
 * The file alone went stale: by December 2026 it listed 1 of 37 articles
 * and missed a book, because articles and books are published from the
 * admin, not by editing the repository. sitemap.xml stays the source for
 * static pages (bundled as text, the same way routes/home.ts bundles
 * index.html); anything published from the admin is added here, so
 * nothing has to be remembered.
 */

import type { Env } from '../worker/env';
import type { Logger } from '../utils/logger';
import staticSitemap from '../../sitemap.xml';

const SITE_ORIGIN = 'https://robayerwealthlab.com';

function urlEntry(path: string, updatedAt: string): string {
  return `  <url>\n    <loc>${SITE_ORIGIN}${path}</loc>\n    <lastmod>${updatedAt.slice(0, 10)}</lastmod>\n  </url>`;
}

export async function handleSitemap(_request: Request, env: Env, logger: Logger): Promise<Response> {
  let xml = staticSitemap;

  try {
    const [posts, products] = await env.DB.batch<{ slug: string; updatedAt: string }>([
      env.DB.prepare(`SELECT slug, updated_at AS updatedAt FROM blog_posts WHERE status = 'published' AND deleted_at IS NULL ORDER BY slug`),
      env.DB.prepare(`SELECT slug, updated_at AS updatedAt FROM products WHERE status = 'active' AND deleted_at IS NULL ORDER BY slug`),
    ]);

    const entries = [
      ...products.results.map((row) => ({ path: `/books/${encodeURIComponent(row.slug)}/`, updatedAt: row.updatedAt })),
      ...posts.results.map((row) => ({ path: `/blog/${encodeURIComponent(row.slug)}/`, updatedAt: row.updatedAt })),
    ]
      .filter((entry) => !staticSitemap.includes(`<loc>${SITE_ORIGIN}${entry.path}</loc>`))
      .map((entry) => urlEntry(entry.path, entry.updatedAt));

    if (entries.length > 0) xml = staticSitemap.replace('</urlset>', `${entries.join('\n')}\n</urlset>`);
  } catch (err) {
    // A short sitemap is better for search engines than an error page.
    logger.error('sitemap.database_read_failed', { error: err instanceof Error ? err.message : String(err) });
  }

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
