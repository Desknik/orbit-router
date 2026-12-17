import { isActionable, type Intent } from '../domain/intents'
import { parseMediaCommand, type MediaAction } from '../domain/media'
import { AppIndex, extractOpenTarget, type InstalledApp } from '../domain/open-app'
import { parseOpenUrl } from '../domain/open-url'
import { parseVolumeCommand, clampVolume } from '../domain/volume'
import { intentOfCommand, parseDesktopCommand, type DesktopCommand, type KnownFolder, type SearchEngine } from '../domain/commands'
import type { DesktopCommands } from '../ports/desktop-commands'
import type { IntentRouter, RouterContext } from '../ports/intent-router'
import type { AppCatalog, SystemActions, VolumeState } from '../ports/system-actions'

/** Calibrated confidence the router has to reach; fitted on the PoC eval set (mmBERT-small int8). */
export const DEFAULT_MIN_CONFIDENCE = 0.845
/** Longer sentences are conversation, not commands. */
export const MAX_UTTERANCE_CHARS = 120

export type PermissionLevel = 'ask' | 'approve' | 'full'

/** What the panel shows after a command ran. The text itself comes from i18n, not from here. */
export type ResultLine =
  | { kind: 'opened'; app: string }
  | { kind: 'volume'; level: number }
  | { kind: 'muted' }
  | { kind: 'url'; host: string }
  | { kind: 'media'; action: MediaAction; player: string }
  | { kind: 'ambiguous'; options: string[] }
  | { kind: 'appearance'; mode: 'dark' | 'light' | 'toggle' }
  | { kind: 'locked' }
  | { kind: 'screenshot' }
  | { kind: 'window'; action: 'minimize' | 'fullscreen' }
  | { kind: 'folder'; folder: KnownFolder }
  | { kind: 'search'; engine: SearchEngine; query: string }
  /** The sentence was about the assistant itself; the host decides what to do (nothing ran). */
  | { kind: 'assistant'; action: 'standby' | 'stop' }
  /** Answered from the clock, nothing ran. `at` is epoch milliseconds. */
  | { kind: 'clock'; what: 'time' | 'date'; at: number }
  | { kind: 'failed'; what: 'open' | 'volume' | 'url' | 'media' | 'desktop'; app?: string; host?: string }

/** Why a sentence was left to the chat. Logged, never shown. */
export type PassReason =
  | 'empty'
  | 'too-long'
  | 'abstain'
  | 'not-actionable'
  | 'invalid-args'
  | 'no-app'
  | 'no-player'
  | 'denied'
  | 'needs-approval'
  | 'router-error'
  | 'no-desktop'

export type RouteOutcome =
  | { handled: false; reason: PassReason; intent?: Intent; confidence?: number }
  | { handled: true; line: ResultLine; intent: Intent; confidence: number; ok: boolean }

export interface RouteDeps {
  readonly router: IntentRouter
  readonly catalog: AppCatalog
  readonly actions: SystemActions
  /** Reversible desktop commands (dark mode, lock, screenshot, windows, folders). Absent = those sentences go to the chat. */
  readonly commands?: DesktopCommands
  /** Clock for the time/date answers (tests). */
  readonly now?: () => number
  /** The overlay's autonomy level. Opening an app asks first at `ask`, so that level leaves it to the chat. */
  readonly permission: PermissionLevel
  /** Hard denylist of apps (src/safety/denylist.ts). */
  readonly isDenied: (target: { name: string; bundleId: string | null } | { query: string }) => boolean
  readonly minConfidence?: number
  /** Re-used between calls by the caller; built from `catalog` when absent. */
  readonly index?: () => Promise<AppIndex>
}

/**
 * Runs one sentence through the local router. It either handles it (and says what to show) or
 * leaves it to the chat with `handled: false`.
 *
 * The model's answer only selects a candidate intent. Arguments are re-derived from the text by
 * deterministic code, the app has to exist and not be denied, and a side effect that already ran is
 * never retried or handed to the chat afterwards.
 */
