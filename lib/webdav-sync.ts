import AsyncStorage from '@react-native-async-storage/async-storage'
import { createSettingsBackup, applySettingsBackup, parseSettingsBackup } from './settings-transfer'
import { bookmarks$ } from '@/states/bookmarks'
import { folders$ } from '@/states/folders'
import { feeds$ } from '@/states/feeds'

export interface WebDavConfig { url: string; username: string; password: string }
const KEY = 'wdtube-webdav'
const LAST_SYNC_KEY = 'wdtube-webdav-last-sync'
export const loadLastSync = async (): Promise<string> => (await AsyncStorage.getItem(LAST_SYNC_KEY)) || ''
export const loadWebDav = async (): Promise<WebDavConfig> => {
  try { return { url: '', username: '', password: '', ...JSON.parse((await AsyncStorage.getItem(KEY)) || '{}') } }
  catch { return { url: '', username: '', password: '' } }
}
export const saveWebDav = (c: WebDavConfig) => AsyncStorage.setItem(KEY, JSON.stringify(c))
const target = (url: string) => {
  const u = url.trim().replace(/\/$/, '')
  if (!/^https?:\/\//i.test(u)) throw new Error('La URL debe empezar por http:// o https://')
  return u.endsWith('.json') ? u : `${u}/wdtube-config.json`
}
const headers = (c: WebDavConfig) => ({
  Authorization: `Basic ${btoa(`${c.username}:${c.password}`)}`,
  'Content-Type': 'application/json',
})
export const exportConfigJson = () => JSON.stringify({
  kind: 'wdtube-config', version: 1, exportedAt: new Date().toISOString(),
  settingsBackup: createSettingsBackup(),
  bookmarks: bookmarks$.bookmarks.get(), folders: folders$.folders.get(),
  feeds: feeds$.feeds.get(), feedBookmarks: feeds$.bookmarks.get(),
}, null, 2)
export const importConfigJson = (text: string) => {
  const data = JSON.parse(text)
  if (data.kind !== 'wdtube-config') throw new Error('No es un archivo de configuración de wdTube')
  if (data.settingsBackup) applySettingsBackup(parseSettingsBackup(JSON.stringify(data.settingsBackup)))
  if (Array.isArray(data.bookmarks)) bookmarks$.bookmarks.set(data.bookmarks)
  if (Array.isArray(data.folders)) folders$.folders.set(data.folders)
  if (Array.isArray(data.feeds)) feeds$.feeds.set(data.feeds)
  if (Array.isArray(data.feedBookmarks)) feeds$.bookmarks.set(data.feedBookmarks)
}
export const exportToWebDav = async (c: WebDavConfig) => {
  await saveWebDav(c)
  const res = await fetch(target(c.url), { method: 'PUT', headers: headers(c), body: exportConfigJson() })
  if (!res.ok) throw new Error(`WebDAV: HTTP ${res.status}`)
}
export const importFromWebDav = async (c: WebDavConfig) => {
  await saveWebDav(c)
  const res = await fetch(target(c.url), { method: 'GET', headers: headers(c) })
  if (!res.ok) throw new Error(`WebDAV: HTTP ${res.status}`)
  importConfigJson(await res.text())
}

const folderTarget = (url: string) => {
  const u = url.trim().replace(/\/$/, '')
  if (!/^https?:\/\//i.test(u)) throw new Error('La URL debe empezar por http:// o https://')
  return u.endsWith('.json') ? u.slice(0, u.lastIndexOf('/')) : u
}
export const testWebDav = async (c: WebDavConfig) => {
  const res = await fetch(folderTarget(c.url), {
    method: 'PROPFIND',
    headers: { ...headers(c), Depth: '0' },
  })
  if (res.status === 401 || res.status === 403) throw new Error('Credenciales WebDAV rechazadas (HTTP ' + res.status + ')')
  if (res.status === 404) throw new Error('La carpeta WebDAV no existe (HTTP 404)')
  if (!res.ok && res.status !== 207) throw new Error(`WebDAV: HTTP ${res.status}`)
}
const mergeById = <T extends { id: string; updated_at?: string | Date }>(local: T[], remote: T[]): T[] => {
  const byId = new Map<string, T>()
  for (const item of [...remote, ...local]) {
    const prev = byId.get(item.id)
    if (!prev || new Date(item.updated_at || 0).getTime() >= new Date(prev.updated_at || 0).getTime()) {
      byId.set(item.id, item)
    }
  }
  return [...byId.values()]
}

export interface SyncResult {
  // 'server': cliente nuevo/vacío, mandó el servidor y no se subió nada.
  // 'created': no había archivo y se creó (solo tras confirmación).
  // 'merged': fusión normal con copia .bak previa en el servidor.
  mode: 'server' | 'created' | 'merged'
  bookmarks: number
  folders: number
  feeds: number
  services: number
  serverExportedAt: string
}

export class WebDavFileMissingError extends Error {
  constructor() {
    super('No existe wdtube-config.json en esa carpeta WebDAV')
    this.name = 'WebDavFileMissingError'
  }
}

const counts = (data: any): Omit<SyncResult, 'mode' | 'serverExportedAt'> => ({
  bookmarks: Array.isArray(data?.bookmarks) ? data.bookmarks.length : 0,
  folders: Array.isArray(data?.folders) ? data.folders.length : 0,
  feeds: Array.isArray(data?.feeds) ? data.feeds.length : 0,
  services: Array.isArray(data?.settingsBackup?.settings?.serviceGroups)
    ? data.settingsBackup.settings.serviceGroups.length
    : Array.isArray(data?.settingsBackup?.settings?.customServices)
      ? data.settingsBackup.settings.customServices.length
      : 0,
})

const localIsEmpty = () =>
  bookmarks$.bookmarks.get().length === 0 &&
  folders$.folders.get().length === 0 &&
  feeds$.feeds.get().length === 0

const applyRemote = (data: any, replace: boolean) => {
  if (data.settingsBackup) applySettingsBackup(parseSettingsBackup(JSON.stringify(data.settingsBackup)))
  if (Array.isArray(data.bookmarks)) {
    bookmarks$.bookmarks.set(replace ? data.bookmarks : mergeById(bookmarks$.bookmarks.get() as never[], data.bookmarks))
  }
  if (Array.isArray(data.folders)) {
    folders$.folders.set(replace ? data.folders : mergeById(folders$.folders.get() as never[], data.folders))
  }
  if (Array.isArray(data.feeds)) {
    if (replace) {
      feeds$.feeds.set(data.feeds)
    } else {
      const ids = new Set(feeds$.feeds.get().map((f) => f.id))
      feeds$.feeds.set([...feeds$.feeds.get(), ...data.feeds.filter((f: { id: string }) => !ids.has(f.id))])
    }
  }
  if (Array.isArray(data.feedBookmarks)) {
    feeds$.bookmarks.set(replace ? data.feedBookmarks : mergeById(feeds$.bookmarks.get() as never[], data.feedBookmarks))
  }
}

const bakTarget = (url: string) => target(url).replace(/\.json$/, '.bak.json')

export const syncWebDav = async (
  c?: WebDavConfig,
  options: { createIfMissing?: boolean } = {},
): Promise<SyncResult> => {
  const cfg = c || (await loadWebDav())
  if (!cfg.url) throw new Error('Configura primero tu WebDAV')
  await saveWebDav(cfg)
  const neverSynced = !(await AsyncStorage.getItem(LAST_SYNC_KEY))
  const res = await fetch(target(cfg.url), { method: 'GET', headers: headers(cfg) })
  if (res.status === 404) {
    // Nunca crear en silencio: puede ser la carpeta equivocada y un cliente
    // nuevo parecería sincronizado sin haber cargado nada.
    if (!options.createIfMissing) throw new WebDavFileMissingError()
    const put = await fetch(target(cfg.url), { method: 'PUT', headers: headers(cfg), body: exportConfigJson() })
    if (!put.ok) throw new Error(`WebDAV: HTTP ${put.status}`)
    await AsyncStorage.setItem(LAST_SYNC_KEY, new Date().toISOString())
    return { mode: 'created', ...counts(JSON.parse(exportConfigJson())), serverExportedAt: '' }
  }
  if (!res.ok) throw new Error(`WebDAV: HTTP ${res.status}`)
  const remoteText = await res.text()
  const data = JSON.parse(remoteText)
  if (data.kind !== 'wdtube-config') throw new Error('No es un archivo de configuración de wdTube')
  const result: SyncResult = {
    mode: 'merged',
    ...counts(data),
    serverExportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
  }
  if (neverSynced || localIsEmpty()) {
    // Primera sincronización de un cliente vacío: manda el servidor,
    // reemplaza todo y NO sube nada (no pisa el archivo bueno).
    applyRemote(data, true)
    result.mode = 'server'
    await AsyncStorage.setItem(LAST_SYNC_KEY, new Date().toISOString())
    return result
  }
  // Copia de seguridad del archivo del servidor antes de re-subir la fusión.
  const bak = await fetch(bakTarget(cfg.url), { method: 'PUT', headers: headers(cfg), body: remoteText })
  if (!bak.ok) throw new Error(`WebDAV (copia .bak): HTTP ${bak.status}`)
  applyRemote(data, false)
  const put = await fetch(target(cfg.url), { method: 'PUT', headers: headers(cfg), body: exportConfigJson() })
  if (!put.ok) throw new Error(`WebDAV: HTTP ${put.status}`)
  await AsyncStorage.setItem(LAST_SYNC_KEY, new Date().toISOString())
  return result
}
export const acceptWebDav = async (c: WebDavConfig, options: { createIfMissing?: boolean } = {}) => {
  await testWebDav(c)
  return syncWebDav(c, options)
}
