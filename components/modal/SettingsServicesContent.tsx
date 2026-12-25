import { useState } from 'react'
import { Pressable, TextInput, View, useColorScheme } from 'react-native'
import { useValue } from '@legendapp/state/react'
import MaterialIcons from '@react-native-vector-icons/material-icons'
import { settings$ } from '@/states/settings'
import { normalizeServiceUrl, type CustomService } from '@/lib/custom-services'
import { NouText } from '../NouText'
import { NouButton } from '../button/NouButton'
import { sectionLabelCls, surfaceCls } from './SettingsTree'

// Otros servicios de Ángel (Twitch, etc.): nombre + URL, sin límite.
// Aparecen arriba junto a YouTube/YouTube Music y viajan en la
// sincronización WebDAV porque viven en los ajustes. Autor: Ángel
export const SettingsServicesContent = () => {
  const dark = useColorScheme() !== 'light'
  const services = useValue(settings$.customServices)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [editingId, setEditingId] = useState('')
  const [msg, setMsg] = useState('')
  const inputCls =
    'rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-950 px-4 py-3 text-zinc-900 dark:text-zinc-100'
  const ph = dark ? '#71717a' : '#a1a1aa'

  const save = () => {
    const cleanUrl = normalizeServiceUrl(url)
    if (!name.trim() || !cleanUrl) {
      setMsg('Escribe un nombre y una URL válida (por ejemplo Twitch y https://www.twitch.tv).')
      return
    }
    const service: CustomService = {
      id: editingId || `${Date.now()}-${cleanUrl}`,
      name: name.trim(),
      url: cleanUrl,
    }
    settings$.customServices.set(
      editingId ? services.map((s) => (s.id === editingId ? service : s)) : [...services, service],
    )
    setName('')
    setUrl('')
    setEditingId('')
    setMsg(editingId ? 'Servicio actualizado.' : 'Servicio añadido: ya aparece arriba junto a YouTube.')
  }

  const edit = (service: CustomService) => {
    setEditingId(service.id)
    setName(service.name)
    setUrl(service.url)
    setMsg('')
  }

  const remove = (service: CustomService) => {
    settings$.customServices.set(services.filter((s) => s.id !== service.id))
    if (editingId === service.id) {
      setEditingId('')
      setName('')
      setUrl('')
    }
    setMsg(`«${service.name}» eliminado.`)
  }

  return (
    <View className="gap-6">
      <View>
        <NouText className={sectionLabelCls}>Otros servicios</NouText>
        <View className={`${surfaceCls} px-5 py-5 gap-3`}>
          <NouText className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Añade las páginas que quieras (Twitch, etc.) con su nombre y su URL, sin límite. Aparecerán arriba, junto
            a YouTube y YouTube Music, para abrirlas dentro de la app. Solo el dominio de cada servicio y sus
            subdominios navegan dentro; los enlaces a otros sitios se abren fuera. Se sincronizan por WebDAV con el
            resto de ajustes.
          </NouText>
          <TextInput
            className={inputCls}
            placeholder="Nombre (por ejemplo Twitch)"
            placeholderTextColor={ph}
            value={name}
            onChangeText={setName}
          />
          <TextInput
            className={inputCls}
            placeholder="URL (https://www.twitch.tv)"
            placeholderTextColor={ph}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={url}
            onChangeText={setUrl}
          />
          <NouButton disabled={!name.trim() || !url.trim()} onPress={save}>
            {editingId ? 'Guardar cambios' : 'Añadir servicio'}
          </NouButton>
          {!!msg && <NouText className="text-sm text-zinc-600 dark:text-zinc-400">{msg}</NouText>}
        </View>
      </View>
      {services.length > 0 && (
        <View>
          <NouText className={sectionLabelCls}>Tus servicios ({services.length})</NouText>
          <View className={surfaceCls}>
            {services.map((service, index) => (
              <View
                key={service.id}
                className={`flex-row items-center gap-3 px-4 py-4 ${index < services.length - 1 ? 'border-b-2 border-zinc-100 dark:border-zinc-950' : ''}`}
              >
                <View className="flex-1">
                  <NouText className="font-medium">{service.name}</NouText>
                  <NouText className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{service.url}</NouText>
                </View>
                <Pressable
                  onPress={() => edit(service)}
                  className="h-10 w-10 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-950"
                  accessibilityLabel={`Editar ${service.name}`}
                >
                  <MaterialIcons name="edit" size={18} color={dark ? '#d4d4d8' : '#475569'} />
                </Pressable>
                <Pressable
                  onPress={() => remove(service)}
                  className="h-10 w-10 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-950"
                  accessibilityLabel={`Eliminar ${service.name}`}
                >
                  <MaterialIcons name="delete-outline" size={18} color={dark ? '#d4d4d8' : '#475569'} />
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  )
}
