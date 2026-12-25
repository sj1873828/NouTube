// Grupos de servicios web propios de Ángel (Twitch, etc.).
//
// Cada grupo tiene nombre, un interruptor visible/oculto y tantas sub-URL
// (nombre + URL) como se quiera. Las sub-URL de un grupo comparten caché,
// cookies y sesión entre sí; cada grupo está aislado de los demás (perfil
// AndroidX WebKit en Android, partición persistente de Electron en
// escritorio). YouTube y YouTube Music forman su propio grupo, el de
// siempre, para conservar su sesión actual tal cual.
//
// Se guardan en los ajustes, así que viajan en la sincronización WebDAV.
// Los servicios planos de la versión anterior (nombre + URL) se migran a
// grupos de una sola sub-URL, y la lista plana se sigue exportando en los
// ajustes para que un cliente antiguo vea los servicios visibles.
// Autor: Ángel

export interface CustomService {
  id: string
  name: string
  url: string
}

export interface ServiceSubUrl {
  id: string
  name: string
  url: string
}

export interface ServiceGroup {
  id: string
  name: string
  // Oculto: no aparece en el selector principal, pero sigue en Ajustes,
  // desde donde se puede volver a mostrar (y abrir).
  hidden: boolean
  urls: ServiceSubUrl[]
}

/** Grupo de YouTube + YouTube Music: el perfil/partición de siempre. */
export const YOUTUBE_GROUP_ID = 'youtube'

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

const cleanName = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 60) : '')

export function sanitizeCustomServices(value: unknown): CustomService[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: CustomService[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const { id, name, url } = item as Partial<CustomService>
    const cleanUrl = typeof url === 'string' ? normalizeServiceUrl(url) : ''
    const cleanServiceName = cleanName(name)
    if (!cleanUrl || !cleanServiceName) continue
    const cleanId = typeof id === 'string' && id ? id : cleanUrl
    if (seen.has(cleanId)) continue
    seen.add(cleanId)
    result.push({ id: cleanId, name: cleanServiceName, url: cleanUrl })
  }
  return result
}

function sanitizeSubUrls(value: unknown): ServiceSubUrl[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: ServiceSubUrl[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const { id, name, url } = item as Partial<ServiceSubUrl>
    const cleanUrl = typeof url === 'string' ? normalizeServiceUrl(url) : ''
    const cleanSubName = cleanName(name)
    if (!cleanUrl || !cleanSubName) continue
    const cleanId = typeof id === 'string' && id ? id : cleanUrl
    if (seen.has(cleanId)) continue
    seen.add(cleanId)
    result.push({ id: cleanId, name: cleanSubName, url: cleanUrl })
  }
  return result
}

/** Migración: cada servicio plano pasa a ser un grupo visible de una sub-URL. */
export function migrateCustomServicesToGroups(services: CustomService[] | undefined): ServiceGroup[] {
  return sanitizeCustomServices(services).map((service) => ({
    id: service.id,
    name: service.name,
    hidden: false,
    urls: [{ id: service.id, name: service.name, url: service.url }],
  }))
}

/**
 * Grupos saneados. Si `value` no es una lista (ajustes antiguos o de un
 * cliente sin grupos), se migran los servicios planos de `legacyServices`.
 * Una lista vacía es una lista válida: no resucita los servicios antiguos.
 */
export function sanitizeServiceGroups(value: unknown, legacyServices?: unknown): ServiceGroup[] {
  if (!Array.isArray(value)) {
    return migrateCustomServicesToGroups(sanitizeCustomServices(legacyServices))
  }
  const seen = new Set<string>()
  const result: ServiceGroup[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const group = item as Partial<ServiceGroup>
    const name = cleanName(group.name)
    const urls = sanitizeSubUrls(group.urls)
    if (!name || !urls.length) continue
    const id = typeof group.id === 'string' && group.id ? group.id : urls[0].id
    if (id === YOUTUBE_GROUP_ID || seen.has(id)) continue
    seen.add(id)
    result.push({ id, name, hidden: group.hidden === true, urls })
  }
  return result
}

/**
 * Lista plana equivalente para clientes antiguos: solo grupos visibles,
 * para que un grupo oculto no reaparezca en un cliente sin grupos.
 */
export function flattenServiceGroups(groups: ServiceGroup[] | undefined): CustomService[] {
  const result: CustomService[] = []
  for (const group of groups || []) {
    if (group.hidden) continue
    for (const sub of group.urls) {
      result.push({
        id: sub.id,
        name: group.urls.length > 1 && sub.name !== group.name ? `${group.name} — ${sub.name}` : group.name,
        url: sub.url,
      })
    }
  }
  return result
}

