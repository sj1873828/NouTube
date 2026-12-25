import { isCustomServiceHost, type CustomService, type ServiceGroup } from './custom-services'

const SUPPORTED_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'])

// extraHosts: dominios raíz de los grupos propios de Ángel (twitch.tv…).
// Solo ese dominio y sus subdominios navegan dentro; el resto se abre fuera.
export function isSupportedUrl(value: string, extraHosts: string[] = [], services?: Array<ServiceGroup | CustomService>) {
  try {
    const url = new URL(value.replace('noutube://', 'https://'))
    if (!['http:', 'https:'].includes(url.protocol)) return false
    if (SUPPORTED_HOSTS.has(url.host)) return true
    const host = url.host.toLowerCase()
    if (extraHosts.some((root) => host === root || host.endsWith(`.${root}`))) return true
    return services ? isCustomServiceHost(host, services) : false
  } catch {
    return false
  }
}

export function normalizeSupportedUrl(value: string) {
  return value.replace('noutube://', 'https://')
}

/* youtu.be only redirects to the watch page. Nothing that decides where a link
 * belongs recognises it as a video until it has been spelled out. */
export function expandShortUrl(value: string) {
  try {
    const url = new URL(value)
    const id = url.host === 'youtu.be' ? url.pathname.split('/').filter(Boolean)[0] : ''
    if (!id) {
      return value
    }
    const watch = new URL('https://www.youtube.com/watch')
    watch.searchParams.set('v', id)
    // The start time and the playlist ride along on the share link.
    url.searchParams.forEach((param, key) => {
      if (key !== 'v') {
        watch.searchParams.set(key, param)
      }
    })
    return watch.href
  } catch {
    return value
  }
}
