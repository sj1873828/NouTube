import { describe, expect, it } from 'bun:test'
import { customServiceHosts, isCustomServiceUrl, rootDomain, sanitizeCustomServices } from './custom-services'
import { normalizeUrl } from './url'
import { isSupportedUrl } from './supported-url'

const services = [{ id: '1', name: 'Twitch', url: 'https://www.twitch.tv/' }]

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
  })
})