export function visibleServiceGroups(groups: ServiceGroup[] | undefined): ServiceGroup[] {
  return (groups || []).filter((group) => !group.hidden)
}

type ServicesOrGroups = Array<ServiceGroup | CustomService> | undefined

const urlsOf = (item: ServiceGroup | CustomService): string[] =>
  'urls' in item && Array.isArray(item.urls) ? item.urls.map((sub) => sub.url) : [(item as CustomService).url]

/** Dominios raíz permitidos dentro de la app por los grupos propios. */
export function customServiceHosts(services: ServicesOrGroups): string[] {
  const hosts = new Set<string>()
  for (const item of services || []) {
    for (const url of urlsOf(item)) {
      try {
        hosts.add(rootDomain(new URL(url).host))
      } catch {}
    }
  }
  return [...hosts]
}

export function groupHosts(group: ServiceGroup): string[] {
  return customServiceHosts([group])
}

export function isCustomServiceHost(host: string, services: ServicesOrGroups): boolean {
  const clean = host.toLowerCase()
  return customServiceHosts(services).some((root) => clean === root || clean.endsWith(`.${root}`))
}

export function isCustomServiceUrl(value: string, services: ServicesOrGroups): boolean {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && isCustomServiceHost(url.host, services)
  } catch {
    return false
  }
}

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'])

export function isYouTubeHost(host: string): boolean {
  const clean = host.toLowerCase()
  return YOUTUBE_HOSTS.has(clean) || clean.endsWith('.youtube.com')
}

/**
 * Grupo al que pertenece una URL. Varios grupos pueden compartir dominio
 * (dos cuentas del mismo servicio), así que el grupo actual manda cuando
 * también coincide; si no, el primer grupo visible que coincida, y si no
 * hay ninguno visible, el primero que coincida. YouTube/YouTube Music son
 * siempre su grupo. Un dominio ajeno (p. ej. el login de Google de un
 * servicio) se queda en el grupo actual para no perder su sesión.
 */
export function resolveGroupIdForUrl(
  value: string,
  groups: ServiceGroup[] | undefined,
  preferredGroupId?: string,
): string {
  let host = ''
  try {
    host = new URL(value).host.toLowerCase()
  } catch {
    return preferredGroupId || YOUTUBE_GROUP_ID
  }
  const matching = (groups || []).filter((group) =>
    groupHosts(group).some((root) => host === root || host.endsWith(`.${root}`)),
  )
  if (matching.length) {
    if (preferredGroupId && matching.some((group) => group.id === preferredGroupId)) {
      return preferredGroupId
    }
    return (matching.find((group) => !group.hidden) || matching[0]).id
  }
  if (isYouTubeHost(host)) return YOUTUBE_GROUP_ID
  return preferredGroupId || YOUTUBE_GROUP_ID
}

/**
 * Nombre del perfil AndroidX WebKit de un grupo ('' para YouTube: el
 * perfil por defecto de siempre, sin tocar su sesión). Determinista a
 * partir del id del grupo, con hash para que ids parecidos no colisionen
 * al sanearlos.
 */
export function groupProfileName(groupId: string | undefined): string {
  if (!groupId || groupId === YOUTUBE_GROUP_ID) return ''
  let hash = 0x811c9dc5
  for (let i = 0; i < groupId.length; i++) {
    hash ^= groupId.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  const clean = groupId.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 48)
  return `wdtube-group-${clean}-${hash.toString(16).padStart(8, '0')}`
}

/** Partición persistente de Electron de un grupo (la de siempre en YouTube). */
export function groupPartition(groupId: string | undefined): string {
  const profile = groupProfileName(groupId)
  return profile ? `persist:${profile}` : 'persist:webview'
}

export function isGroupPartition(value: unknown): value is string {
  return typeof value === 'string' && /^persist:wdtube-group-[A-Za-z0-9_-]+-[0-9a-f]{8}$/.test(value)
}

/** Dominios por grupo, para que la vista nativa sepa cuándo un enlace
 *  pertenece a otro grupo y debe cambiar de perfil/partición. */
export function serviceGroupHostsJson(groups: ServiceGroup[] | undefined): string {
  return JSON.stringify((groups || []).map((group) => ({ id: group.id, hosts: groupHosts(group) })))
}
