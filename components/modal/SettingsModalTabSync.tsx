import { useEffect, useState } from 'react'
import { TextInput, View, useColorScheme } from 'react-native'
import { NouText } from '../NouText'
import { NouButton } from '../button/NouButton'
import { loadWebDav, exportToWebDav, importFromWebDav, testWebDav, acceptWebDav, syncWebDav, type WebDavConfig } from '@/lib/webdav-sync'

export const SettingsModalTabSync = () => {
  const dark = useColorScheme() !== 'light'
  const [cfg, setCfg] = useState<WebDavConfig>({ url: '', username: '', password: '' })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { void loadWebDav().then(setCfg) }, [])
  const run = async (fn: (c: WebDavConfig) => Promise<void>, ok: string) => {
    setBusy(true); setMsg('')
    try { await fn(cfg); setMsg(ok) } catch (e) { setMsg(e instanceof Error ? e.message : String(e)) }
    finally { setBusy(false) }
  }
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
          <NouButton variant="outline" loading={busy} disabled={busy || !cfg.url} onPress={() => void run(exportToWebDav, 'Configuración exportada a tu WebDAV.')}>
            Exportar configuración
          </NouButton>
          <NouButton variant="outline" loading={busy} disabled={busy || !cfg.url} onPress={() => void run(importFromWebDav, 'Configuración importada desde tu WebDAV.')}>
            Importar configuración
          </NouButton>
          {!!msg && <NouText className="text-sm text-zinc-600 dark:text-zinc-400">{msg}</NouText>}
        </View>
      </View>
    </View>
  )
}
