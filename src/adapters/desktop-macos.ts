import os from 'node:os'
import path from 'node:path'
import type { KnownFolder } from '../domain/commands'
import type { DesktopCommands } from '../ports/desktop-commands'
import { defaultExec, type Exec } from './exec'

const FOLDER_DIR: Record<KnownFolder, string> = {
  downloads: 'Downloads',
  documents: 'Documents',
  desktop: 'Desktop',
  pictures: 'Pictures',
  music: 'Music',
  movies: 'Movies',
  home: '',
}

const FRONT_WINDOW = 'front window of (first application process whose frontmost is true)'

export class MacDesktopCommands implements DesktopCommands {
  constructor(
    private readonly exec: Exec = defaultExec,
    private readonly home: string = os.homedir(),
  ) {}

  async setAppearance(mode: 'dark' | 'light' | 'toggle'): Promise<void> {
    const value = mode === 'dark' ? 'true' : mode === 'light' ? 'false' : 'not dark mode'
    await this.exec('osascript', ['-e', `tell application "System Events" to tell appearance preferences to set dark mode to ${value}`])
  }

  async lockScreen(): Promise<void> {
    await this.exec('pmset', ['displaysleepnow'])
  }

  async screenshot(): Promise<void> {
    await this.exec('screencapture', ['-ic'])
  }

  async windowAction(action: 'minimize' | 'fullscreen'): Promise<void> {
    const attribute = action === 'minimize' ? 'AXMinimized' : 'AXFullScreen'
    // Reads the current value for full screen so the same sentence twice toggles instead of failing.
    const value = action === 'minimize' ? 'true' : `not (value of attribute "AXFullScreen" of ${FRONT_WINDOW})`
    await this.exec('osascript', ['-e', `tell application "System Events" to set value of attribute "${attribute}" of ${FRONT_WINDOW} to ${value}`])
  }

  async openFolder(folder: KnownFolder): Promise<void> {
    await this.exec('open', [path.join(this.home, FOLDER_DIR[folder])])
  }
}
