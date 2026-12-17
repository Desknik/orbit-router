import type { KnownFolder } from '../domain/commands'

/** Thrown by an adapter when the platform has no safe way to do something. The router reports it as a failure. */
export class UnsupportedCommandError extends Error {
  constructor(what: string) {
    super(`${what} is not supported on this platform`)
    this.name = 'UnsupportedCommandError'
  }
}

/**
 * The reversible desktop commands, next to `SystemActions`. Same rule: the set is closed and every
 * method takes an already validated value and runs a fixed OS call, never a string a person wrote.
 * Nothing here deletes, sends or quits anything.
 */
export interface DesktopCommands {
  setAppearance(mode: 'dark' | 'light' | 'toggle'): Promise<void>
  /** Puts the session behind the lock screen (macOS: puts the display to sleep, which locks when a password is required). */
  lockScreen(): Promise<void>
  /** Starts the system's own screenshot tool (a region the person picks, copied to the clipboard). */
  screenshot(): Promise<void>
  /** Acts on the frontmost window of the frontmost app. */
  windowAction(action: 'minimize' | 'fullscreen'): Promise<void>
  openFolder(folder: KnownFolder): Promise<void>
}
