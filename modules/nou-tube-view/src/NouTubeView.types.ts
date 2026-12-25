import { StyleProp } from 'react-native'

export type OnLoadEventPayload = {
  url: string
}

export type OnMessageEventPayload = {
  payload: string
}

export type NouTubeViewProps = {
  style: StyleProp<any>
  ref: React.Ref<any>
  useragent: string
  src?: string
  partition?: string
  allowpopups?: string
  pullToRefreshEnabled?: boolean
  textZoom?: number
  scriptOnStart?: string
  /* One entry per user script: each is injected on its own so a malformed
   * script cannot break the others or the content bundle. */
  userScriptsOnStart?: string[]
  /* Dominios raíz de grupos propios permitidos dentro (twitch.tv…). */
  allowedHosts?: string[]
  /* Perfil AndroidX WebKit del grupo ('' = perfil por defecto, el de
   * YouTube/YouTube Music). Solo Android; en escritorio manda partition. */
  profileName?: string
  /* Grupo de esta vista y dominios por grupo (JSON [{id, hosts}]): un
   * enlace a otro grupo se emite como open-group-url en vez de navegar
   * mezclando sesiones. */
  groupId?: string
  groupHostsJson?: string
  onLoad?: (event: { nativeEvent: OnLoadEventPayload }) => void
  onMessage?: (event: { nativeEvent: OnMessageEventPayload }) => void
}
