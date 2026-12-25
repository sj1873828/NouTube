import { openSharedUrl } from '@/lib/page'
import { isSupportedUrl } from '@/lib/supported-url'
import '../../types'
import { settings$ } from '@/states/settings'

export function handleDeeplink(link: string, newTab = false): void {
  const url = new URL(link)
  if (url.protocol != 'noutube:' && !isSupportedUrl(link, [], settings$.serviceGroups.get())) {
    return
  }
  // console.log('on deeplink', link)
  openSharedUrl(link, { newTab })
}

window.noutubeDeeplink = handleDeeplink
