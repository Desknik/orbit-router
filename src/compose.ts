import { CascadeIntentRouter } from './adapters/cascade-router'
import { MmbertOnnxRouter } from './adapters/mmbert-onnx-router'
import { createPlatformAdapters } from './adapters/platform'
import { RulesIntentRouter } from './adapters/rules-router'
import { buildIndex, routeUtterance, type PermissionLevel, type RouteOutcome } from './application/route-utterance'
import type { IntentRouter } from './ports/intent-router'
import type { DesktopCommands } from './ports/desktop-commands'
import type { AppCatalog, SystemActions } from './ports/system-actions'
import { MODEL } from './model'
import { isDeniedApp, isDeniedQuery } from './safety/denylist'
import type { AppIndex } from './domain/open-app'

export interface RouterOptions {
  /** Folder with the ONNX model; null runs on rules alone (no model file, no onnxruntime). */
  readonly modelDir: string | null
  readonly permission?: PermissionLevel
  /** Replace the OS (tests and `--dry-run`). */
  readonly platform?: { catalog: AppCatalog; actions: SystemActions; commands?: DesktopCommands } | null
}

/** The router of this repo: rules first, the optional model second, then argument validation. */
export class OrbitRouter {
  private readonly model: IntentRouter | null
  private readonly router: IntentRouter
  private index: Promise<AppIndex> | null = null
  private readonly platform: { catalog: AppCatalog; actions: SystemActions; commands?: DesktopCommands } | null

  constructor(private readonly options: RouterOptions) {
    this.platform = options.platform === undefined ? createPlatformAdapters(process.platform) : options.platform
    this.model = options.modelDir
      ? new MmbertOnnxRouter({ modelDir: options.modelDir, temperature: MODEL.temperature, threshold: MODEL.threshold, maxTokens: MODEL.maxTokens })
      : null
    this.router = new CascadeIntentRouter([new RulesIntentRouter(), ...(this.model ? [this.model] : [])])
  }

  get usesModel(): boolean {
    return this.model !== null
  }

  async route(utterance: string): Promise<RouteOutcome> {
    if (!this.platform) return { handled: false, reason: 'router-error' }
    const platform = this.platform
    return routeUtterance(utterance, {
      router: this.router,
      catalog: platform.catalog,
      actions: platform.actions,
      commands: platform.commands,
      permission: this.options.permission ?? 'approve',
      isDenied: (target) => ('query' in target ? isDeniedQuery(target.query) : isDeniedApp(target)),
      minConfidence: MODEL.threshold,
      index: () => (this.index ??= buildIndex(platform.catalog)),
    })
  }

  async dispose(): Promise<void> {
    await this.router.dispose()
  }
}
