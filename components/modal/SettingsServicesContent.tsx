import { useState } from 'react'
import { Pressable, TextInput, View, useColorScheme } from 'react-native'
import { useValue } from '@legendapp/state/react'
import MaterialIcons from '@react-native-vector-icons/material-icons'
import { settings$ } from '@/states/settings'
import { ui$, updateUrl } from '@/states/ui'
import { normalizeServiceUrl, YOUTUBE_GROUP_ID, type ServiceGroup, type ServiceSubUrl } from '@/lib/custom-services'
import { deleteGroupSession, GROUP_ISOLATION_UNSUPPORTED_MSG, isGroupIsolationSupported } from '@/lib/group-session'
import { showConfirm } from '@/lib/confirm'
import { isAndroid, isIos, isWeb } from '@/lib/utils'
import { tabs$ } from '@/states/tabs'
import { NouText } from '../NouText'
import { NouButton } from '../button/NouButton'
import { NouSwitch } from '../switch/NouSwitch'
import { sectionLabelCls, surfaceCls } from './SettingsTree'

// Grupos de servicios propios de Ángel (Twitch, etc.): cada grupo tiene
// nombre, visible/oculto y tantas sub-URL (nombre + URL) como se quiera,
// sin límite. Las sub-URL de un grupo comparten caché, cookies y sesión;
// cada grupo está aislado de los demás y de YouTube/YouTube Music, que
// son su propio grupo. Los grupos visibles aparecen arriba junto a
// YouTube; los ocultos solo están aquí, en Ajustes, para recuperarlos.
// Viajan en la sincronización WebDAV porque viven en los ajustes.
// Autor: Ángel

type Editor =
  | { kind: 'new-group' }
  | { kind: 'edit-group'; groupId: string }
  | { kind: 'add-sub'; groupId: string }
  | { kind: 'edit-sub'; groupId: string; subId: string }

