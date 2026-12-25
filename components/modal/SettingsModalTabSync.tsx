import { useEffect, useState } from 'react'
import { TextInput, View, useColorScheme } from 'react-native'
import { NouText } from '../NouText'
import { NouButton } from '../button/NouButton'
import { loadWebDav, loadLastSync, testWebDav, acceptWebDav, syncWebDav, WebDavFileMissingError, type SyncResult, type WebDavConfig } from '@/lib/webdav-sync'
import { showConfirm } from '@/lib/confirm'

export const SettingsModalTabSync = () => {
  const dark = useColorScheme() !== 'light'
  const [cfg, setCfg] = useState<WebDavConfig>({ url: '', username: '', password: '' })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [lastSync, setLastSync] = useState('')
  useEffect(() => { void loadWebDav().then(setCfg); void loadLastSync().then(setLastSync) }, [])
  const describe = (r: SyncResult) => {
    const fecha = r.serverExportedAt
      ? ` Archivo del servidor: ${new Intl.DateTimeFormat('es-ES', { dateStyle: 'full', timeStyle: 'medium' }).format(new Date(r.serverExportedAt))}.`
      : ''
    const cargado = `${r.bookmarks} marcadores, ${r.folders} carpetas, ${r.feeds} feeds y ${r.services} grupos de servicios`
    if (r.mode === 'server') return `Cliente nuevo: se cargó todo desde el servidor (${cargado}) y no se subió nada.${fecha}`
    if (r.mode === 'created') return `Se creó wdtube-config.json en tu servidor con este cliente (${cargado}).`
    return `Sincronización completada (${cargado}; copia previa en wdtube-config.bak.json).${fecha}`
  }
  const run = async (fn: (c: WebDavConfig, o?: { createIfMissing?: boolean }) => Promise<SyncResult | void>, ok: string) => {
    setBusy(true); setMsg('')
    try {
      const r = await fn(cfg)
      setMsg(r ? describe(r) : ok)
      setLastSync(await loadLastSync())
    } catch (e) {
      if (e instanceof WebDavFileMissingError) {
        setBusy(false)
        showConfirm(
          'No hay archivo en el servidor',
          'No existe wdtube-config.json en esa carpeta. Puede ser la carpeta equivocada. ¿Crear el archivo con los datos de este cliente?',
          () => void run((c) => fn(c, { createIfMissing: true }), ok),
        )
        return
      }
      setMsg(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }
  const lastSyncText = lastSync
    ? new Intl.DateTimeFormat('es-ES', { dateStyle: 'full', timeStyle: 'medium' }).format(new Date(lastSync))
    : 'todavía no se ha sincronizado'
  const inputCls = 'rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-950 px-4 py-3 text-zinc-900 dark:text-zinc-100'
  const ph = dark ? '#71717a' : '#a1a1aa'
  return (
    <View className="gap-6">
      <View>
        <NouText className="mb-2 px-1 text-[11px] uppercase tracking-[0.18em] text-zinc-600 dark:text-zinc-500">Sincronización WebDAV</NouText>
        <View className="overflow-hidden rounded-[24px] bg-white dark:bg-zinc-900 px-5 py-5 gap-3">
          <NouText className="text-lg font-semibold">Tu cuenta WebDAV</NouText>
          <NouText className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Sin cuenta de NouTube: al aceptar se sincroniza todo lo que sincronizaba el servicio del desarrollador (marcadores, carpetas, ajustes y estilos de usuario, además de feeds y lista de bloqueo) con tu servidor WebDAV (http o https) en wdtube-config.json.
          </NouText>
          <TextInput className={inputCls} placeholder="URL WebDAV (http://… o https://…)" placeholderTextColor={ph}
            autoCapitalize="none" autoCorrect={false} keyboardType="url" value={cfg.url}
            onChangeText={(url) => setCfg({ ...cfg, url })} />
          <TextInput className={inputCls} placeholder="Usuario" placeholderTextColor={ph}
            autoCapitalize="none" autoCorrect={false} value={cfg.username}
            onChangeText={(username) => setCfg({ ...cfg, username })} />
          <TextInput className={inputCls} placeholder="Contraseña" placeholderTextColor={ph}
            secureTextEntry value={cfg.password}
            onChangeText={(password) => setCfg({ ...cfg, password })} />
          <NouButton variant="outline" loading={busy} disabled={busy || !cfg.url} onPress={() => void run(testWebDav, 'Conexión WebDAV correcta.')}>
            Probar
          </NouButton>
          <NouButton loading={busy} disabled={busy || !cfg.url} onPress={() => void run(acceptWebDav, 'WebDAV aceptado: todo sincronizado.')}>
            Aceptar
          </NouButton>
          <NouButton variant="outline" loading={busy} disabled={busy || !cfg.url} onPress={() => void run(syncWebDav, 'Sincronización completada.')}>
            Sincronizar
          </NouButton>
          <NouText className="text-center text-sm text-zinc-600 dark:text-zinc-400">
            Última sincronización: {lastSyncText}
          </NouText>
          {!!msg && <NouText className="text-sm text-zinc-600 dark:text-zinc-400">{msg}</NouText>}
        </View>
      </View>
    </View>
  )
}
