import type { KnownFolder } from '../domain/commands'
import { UnsupportedCommandError, type DesktopCommands } from '../ports/desktop-commands'
import { defaultExec, type Exec } from './exec'

const SHELL_FOLDER: Record<KnownFolder, string> = {
  downloads: 'shell:Downloads',
  documents: 'shell:Personal',
  desktop: 'shell:Desktop',
  pictures: 'shell:My Pictures',
  music: 'shell:My Music',
  movies: 'shell:My Video',
  home: 'shell:Profile',
}

const PERSONALIZE = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'

export class WindowsDesktopCommands implements DesktopCommands {
  constructor(private readonly exec: Exec = defaultExec) {}

  async setAppearance(mode: 'dark' | 'light' | 'toggle'): Promise<void> {
    let light = mode === 'light'
    if (mode === 'toggle') {
      const { stdout } = await this.exec('reg', ['query', PERSONALIZE, '/v', 'AppsUseLightTheme'])
      light = /0x0\b/.test(stdout)
    }
    const value = light ? '1' : '0'
    for (const name of ['AppsUseLightTheme', 'SystemUsesLightTheme']) {
      await this.exec('reg', ['add', PERSONALIZE, '/v', name, '/t', 'REG_DWORD', '/d', value, '/f'])
    }
  }

  async lockScreen(): Promise<void> {
    await this.exec('rundll32.exe', ['user32.dll,LockWorkStation'])
  }

  async screenshot(): Promise<void> {
    await this.exec('explorer.exe', ['ms-screenclip:'])
  }

  async windowAction(): Promise<void> {
    throw new UnsupportedCommandError('window control')
  }

  async openFolder(folder: KnownFolder): Promise<void> {
    await this.exec('explorer.exe', [SHELL_FOLDER[folder]])
  }
}
