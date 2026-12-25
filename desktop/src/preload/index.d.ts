import { ElectronAPI } from '@electron-toolkit/preload'
import 'wdtube/content/types'

declare global {
  interface Window {
    electron: ElectronAPI
    api: unknown
  }
}
