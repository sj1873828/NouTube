// Servicios web propios de Ángel (Twitch, etc.): nombre + URL, sin límite.
// Se guardan en los ajustes, así que viajan en la sincronización WebDAV.
// Autor: Ángel
export interface CustomService {
  id: string
  name: string
  url: string
}

const SECOND_LEVEL = new Set(['co', 'com', 'net', 'org', 'gob', 'gov', 'ac'])

/** Dominio raíz aproximado: m.twitch.tv -> twitch.tv; www.bbc.co.uk -> bbc.co.uk */
export function rootDomain(host: string): string {
  const parts = host.toLowerCase().split('.').filter(Boolean)
  if (parts.length <= 2) return parts.join('.')
  const last = parts[parts.length - 1]
  const second = parts[parts.length - 2]
  if (last.length === 2 && SECOND_LEVEL.has(second) && parts.length >= 3) {
    return parts.slice(-3).join('.')
  }
  return parts.slice(-2).join('.')
}

export function normalizeServiceUrl(value: string): string {
  const raw = value.trim()
  if (!raw) return ''
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  try {
    const url = new URL(withScheme)
    if (!['http:', 'https:'].includes(url.protocol) || !url.host.includes('.')) return ''
    return url.href
  } catch {
    return ''
  }
}

export function sanitizeCustomServices(value: unknown): CustomService[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: CustomService[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const { id, name, url } = item as Partial<CustomService>
    const cleanUrl = typeof url === 'string' ? normalizeServiceUrl(url) : ''
    const cleanName = typeof name === 'string' ? name.trim() : ''
    if (!cleanUrl || !cleanName) continue
    const cleanId = typeof id === 'string' && id ? id : cleanUrl
    if (seen.has(cleanId)) continue
    seen.add(cleanId)
    result.push({ id: cleanId, name: cleanName.slice(0, 60), url: cleanUrl })
  }
  return result
}

/** Dominios raíz permitidos dentro de la app por los servicios propios. */
export function customServiceHosts(services: CustomService[] | undefined): string[] {
  const hosts = new Set<string>()
  for (const service of services || []) {
    try {
      hosts.add(rootDomain(new URL(service.url).host))
    } catch {}
  }
  return [...hosts]
}

export function isCustomServiceHost(host: string, services: CustomService[] | undefined): boolean {
  const clean = host.toLowerCase()
  return customServiceHosts(services).some((root) => clean === root || clean.endsWith(`.${root}`))
}

export function isCustomServiceUrl(value: string, services: CustomService[] | undefined): boolean {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && isCustomServiceHost(url.host, services)
  } catch {
    return false
  }
}
