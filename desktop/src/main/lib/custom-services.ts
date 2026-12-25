// Dominios raíz de los servicios propios de Ángel (twitch.tv…), recibidos
// del renderer: solo ese dominio y sus subdominios abren dentro de la app.
// Autor: Ángel
let hosts: string[] = []

export const setCustomServiceHosts = (value: string[]) => {
  hosts = Array.isArray(value) ? value.map((h) => String(h).toLowerCase()) : []
}

export const getCustomServiceHosts = () => hosts
