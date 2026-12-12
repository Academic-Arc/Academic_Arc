import { useEffect } from 'react'

export const SITE_URL = 'https://academicarc.in'
export const SITE_NAME = 'Academic Arc'
export const DEFAULT_TITLE =
  'Academic Arc – Student Creativity, Writing, Poetry & Art'
export const DEFAULT_DESCRIPTION =
  "India's first student talent showcase — more than a magazine. Create, share and inspire with Academic Arc."
export const DEFAULT_IMAGE = `${SITE_URL}/academic-arc-og.png`

function upsertMeta(selector, attributes) {
  let element = document.head.querySelector(selector)
  if (!element) {
    element = document.createElement('meta')
    document.head.appendChild(element)
  }
  Object.entries(attributes).forEach(([key, value]) => {
    element.setAttribute(key, value)
  })
}

function upsertLink(rel, href) {
  let element = document.head.querySelector(`link[rel="${rel}"]`)
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', rel)
    document.head.appendChild(element)
  }
  element.setAttribute('href', href)
}

function clearDynamicJsonLd() {
  const existing = document.head.querySelectorAll('script[data-seo-jsonld="true"]')
  existing.forEach((node) => node.remove())
}

function injectJsonLd(schemas) {
  clearDynamicJsonLd()
  if (!schemas) return

  const list = Array.isArray(schemas) ? schemas.filter(Boolean) : [schemas]
  list.forEach((schema) => {
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.setAttribute('data-seo-jsonld', 'true')
    script.textContent = JSON.stringify(schema)
    document.head.appendChild(script)
  })
}

export function buildBreadcrumbSchema(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  }
}

export function applySEO({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  path = '/',
  canonicalUrl,
  image = DEFAULT_IMAGE,
  type = 'website',
  noindex = false,
  jsonLd = null,
} = {}) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const resolvedCanonical = canonicalUrl || `${SITE_URL}${normalizedPath}`
  const resolvedImage = image || DEFAULT_IMAGE

  document.title = title

  upsertMeta('meta[name="description"]', {
    name: 'description',
    content: description,
  })

  upsertMeta('meta[name="robots"]', {
    name: 'robots',
    content: noindex ? 'noindex, nofollow' : 'index, follow',
  })

  upsertLink('canonical', resolvedCanonical)

  // Open Graph
  upsertMeta('meta[property="og:site_name"]', {
    property: 'og:site_name',
    content: SITE_NAME,
  })
  upsertMeta('meta[property="og:title"]', {
    property: 'og:title',
    content: title,
  })
  upsertMeta('meta[property="og:description"]', {
    property: 'og:description',
    content: description,
  })
  upsertMeta('meta[property="og:url"]', {
    property: 'og:url',
    content: resolvedCanonical,
  })
  upsertMeta('meta[property="og:type"]', {
    property: 'og:type',
    content: type,
  })
  upsertMeta('meta[property="og:image"]', {
    property: 'og:image',
    content: resolvedImage,
  })

  // Twitter Card
  upsertMeta('meta[name="twitter:card"]', {
    name: 'twitter:card',
    content: 'summary_large_image',
  })
  upsertMeta('meta[name="twitter:title"]', {
    name: 'twitter:title',
    content: title,
  })
  upsertMeta('meta[name="twitter:description"]', {
    name: 'twitter:description',
    content: description,
  })
  upsertMeta('meta[name="twitter:image"]', {
    name: 'twitter:image',
    content: resolvedImage,
  })

  injectJsonLd(jsonLd)
}

export function useSEO(options) {
  const {
    title,
    description,
    path,
    canonicalUrl,
    image,
    type,
    noindex,
    jsonLd,
  } = options || {}

  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : ''

  useEffect(() => {
    applySEO({
      title,
      description,
      path,
      canonicalUrl,
      image,
      type,
      noindex,
      jsonLd: serializedJsonLd ? JSON.parse(serializedJsonLd) : null,
    })

    return () => {
      clearDynamicJsonLd()
    }
  }, [
    title,
    description,
    path,
    canonicalUrl,
    image,
    type,
    noindex,
    serializedJsonLd,
  ])
}
