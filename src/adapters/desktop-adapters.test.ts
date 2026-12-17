import { describe, expect, it } from 'vitest'
import { LinuxDesktopCommands } from './desktop-linux'
import { MacDesktopCommands } from './desktop-macos'
import { WindowsDesktopCommands } from './desktop-windows'
import type { Exec } from './exec'

function recorder(stdout = '') {
  const calls: string[][] = []
  const exec: Exec = async (file, args) => {
    calls.push([file, ...args])
    return { stdout }
  }
  return { calls, exec }
}

describe('MacDesktopCommands', () => {
  it('runs fixed argument vectors, never a shell string', async () => {
    const { calls, exec } = recorder()
    const mac = new MacDesktopCommands(exec, '/Users/x')
    await mac.setAppearance('dark')
    await mac.setAppearance('toggle')
    await mac.lockScreen()
    await mac.screenshot()
    await mac.windowAction('minimize')
    await mac.openFolder('downloads')
    await mac.openFolder('home')
    expect(calls[0]).toEqual(['osascript', '-e', 'tell application "System Events" to tell appearance preferences to set dark mode to true'])
    expect(calls[1][2]).toContain('not dark mode')
    expect(calls[2]).toEqual(['pmset', 'displaysleepnow'])
    expect(calls[3]).toEqual(['screencapture', '-ic'])
    expect(calls[4][2]).toContain('AXMinimized')
    expect(calls[5]).toEqual(['open', '/Users/x/Downloads'])
    expect(calls[6]).toEqual(['open', '/Users/x'])
  })
})

describe('WindowsDesktopCommands', () => {
  it('toggles from the registry value and refuses window control', async () => {
    const { calls, exec } = recorder('    AppsUseLightTheme    REG_DWORD    0x0')
    const win = new WindowsDesktopCommands(exec)
    await win.setAppearance('toggle')
    expect(calls.filter((c) => c[1] === 'add').every((c) => c.includes('1'))).toBe(true)
    await win.openFolder('downloads')
    expect(calls.at(-1)).toEqual(['explorer.exe', 'shell:Downloads'])
    await expect(win.windowAction()).rejects.toThrow(/not supported/)
  })
})

describe('LinuxDesktopCommands', () => {
  it('uses gsettings and loginctl, and refuses window control', async () => {
    const { calls, exec } = recorder("'prefer-dark'")
    const linux = new LinuxDesktopCommands(exec, '/home/x')
    await linux.setAppearance('toggle')
    expect(calls[1]).toEqual(['gsettings', 'set', 'org.gnome.desktop.interface', 'color-scheme', 'default'])
    await linux.lockScreen()
    expect(calls.at(-1)).toEqual(['loginctl', 'lock-session'])
    await linux.openFolder('movies')
    expect(calls.at(-1)).toEqual(['xdg-open', '/home/x/Videos'])
    await expect(linux.windowAction()).rejects.toThrow(/not supported/)
  })
})
