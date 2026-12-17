import os from 'node:os'
import path from 'node:path'
import type { KnownFolder } from '../domain/commands'
import { UnsupportedCommandError, type DesktopCommands } from '../ports/desktop-commands'
import { defaultExec, type Exec } from './exec'

const FOLDER_DIR: Record<KnownFolder, string> = {
  downloads: 'Downloads',
  documents: 'Documents',
  desktop: 'Desktop',
  pictures: 'Pictures',
  music: 'Music',
  movies: 'Videos',
  home: '',
}

/** GNOME-first: the desktop that exposes these as stable command-line tools. Other desktops report "not supported". */
export class LinuxDesktopCommands implements DesktopCommands {
  constructor(
    private readonly exec: Exec = defaultExec,
    private readonly home: string = os.homedir(),
  ) {}

  async setAppearance(mode: 'dark' | 'light' | 'toggle'): Promise<void> {
    let dark = mode === 'dark'
    if (mode === 'toggle') {
      const { stdout } = await this.exec('gsettings', ['get', 'org.gnome.desktop.interface', 'color-scheme'])
      dark = !stdout.includes('prefer-dark')
    }
    await this.exec('gsettings', ['set', 'org.gnome.desktop.interface', 'color-scheme', dark ? 'prefer-dark' : 'default'])
  }

  async lockScreen(): Promise<void> {
    await this.exec('loginctl', ['lock-session'])
  }

  async screenshot(): Promise<void> {
    await this.exec('gnome-screenshot', ['-a', '-c'])
  }

  async windowAction(): Promise<void> {
    throw new UnsupportedCommandError('window control')
  }

  async openFolder(folder: KnownFolder): Promise<void> {
    await this.exec('xdg-open', [path.join(this.home, FOLDER_DIR[folder])])
  }
}
