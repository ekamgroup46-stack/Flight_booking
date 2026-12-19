import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { canonicalUrl, DEFAULT_IMAGE, isIndexable, SEO_PAGES, SITE_URL, structuredData } from '@/config/seo'

/** Finds or makes one <meta>/<link> in <head>, so each navigation updates it in place. */
function headTag(selector: string, make: () => HTMLElement): HTMLElement {
  return document.head.querySelector<HTMLElement>(selector) ?? document.head.appendChild(make())
}
function setMeta(attr: 'name' | 'property', key: string, content: string) {
  const el = headTag(`meta[${attr}="${key}"]`, () => {
    const m = document.createElement('meta')
    m.setAttribute(attr, key)
    return m
  })
  el.setAttribute('content', content)
}

/**
 * Search engine and AI answer engine tags for the current address (src/config/seo.ts): description, canonical,
 * social cards, structured data, and "noindex" for personal pages, search results and unknown addresses. Page titles
 * stay with each page (useDocumentTitle).
 */
export function Seo() {
  const { pathname } = useLocation()
  useEffect(() => {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
    const page = SEO_PAGES[path]
    const indexable = isIndexable(path)
    setMeta('name', 'robots', indexable ? 'index, follow, max-image-preview:large' : 'noindex, follow')
    if (page) {
      setMeta('name', 'description', page.description)
      setMeta('property', 'og:title', page.title)
      setMeta('property', 'og:description', page.description)
    }
    setMeta('property', 'og:url', canonicalUrl(page ? path : '/'))
    setMeta('property', 'og:image', `${SITE_URL}${DEFAULT_IMAGE}`)
    // a page kept out of search names no canonical: it isn't a copy of another page
    if (indexable) (headTag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' })) as HTMLLinkElement).href = canonicalUrl(path)
    else document.head.querySelector('link[rel="canonical"]')?.remove()
    const ld = headTag('script#structured-data', () => Object.assign(document.createElement('script'), { id: 'structured-data', type: 'application/ld+json' }))
    const graph = indexable ? structuredData(path) : []
    ld.textContent = graph.length ? JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }) : ''
  }, [pathname])
  return null
}

