import { describe, expect, it } from 'bun:test'
import {
  customServiceHosts,
  flattenServiceGroups,
  groupPartition,
  groupProfileName,
  isCustomServiceUrl,
  isGroupPartition,
  migrateCustomServicesToGroups,
  resolveGroupIdForUrl,
  rootDomain,
  sanitizeCustomServices,
  sanitizeServiceGroups,
  visibleServiceGroups,
  YOUTUBE_GROUP_ID,
  type ServiceGroup,
} from './custom-services'
import { normalizeUrl } from './url'
import { isSupportedUrl } from './supported-url'

const services = [{ id: '1', name: 'Twitch', url: 'https://www.twitch.tv/' }]

const groups: ServiceGroup[] = [
  {
    id: 'twitch-a',
    name: 'Twitch A',
    hidden: false,
    urls: [
      { id: 'a1', name: 'Inicio', url: 'https://www.twitch.tv/' },
      { id: 'a2', name: 'Siguiendo', url: 'https://www.twitch.tv/directory/following' },
    ],
  },
  {
    id: 'twitch-b',
    name: 'Twitch B',
    hidden: true,
    urls: [{ id: 'b1', name: 'Inicio', url: 'https://www.twitch.tv/' }],
  },
  {
    id: 'prensa',
    name: 'Prensa',
    hidden: false,
    urls: [{ id: 'p1', name: 'BBC', url: 'https://www.bbc.co.uk/news' }],
  },
]

describe('custom services', () => {
  it('root domain keeps login subdomains inside', () => {
    expect(rootDomain('m.twitch.tv')).toBe('twitch.tv')
    expect(rootDomain('www.bbc.co.uk')).toBe('bbc.co.uk')
    expect(customServiceHosts(services)).toEqual(['twitch.tv'])
    expect(isCustomServiceUrl('https://id.twitch.tv/login', services)).toBe(true)
    expect(isCustomServiceUrl('https://evil-twitch.tv/', services)).toBe(false)
    expect(isCustomServiceUrl('https://example.com/', services)).toBe(false)
  })

  it('sanitize drops junk and adds scheme', () => {
    expect(sanitizeCustomServices([{ name: 'Twitch', url: 'twitch.tv' }, { name: '', url: 'x.com' }, null])).toEqual([
      { id: 'https://twitch.tv/', name: 'Twitch', url: 'https://twitch.tv/' },
    ])
  })

  it('normalizeUrl leaves non-YouTube urls alone', () => {
    expect(normalizeUrl('https://www.twitch.tv/somechannel')).toBe('https://www.twitch.tv/somechannel')
    expect(normalizeUrl('https://www.youtube.com/watch?v=abc')).toBe('https://m.youtube.com/watch?v=abc')
  })

  it('isSupportedUrl allows service domains only', () => {
    expect(isSupportedUrl('https://www.twitch.tv/', ['twitch.tv'])).toBe(true)
    expect(isSupportedUrl('https://example.com/', ['twitch.tv'])).toBe(false)
    expect(isSupportedUrl('https://m.youtube.com/', [])).toBe(true)
    expect(isSupportedUrl('https://www.bbc.co.uk/news', [], groups)).toBe(true)
  })
})

