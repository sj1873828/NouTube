import AsyncStorage from '@react-native-async-storage/async-storage'
import { createSettingsBackup, applySettingsBackup, parseSettingsBackup } from './settings-transfer'
import { bookmarks$ } from '@/states/bookmarks'
import { folders$ } from '@/states/folders'
import { feeds$ } from '@/states/feeds'

export interface WebDavConfig { url: string; username: string; password: string }
const KEY = 'wdtube-webdav'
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
