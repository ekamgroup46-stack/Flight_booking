import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, runnerImport, type Plugin } from 'vite'

// The API in backend/ (npm run dev there). Same address for the browser, so its guest cookie just works.
const proxy = { '/api': { target: 'http://127.0.0.1:8080' } }
const src = fileURLToPath(new URL('./src', import.meta.url))

/** The parts of src/config/seo.ts the build uses (read through Vite, so the website's TypeScript stays its own). */
interface SeoModule {
  SITE_URL: string
  SITE_NAME: string
  DEFAULT_IMAGE: string
  SEO_PAGES: Record<string, { title: string; description: string; h1: string; intro: string; faqs?: string; changefreq?: string; priority?: number }>
  PRIVATE_PREFIXES: string[]
  RESULTS_PATHS: string[]
  publishedFaqs: (key?: string) => { q: string; a: string }[]
  structuredData: (path: string) => object[]
  canonicalUrl: (path: string) => string
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * Search engines and AI crawlers (most don't run JavaScript): after the build, every public address gets its own HTML
 * file with its title, description, canonical, social tags, structured data and a readable summary inside #root
 * (React replaces it on start). Cloudflare serves flights.html at /flights. Also writes sitemap.xml, robots.txt and
 * llms.txt, all from src/config/seo.ts.
 */
function seoPages(): Plugin {
  let outDir = 'dist'
  return {
    name: 'ekam-seo-pages',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      const { module: seo } = await runnerImport<SeoModule>(resolve(src, 'config/seo.ts'), { resolve: { alias: { '@': src } }, logLevel: 'error' })
      const { SITE_URL, SITE_NAME, SEO_PAGES } = seo
      const template = readFileSync(resolve(outDir, 'index.html'), 'utf8')
      // pages taken out of SEO_PAGES (cabs and cargo, hidden for now) are skipped
      const nav = ['/', '/flights', '/trains', '/buses', '/cabs', '/cargo', '/offers', '/support', '/about'].filter((p) => p === '/' || p in SEO_PAGES)
      const links = nav.map((p) => `<a href="${p}">${esc(p === '/' ? 'Home' : SEO_PAGES[p].h1)}</a>`).join(' · ')

      for (const [path, page] of Object.entries(SEO_PAGES)) {
        const url = seo.canonicalUrl(path)
        const faqs = seo.publishedFaqs(page.faqs)
        const head = [
          `<title>${esc(page.title)}</title>`,
          `<meta name="description" content="${esc(page.description)}" />`,
          `<meta name="robots" content="index, follow, max-image-preview:large" />`,
          `<link rel="canonical" href="${url}" />`,
          `<meta property="og:site_name" content="${SITE_NAME}" />`,
          `<meta property="og:title" content="${esc(page.title)}" />`,
          `<meta property="og:description" content="${esc(page.description)}" />`,
          `<meta property="og:url" content="${url}" />`,
          `<meta property="og:image" content="${SITE_URL}${seo.DEFAULT_IMAGE}" />`,
          `<meta property="og:locale" content="en_IN" />`,
          `<meta name="twitter:card" content="summary_large_image" />`,
          `<script id="structured-data" type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': seo.structuredData(path) }).replace(/</g, '\\u003c')}</script>`,
        ].join('\n    ')
        const body = [
          `<div class="prerender">`,
          `<nav aria-label="Ekam">${links}</nav>`,
          `<h1>${esc(page.h1)}</h1>`,
          `<p>${esc(page.intro)}</p>`,
          faqs.length ? `<h2>Questions travellers ask</h2>\n<dl>${faqs.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join('')}</dl>` : '',
          `<p><a href="/policies/booking">Booking policy</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="/contact">Contact</a></p>`,
          `</div>`,
        ].join('\n')
        const html = template
          .replace(/<title>[\s\S]*?<\/title>/, '')
          .replace(/\s*<meta\s+name="description"[\s\S]*?\/>/, '')
          .replace(/\s*<meta property="og:(title|type|image)"[^>]*\/>/g, '')
          .replace('</head>', `    <meta property="og:type" content="website" />\n    ${head}\n  </head>`)
          .replace('<div id="root"></div>', `<div id="root">${body}</div>`)
        const file = resolve(outDir, path === '/' ? 'index.html' : `${path.slice(1)}.html`)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, html)
      }

      const today = new Date().toISOString().slice(0, 10)
      writeFileSync(
        resolve(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.entries(SEO_PAGES)
          .map(([path, p]) => `  <url><loc>${seo.canonicalUrl(path)}</loc><lastmod>${today}</lastmod>${p.changefreq ? `<changefreq>${p.changefreq}</changefreq>` : ''}${p.priority ? `<priority>${p.priority}</priority>` : ''}</url>`)
          .join('\n')}\n</urlset>\n`,
      )
      // every crawler, search and AI alike, reads the public pages; personal pages, search results and the API are off limits
      writeFileSync(
        resolve(outDir, 'robots.txt'),
        `User-agent: *\nAllow: /\n${[...seo.PRIVATE_PREFIXES, ...seo.RESULTS_PATHS, '/api/'].map((p) => `Disallow: ${p}`).join('\n')}\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
      )
      const section = (title: string, paths: string[]) => `## ${title}\n\n${paths.filter((p) => p in SEO_PAGES).map((p) => `- [${SEO_PAGES[p].h1}](${seo.canonicalUrl(p)}): ${SEO_PAGES[p].description}`).join('\n')}\n`
      const allFaqs = [...new Set(Object.values(SEO_PAGES).map((p) => p.faqs).filter(Boolean))].flatMap((k) => seo.publishedFaqs(k))
      writeFileSync(
        resolve(outDir, 'llms.txt'),
        [
          `# ${SITE_NAME}`,
          '',
          `> ${SEO_PAGES['/'].intro}`,
          '',
          `${SITE_NAME} (${SITE_URL}) is an online travel agent for India. Search and booking pages: flights, trains, buses, cabs and cargo, with one account, one checkout and My Bookings for every trip.`,
          '',
          section('Book', ['/flights', '/trains', '/buses', '/cabs', '/cargo']),
          section('Help', ['/cargo/track', '/offers', '/support', '/contact']),
          section('About and policies', ['/about', '/policies/booking', '/terms', '/privacy']),
          '## Questions travellers ask',
          '',
          allFaqs.map((f) => `- **${f.q}** ${f.a}`).join('\n'),
          '',
        ].join('\n'),
      )
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), seoPages()],
  resolve: {
    alias: {
      '@': src,
    },
  },
  server: {
    port: 5173,
    proxy,
    // the API's own code and local database: nothing the website should reload for
    watch: { ignored: ['**/backend/**'] },
  },
  preview: { proxy },
})