const newId = (seed: string) => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${seed}`

export const SettingsServicesContent = () => {
  const dark = useColorScheme() !== 'light'
  const groups = useValue(settings$.serviceGroups)
  const [editor, setEditor] = useState<Editor>({ kind: 'new-group' })
  const [groupName, setGroupName] = useState('')
  const [groupHidden, setGroupHidden] = useState(false)
  const [subName, setSubName] = useState('')
  const [subUrl, setSubUrl] = useState('')
  const [msg, setMsg] = useState('')
  const inputCls =
    'rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-950 px-4 py-3 text-zinc-900 dark:text-zinc-100'
  const ph = dark ? '#71717a' : '#a1a1aa'
  const iconColor = dark ? '#d4d4d8' : '#475569'
  const isolationSupported = isGroupIsolationSupported()

  const setGroups = (next: ServiceGroup[]) => settings$.serviceGroups.set(next)

  const resetEditor = () => {
    setEditor({ kind: 'new-group' })
    setGroupName('')
    setGroupHidden(false)
    setSubName('')
    setSubUrl('')
  }

  const editorGroup = editor.kind === 'new-group' ? undefined : groups.find((g) => g.id === editor.groupId)

  const save = () => {
    if (editor.kind === 'new-group' || editor.kind === 'edit-group') {
      if (!groupName.trim()) {
        setMsg('Escribe un nombre para el grupo (por ejemplo Twitch).')
        return
      }
      if (editor.kind === 'new-group') {
        const cleanUrl = normalizeServiceUrl(subUrl)
        if (!subName.trim() || !cleanUrl) {
          setMsg('Escribe también la primera sub-URL: un nombre y una URL válida (por ejemplo Inicio y https://www.twitch.tv).')
          return
        }
        const group: ServiceGroup = {
          id: newId(cleanUrl),
          name: groupName.trim(),
          hidden: groupHidden,
          urls: [{ id: newId(cleanUrl), name: subName.trim(), url: cleanUrl }],
        }
        setGroups([...groups, group])
        setMsg(
          groupHidden
            ? `Grupo «${group.name}» añadido y oculto: solo aparece aquí, en Ajustes.`
            : `Grupo «${group.name}» añadido: ya aparece arriba junto a YouTube.`,
        )
      } else {
        setGroups(groups.map((g) => (g.id === editor.groupId ? { ...g, name: groupName.trim(), hidden: groupHidden } : g)))
        setMsg('Grupo actualizado.')
      }
      resetEditor()
      return
    }
    const cleanUrl = normalizeServiceUrl(subUrl)
    if (!subName.trim() || !cleanUrl) {
      setMsg('Escribe un nombre y una URL válida para la sub-URL (por ejemplo Inicio y https://www.twitch.tv).')
      return
    }
    if (editor.kind === 'add-sub') {
      const sub: ServiceSubUrl = { id: newId(cleanUrl), name: subName.trim(), url: cleanUrl }
      setGroups(groups.map((g) => (g.id === editor.groupId ? { ...g, urls: [...g.urls, sub] } : g)))
      setMsg('Sub-URL añadida al grupo.')
    } else {
      setGroups(
        groups.map((g) =>
          g.id === editor.groupId
            ? { ...g, urls: g.urls.map((s) => (s.id === editor.subId ? { ...s, name: subName.trim(), url: cleanUrl } : s)) }
            : g,
        ),
      )
      setMsg('Sub-URL actualizada.')
    }
    resetEditor()
  }

  const editGroup = (group: ServiceGroup) => {
    setEditor({ kind: 'edit-group', groupId: group.id })
    setGroupName(group.name)
    setGroupHidden(group.hidden)
    setMsg('')
  }

  const addSub = (group: ServiceGroup) => {
    setEditor({ kind: 'add-sub', groupId: group.id })
    setSubName('')
    setSubUrl('')
    setMsg('')
  }

  const editSub = (group: ServiceGroup, sub: ServiceSubUrl) => {
    setEditor({ kind: 'edit-sub', groupId: group.id, subId: sub.id })
    setSubName(sub.name)
    setSubUrl(sub.url)
    setMsg('')
  }

  const toggleHidden = (group: ServiceGroup) => {
    setGroups(groups.map((g) => (g.id === group.id ? { ...g, hidden: !g.hidden } : g)))
    setMsg(
      group.hidden
        ? `«${group.name}» vuelve a aparecer arriba junto a YouTube.`
        : `«${group.name}» oculto: ya no aparece arriba; se recupera aquí, en Ajustes.`,
    )
  }

  const removeGroup = (group: ServiceGroup) => {
    showConfirm(
      `Eliminar «${group.name}»`,
      'Se elimina el grupo con todas sus sub-URL y su caché, cookies y sesión aisladas.',
      () => {
        // Si es el grupo abierto, salir a YouTube antes de borrar su sesión.
        const openGroupId = isWeb ? tabs$.currentTab()?.groupId : ui$.activeGroupId.get()
        if (openGroupId === group.id) {
          updateUrl(isWeb ? 'https://www.youtube.com/' : 'https://m.youtube.com/', { groupId: YOUTUBE_GROUP_ID })
        }
        setGroups(groups.filter((g) => g.id !== group.id))
        void deleteGroupSession(group.id)
        if (editor.kind !== 'new-group' && editor.groupId === group.id) resetEditor()
        setMsg(`«${group.name}» eliminado.`)
      },
    )
  }

  const removeSub = (group: ServiceGroup, sub: ServiceSubUrl) => {
    if (group.urls.length <= 1) {
      setMsg('Un grupo necesita al menos una sub-URL; elimina el grupo entero si ya no lo quieres.')
      return
    }
    setGroups(groups.map((g) => (g.id === group.id ? { ...g, urls: g.urls.filter((s) => s.id !== sub.id) } : g)))
    if (editor.kind === 'edit-sub' && editor.subId === sub.id) resetEditor()
    setMsg(`«${sub.name}» eliminada de «${group.name}».`)
  }

  const openSub = (group: ServiceGroup, sub: ServiceSubUrl) => {
    ui$.settingsModalOpen.set(false)
    updateUrl(sub.url, { groupId: group.id })
  }

  const editorTitle =
    editor.kind === 'new-group'
      ? 'Nuevo grupo'
      : editor.kind === 'edit-group'
        ? `Editar grupo «${editorGroup?.name || ''}»`
        : editor.kind === 'add-sub'
          ? `Añadir sub-URL a «${editorGroup?.name || ''}»`
          : `Editar sub-URL de «${editorGroup?.name || ''}»`

  const iconButton = (icon: string, label: string, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      className="h-10 w-10 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-950"
      accessibilityLabel={label}
    >
      <MaterialIcons name={icon as never} size={18} color={iconColor} />
    </Pressable>
  )

  return (
    <View className="gap-6">
      <View>
        <NouText className={sectionLabelCls}>Otros servicios</NouText>
        <View className={`${surfaceCls} px-5 py-5 gap-3`}>
          <NouText className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Crea grupos de páginas (Twitch, etc.), sin límite: cada grupo tiene su nombre y tantas sub-URL (nombre +
            URL) como quieras. Las sub-URL de un grupo comparten caché, cookies y sesión entre sí; cada grupo está
            aislado de los demás y de YouTube y YouTube Music, que forman su propio grupo con su sesión de siempre.
            Los grupos visibles aparecen arriba, junto a YouTube; un grupo oculto no aparece arriba y se recupera
            aquí, en Ajustes. Solo los dominios de tus grupos y sus subdominios navegan dentro; los enlaces a otros
            sitios se abren fuera. Los grupos, sus sub-URL y si están ocultos se sincronizan por WebDAV con el resto
            de ajustes.
          </NouText>
          {isAndroid && !isolationSupported && (
            <NouText className="text-sm leading-6 text-red-600 dark:text-red-400">
              {GROUP_ISOLATION_UNSUPPORTED_MSG}
            </NouText>
          )}
          {isIos && (
            <NouText className="text-sm leading-6 text-red-600 dark:text-red-400">
              Aviso: en iOS los grupos todavía comparten caché, cookies y sesión; el aislamiento por grupo funciona en
              Android (con un WebView compatible) y en escritorio.
            </NouText>
          )}
          <NouText className="font-medium">{editorTitle}</NouText>
          {(editor.kind === 'new-group' || editor.kind === 'edit-group') && (
            <>
              <TextInput
                className={inputCls}
                placeholder="Nombre del grupo (por ejemplo Twitch)"
                placeholderTextColor={ph}
                value={groupName}
                onChangeText={setGroupName}
              />
              <NouSwitch
                label="Grupo oculto (no aparece arriba)"
                value={groupHidden}
                onPress={() => setGroupHidden(!groupHidden)}
              />
            </>
          )}
          {editor.kind !== 'edit-group' && (
            <>
              <TextInput
                className={inputCls}
                placeholder={
                  editor.kind === 'new-group' ? 'Nombre de la primera sub-URL (por ejemplo Inicio)' : 'Nombre de la sub-URL'
                }
                placeholderTextColor={ph}
                value={subName}
                onChangeText={setSubName}
              />
              <TextInput
                className={inputCls}
                placeholder="URL (https://www.twitch.tv)"
                placeholderTextColor={ph}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                value={subUrl}
                onChangeText={setSubUrl}
              />
            </>
          )}
          <NouButton onPress={save}>
            {editor.kind === 'new-group'
              ? 'Añadir grupo'
              : editor.kind === 'add-sub'
                ? 'Añadir sub-URL'
                : 'Guardar cambios'}
          </NouButton>
          {editor.kind !== 'new-group' && (
            <NouButton onPress={resetEditor}>Cancelar edición</NouButton>
          )}
          {!!msg && <NouText className="text-sm text-zinc-600 dark:text-zinc-400">{msg}</NouText>}
        </View>
      </View>
      {groups.length > 0 && (
        <View>
          <NouText className={sectionLabelCls}>Tus grupos ({groups.length})</NouText>
          <View className="gap-4">
            {groups.map((group) => (
              <View key={group.id} className={surfaceCls}>
                <View className="flex-row items-center gap-3 px-4 py-4">
                  <View className="flex-1">
                    <NouText className="font-medium">
                      {group.name}
                      {group.hidden ? ' (oculto)' : ''}
                    </NouText>
                    <NouText className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                      {group.urls.length} sub-URL · {group.hidden ? 'no aparece arriba' : 'visible arriba'}
                    </NouText>
                  </View>
                  {iconButton(
                    group.hidden ? 'visibility-off' : 'visibility',
                    group.hidden ? `Mostrar ${group.name} arriba` : `Ocultar ${group.name} de arriba`,
                    () => toggleHidden(group),
                  )}
                  {iconButton('playlist-add', `Añadir sub-URL a ${group.name}`, () => addSub(group))}
                  {iconButton('edit', `Editar grupo ${group.name}`, () => editGroup(group))}
                  {iconButton('delete-outline', `Eliminar grupo ${group.name}`, () => removeGroup(group))}
                </View>
                {group.urls.map((sub) => (
                  <View
                    key={sub.id}
                    className="flex-row items-center gap-3 border-t-2 border-zinc-100 px-4 py-3 dark:border-zinc-950"
                  >
                    <View className="flex-1 pl-3">
                      <NouText className="font-medium">{sub.name}</NouText>
                      <NouText className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{sub.url}</NouText>
                    </View>
                    {iconButton('open-in-new', `Abrir ${sub.name} de ${group.name}`, () => openSub(group, sub))}
                    {iconButton('edit', `Editar ${sub.name}`, () => editSub(group, sub))}
                    {iconButton('delete-outline', `Eliminar ${sub.name}`, () => removeSub(group, sub))}
                  </View>
                ))}
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  )
}