export async function routeUtterance(utterance: string, deps: RouteDeps, context?: RouterContext): Promise<RouteOutcome> {
  const text = utterance.trim()
  if (!text) return { handled: false, reason: 'empty' }
  if (text.length > MAX_UTTERANCE_CHARS) return { handled: false, reason: 'too-long' }

  let decision
  try {
    decision = await deps.router.route({ utterance: text, context })
  } catch {
    return { handled: false, reason: 'router-error' }
  }
  const { intent, confidence } = decision
  const min = deps.minConfidence ?? DEFAULT_MIN_CONFIDENCE
  if (decision.abstain || !(confidence >= min)) return { handled: false, reason: 'abstain', intent, confidence }
  if (!isActionable(intent)) return { handled: false, reason: 'not-actionable', intent, confidence }

  const desktop = parseDesktopCommand(text)
  if (desktop && intent === intentOfCommand(desktop)) return runDesktop(desktop, deps, intent, confidence)
  if (intent === 'system_volume') return runVolume(text, deps, intent, confidence)
  if (intent === 'control_media') return runMedia(text, deps, intent, confidence)
  if (intent === 'open_url') return runOpenUrl(text, deps, intent, confidence)
  return runOpenApplication(text, deps, intent, confidence)
}

async function runDesktop(command: DesktopCommand, deps: RouteDeps, intent: Intent, confidence: number): Promise<RouteOutcome> {
  // Answers that touch nothing: the clock, and what is addressed to the assistant itself.
  if (command.kind === 'clock') return { handled: true, line: { kind: 'clock', what: command.what, at: (deps.now ?? Date.now)() }, intent, confidence, ok: true }
  if (command.kind === 'assistant') return { handled: true, line: { kind: 'assistant', action: command.action }, intent, confidence, ok: true }
  // Same rule as apps and sites: at the `ask` level the chat path asks first, this one is not a way around it.
  if (deps.permission === 'ask') return { handled: false, reason: 'needs-approval', intent, confidence }
  if (command.kind === 'search') {
    if (deps.isDenied({ query: command.query })) return { handled: false, reason: 'denied', intent, confidence }
    try {
      await deps.actions.openUrl(command.url)
      return { handled: true, line: { kind: 'search', engine: command.engine, query: command.query }, intent, confidence, ok: true }
    } catch {
      return { handled: true, line: { kind: 'failed', what: 'desktop' }, intent, confidence, ok: false }
    }
  }
  const commands = deps.commands
  if (!commands) return { handled: false, reason: 'no-desktop', intent, confidence }
  try {
    let line: ResultLine
    switch (command.kind) {
      case 'appearance':
        await commands.setAppearance(command.mode)
        line = { kind: 'appearance', mode: command.mode }
        break
      case 'lock':
        await commands.lockScreen()
        line = { kind: 'locked' }
        break
      case 'screenshot':
        await commands.screenshot()
        line = { kind: 'screenshot' }
        break
      case 'window':
        await commands.windowAction(command.action)
        line = { kind: 'window', action: command.action }
        break
      case 'folder':
        await commands.openFolder(command.folder)
        line = { kind: 'folder', folder: command.folder }
        break
    }
    return { handled: true, line, intent, confidence, ok: true }
  } catch {
    return { handled: true, line: { kind: 'failed', what: 'desktop' }, intent, confidence, ok: false }
  }
}

async function runVolume(text: string, deps: RouteDeps, intent: Intent, confidence: number): Promise<RouteOutcome> {
  const command = parseVolumeCommand(text)
  if (!command) return { handled: false, reason: 'invalid-args', intent, confidence }
  try {
    const state: VolumeState =
      command.action === 'mute'
        ? await deps.actions.mute()
        : command.action === 'set'
          ? await deps.actions.setVolume(clampVolume(command.level))
          : await deps.actions.changeVolume(Math.round(command.delta))
    const line: ResultLine = state.muted && command.action === 'mute' ? { kind: 'muted' } : { kind: 'volume', level: state.level }
    return { handled: true, line, intent, confidence, ok: true }
  } catch {
    return { handled: true, line: { kind: 'failed', what: 'volume' }, intent, confidence, ok: false }
  }
}

