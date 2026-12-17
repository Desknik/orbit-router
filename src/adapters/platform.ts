import type { DesktopCommands } from '../ports/desktop-commands'
import type { AppCatalog, SystemActions } from '../ports/system-actions'
import { LinuxDesktopCommands } from './desktop-linux'
import { MacDesktopCommands } from './desktop-macos'
import { WindowsDesktopCommands } from './desktop-windows'
import { LinuxAppCatalog, LinuxSystemActions } from './linux'
import { MacAppCatalog, MacSystemActions } from './macos'
import { WindowsAppCatalog, WindowsSystemActions } from './windows'

/** The adapters for the running platform, or null where the router has none (it then never handles anything). */
export function createPlatformAdapters(platform: NodeJS.Platform): { catalog: AppCatalog; actions: SystemActions; commands: DesktopCommands } | null {
  switch (platform) {
    case 'darwin':
      return { catalog: new MacAppCatalog(), actions: new MacSystemActions(), commands: new MacDesktopCommands() }
    case 'win32':
      return { catalog: new WindowsAppCatalog(), actions: new WindowsSystemActions(), commands: new WindowsDesktopCommands() }
    case 'linux':
      return { catalog: new LinuxAppCatalog(), actions: new LinuxSystemActions(), commands: new LinuxDesktopCommands() }
    default:
      return null
  }
}