describe('service groups', () => {
  it('migrates flat services to one-sub-url visible groups', () => {
    expect(migrateCustomServicesToGroups(services)).toEqual([
      {
        id: '1',
        name: 'Twitch',
        hidden: false,
        urls: [{ id: '1', name: 'Twitch', url: 'https://www.twitch.tv/' }],
      },
    ])
    // Ajustes antiguos sin serviceGroups: se migra la lista plana.
    expect(sanitizeServiceGroups(undefined, services)).toEqual(migrateCustomServicesToGroups(services))
    // Lista vacía válida: no resucita los servicios antiguos.
    expect(sanitizeServiceGroups([], services)).toEqual([])
  })

  it('sanitize drops junk, empty groups, duplicates and the youtube id', () => {
    expect(
      sanitizeServiceGroups([
        { id: 'g1', name: ' Uno ', hidden: true, urls: [{ id: 'u1', name: 'Inicio', url: 'twitch.tv' }, { name: '', url: 'x.com' }] },
        { id: 'g1', name: 'Duplicado', urls: [{ id: 'u2', name: 'Inicio', url: 'https://example.com/' }] },
        { id: 'youtube', name: 'Falso', urls: [{ id: 'u3', name: 'Inicio', url: 'https://example.com/' }] },
        { id: 'g2', name: 'Sin urls', urls: [] },
        null,
      ]),
    ).toEqual([
      { id: 'g1', name: 'Uno', hidden: true, urls: [{ id: 'u1', name: 'Inicio', url: 'https://twitch.tv/' }] },
    ])
  })

  it('hidden groups leave the switcher and the legacy flat list', () => {
    expect(visibleServiceGroups(groups).map((g) => g.id)).toEqual(['twitch-a', 'prensa'])
    expect(flattenServiceGroups(groups)).toEqual([
      { id: 'a1', name: 'Twitch A — Inicio', url: 'https://www.twitch.tv/' },
      { id: 'a2', name: 'Twitch A — Siguiendo', url: 'https://www.twitch.tv/directory/following' },
      { id: 'p1', name: 'Prensa', url: 'https://www.bbc.co.uk/news' },
    ])
    // Pero sus dominios siguen permitidos dentro (se abren desde Ajustes).
    expect(customServiceHosts(groups)).toEqual(['twitch.tv', 'bbc.co.uk'])
  })

  it('resolves the group for a url, same-domain groups keep the current one', () => {
    expect(resolveGroupIdForUrl('https://www.twitch.tv/x', groups, 'twitch-b')).toBe('twitch-b')
    expect(resolveGroupIdForUrl('https://id.twitch.tv/login', groups, YOUTUBE_GROUP_ID)).toBe('twitch-a')
    expect(resolveGroupIdForUrl('https://www.bbc.co.uk/news', groups, 'twitch-a')).toBe('prensa')
    expect(resolveGroupIdForUrl('https://music.youtube.com/', groups, 'twitch-a')).toBe(YOUTUBE_GROUP_ID)
    expect(resolveGroupIdForUrl('https://m.youtube.com/watch?v=abc', groups, 'prensa')).toBe(YOUTUBE_GROUP_ID)
    // Dominio ajeno (login): se queda en el grupo actual.
    expect(resolveGroupIdForUrl('https://accounts.google.com/', groups, 'twitch-a')).toBe('twitch-a')
    expect(resolveGroupIdForUrl('https://example.com/', groups)).toBe(YOUTUBE_GROUP_ID)
    // Solo coincide un grupo oculto: es ese.
    expect(resolveGroupIdForUrl('https://www.twitch.tv/', [groups[1]], YOUTUBE_GROUP_ID)).toBe('twitch-b')
  })

  it('profile and partition are per group, youtube keeps the existing one', () => {
    expect(groupProfileName(YOUTUBE_GROUP_ID)).toBe('')
    expect(groupPartition(YOUTUBE_GROUP_ID)).toBe('persist:webview')
    expect(groupPartition(undefined)).toBe('persist:webview')
    const a = groupProfileName('twitch-a')
    const b = groupProfileName('twitch-b')
    expect(a).not.toBe(b)
    expect(groupProfileName('twitch-a')).toBe(a)
    expect(groupPartition('twitch-a')).toBe(`persist:${a}`)
    expect(isGroupPartition(groupPartition('twitch-a'))).toBe(true)
    expect(isGroupPartition('persist:webview')).toBe(false)
    expect(isGroupPartition('persist:../../etc')).toBe(false)
    // Ids que se sanean igual no colisionan gracias al hash.
    expect(groupProfileName('a/b')).not.toBe(groupProfileName('a:b'))
  })
})