async function runMedia(text: string, deps: RouteDeps, intent: Intent, confidence: number): Promise<RouteOutcome> {
  const command = parseMediaCommand(text)
  if (!command) return { handled: false, reason: 'invalid-args', intent, confidence }
  try {
    const result = await deps.actions.controlMedia(command.action)
    // Nothing addressable was running: nothing was sent, so the chat can still take the sentence.
    if (!result) return { handled: false, reason: 'no-player', intent, confidence }
    return { handled: true, line: { kind: 'media', action: command.action, player: result.player }, intent, confidence, ok: true }
  } catch {
    return { handled: true, line: { kind: 'failed', what: 'media' }, intent, confidence, ok: false }
  }
}

async function runOpenUrl(text: string, deps: RouteDeps, intent: Intent, confidence: number): Promise<RouteOutcome> {
  const target = parseOpenUrl(text)
  if (!target) return { handled: false, reason: 'invalid-args', intent, confidence }
  if (deps.isDenied({ query: text }) || deps.isDenied({ query: target.host })) return { handled: false, reason: 'denied', intent, confidence }
  // Same rule as apps: at the `ask` level the chat path asks before sending the person to a page.
  if (deps.permission === 'ask') return { handled: false, reason: 'needs-approval', intent, confidence }

  // A name that is also an installed app ("claude", "figma") means the app, not the website.
  if (target.site) {
    try {
      const index = await (deps.index ? deps.index() : buildIndex(deps.catalog))
      if (index.match(target.site, { exact: true }).kind !== 'none') return runOpenApplication(text, deps, 'open_application', confidence)
    } catch {
      return { handled: false, reason: 'router-error', intent, confidence }
    }
  }
  try {
    await deps.actions.openUrl(target.url)
    return { handled: true, line: { kind: 'url', host: target.host }, intent, confidence, ok: true }
  } catch {
    return { handled: true, line: { kind: 'failed', what: 'url', host: target.host }, intent, confidence, ok: false }
  }
}

async function runOpenApplication(text: string, deps: RouteDeps, intent: Intent, confidence: number): Promise<RouteOutcome> {
  const target = extractOpenTarget(text)
  if (!target) return { handled: false, reason: 'invalid-args', intent, confidence }
  // Both forms: the denylist patterns are written for names as people say them, with accents.
  if (deps.isDenied({ query: target.phrase }) || deps.isDenied({ query: text })) return { handled: false, reason: 'denied', intent, confidence }
  // At the `ask` level the chat path asks before bringing an app up; this path must not be a way around that.
  if (deps.permission === 'ask') return { handled: false, reason: 'needs-approval', intent, confidence }

  let index: AppIndex
  try {
    index = await (deps.index ? deps.index() : buildIndex(deps.catalog))
  } catch {
    return { handled: false, reason: 'router-error', intent, confidence }
  }
  const match = index.match(target.phrase, { exact: !target.verbal })
  if (match.kind === 'none') return { handled: false, reason: 'no-app', intent, confidence }
  if (match.kind === 'ambiguous') {
    const options = match.options.filter((app) => !isDeniedApp(deps, app))
    if (options.length !== match.options.length) return { handled: false, reason: 'denied', intent, confidence }
    return { handled: true, line: { kind: 'ambiguous', options: options.map((app) => app.name) }, intent, confidence, ok: false }
  }
  if (isDeniedApp(deps, match.app)) return { handled: false, reason: 'denied', intent, confidence }
  try {
    await deps.actions.openApp(match.app)
    return { handled: true, line: { kind: 'opened', app: match.app.name }, intent, confidence, ok: true }
  } catch {
    return { handled: true, line: { kind: 'failed', what: 'open', app: match.app.name }, intent, confidence, ok: false }
  }
}

function isDeniedApp(deps: RouteDeps, app: InstalledApp): boolean {
  return deps.isDenied({ name: app.name, bundleId: app.bundleId })
}

export async function buildIndex(catalog: AppCatalog): Promise<AppIndex> {
  return new AppIndex(await catalog.list())
}
