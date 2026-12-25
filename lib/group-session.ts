// Sesión aislada por grupo: perfil AndroidX WebKit en Android, partición
// persistente de Electron en escritorio. YouTube/YouTube Music usan el
// perfil/partición de siempre. Autor: Ángel
import NouTubeViewModule from '@/modules/nou-tube-view'
import { groupPartition, groupProfileName, YOUTUBE_GROUP_ID } from './custom-services'
import { mainClient } from './main-client'
import { showToast } from './toast'
import { isAndroid, isWeb } from './utils'

type GroupSessionNativeModule = {
  isMultiProfileSupported?: () => boolean
  deleteWebViewProfile?: (profileName: string) => boolean
}

const nativeModule = NouTubeViewModule as GroupSessionNativeModule

/**
 * ¿Puede Android aislar de verdad la caché/cookies/sesión de cada grupo?
 * Depende de que el WebView del sistema soporte MULTI_PROFILE
 * (AndroidX WebKit). Sin eso, los grupos comparten la sesión de siempre:
 * se avisa en vez de fingir el aislamiento.
 */
export function isGroupIsolationSupported(): boolean {
  if (isWeb) return true
  if (!isAndroid) return false
  try {
    return nativeModule.isMultiProfileSupported?.() === true
  } catch {
    return false
  }
}

export const GROUP_ISOLATION_UNSUPPORTED_MSG =
  'Aviso: el WebView de este Android no soporta perfiles múltiples (MULTI_PROFILE), así que los grupos comparten caché, cookies y sesión con YouTube. Actualiza Android System WebView para aislarlos.'

export function warnIfGroupIsolationUnsupported(groupId: string | undefined) {
  if (isAndroid && groupId && groupId !== YOUTUBE_GROUP_ID && !isGroupIsolationSupported()) {
    showToast(GROUP_ISOLATION_UNSUPPORTED_MSG)
  }
}

/** Borra caché/cookies/sesión de un grupo al eliminarlo (mejor esfuerzo). */
export async function deleteGroupSession(groupId: string): Promise<void> {
  if (!groupId || groupId === YOUTUBE_GROUP_ID) return
  try {
    if (isWeb) {
      await mainClient.clearServiceGroupData?.(groupPartition(groupId))
    } else if (isAndroid) {
      nativeModule.deleteWebViewProfile?.(groupProfileName(groupId))
    }
  } catch {}
}
