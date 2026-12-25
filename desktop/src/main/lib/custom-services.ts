// Grupos de servicios propios de Ángel, recibidos del renderer: dominios
// raíz (twitch.tv…) que abren dentro de la app y partición persistente de
// Electron de cada grupo, para aislar su caché, cookies y sesión de los
// demás grupos y de YouTube/YouTube Music (persist:webview, la de
// siempre). Autor: Ángel
import { groupPartition, isGroupPartition } from 'wdtube/lib/custom-services'

export interface ServiceGroupInfo {
  id: string
  hosts: string[]
}

let groups: ServiceGroupInfo[] = []

export const setServiceGroups = (value: ServiceGroupInfo[]) => {
  groups = Array.isArray(value)
    ? value
        .filter((group) => group && typeof group.id === 'string' && group.id)
        .map((group) => ({
          id: group.id,
          hosts: Array.isArray(group.hosts) ? group.hosts.map((h) => String(h).toLowerCase()) : [],
        }))
    : []
}

export const getServiceGroups = () => groups

export const getCustomServiceHosts = () => [...new Set(groups.flatMap((group) => group.hosts))]

export const getServiceGroupPartitions = () => groups.map((group) => groupPartition(group.id))

export { isGroupPartition }
