#!/usr/bin/env node
import readline from 'node:readline/promises'
import { OrbitRouter } from './compose'
import { formatResultLine, type Lang } from './format'
import { evaluateExpression } from './math'
import { downloadModel, defaultModelDir, modelReady, resolveModelDir } from './model'
import type { PermissionLevel } from './application/route-utterance'
import type { InstalledApp } from './domain/open-app'
import type { DesktopCommands } from './ports/desktop-commands'
import type { AppCatalog, SystemActions } from './ports/system-actions'

const HELP = `orbit-router: local commands without a cloud call.

  orbit-router "open spotify"            run one command
  orbit-router repl                      type commands one after another
  orbit-router model download            fetch the optional model (~170 MB)
  orbit-router model status

options
  --dry-run            say what would run, change nothing
  --no-model           rules only (default when the model is not downloaded)
  --model <dir>        use the model in this folder
  --lang en|pt-BR      language of the answer (default: from LANG)
  --permission ask|approve|full   "ask" leaves opening apps to a human (default: approve)
  --json               print the outcome as JSON
`

function parse(argv: string[]) {
  const flags = { dryRun: false, noModel: false, model: undefined as string | undefined, lang: undefined as Lang | undefined, permission: 'approve' as PermissionLevel, json: false }
  const rest: string[] = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--dry-run') flags.dryRun = true
    else if (a === '--no-model') flags.noModel = true
    else if (a === '--json') flags.json = true
    else if (a === '--model') flags.model = argv[++i]
    else if (a === '--lang') flags.lang = argv[++i] === 'pt-BR' ? 'pt-BR' : 'en'
    else if (a === '--permission') flags.permission = (argv[++i] as PermissionLevel) ?? 'approve'
    else rest.push(a)
  }
  flags.lang ??= /^pt/i.test(process.env.LANG ?? '') ? 'pt-BR' : 'en'
  return { flags, rest }
}

/** Says what would happen. Used by --dry-run so the CLI is safe to try on any machine. */
class DryRunActions implements SystemActions {
  private level = 50
  private say(text: string) {
    console.log(`  [dry-run] ${text}`)
  }
  async openApp(app: InstalledApp) {
    this.say(`would open app "${app.name}"`)
  }
  async openUrl(url: string) {
    this.say(`would open ${url}`)
  }
  async controlMedia(action: 'play' | 'pause' | 'next' | 'previous') {
    this.say(`would send "${action}" to the media player`)
    return { player: 'Music' }
  }
  async setVolume(level: number) {
    this.say(`would set volume to ${level}`)
    this.level = level
    return { level, muted: false }
  }
  async changeVolume(delta: number) {
    this.level = Math.max(0, Math.min(100, this.level + delta))
    this.say(`would change volume by ${delta}`)
    return { level: this.level, muted: false }
  }
  async mute() {
    this.say('would mute the sound')
    return { level: this.level, muted: true }
  }
}

class DryRunCommands implements DesktopCommands {
  private say(text: string) {
    console.log(`  [dry-run] ${text}`)
  }
  async setAppearance(mode: 'dark' | 'light' | 'toggle') {
    this.say(`would switch appearance (${mode})`)
  }
  async lockScreen() {
    this.say('would lock the screen')
  }
  async screenshot() {
    this.say('would start the screenshot tool')
  }
  async windowAction(action: 'minimize' | 'fullscreen') {
    this.say(`would ${action} the front window`)
  }
  async openFolder(folder: string) {
    this.say(`would open the ${folder} folder`)
  }
}

async function main() {
  const { flags, rest } = parse(process.argv.slice(2))
  const [first, second] = rest
  if (!first || first === 'help' || first === '--help') return void console.log(HELP)
  if (first === 'model') {
    if (second === 'download') {
      const dir = await downloadModel(defaultModelDir(), (m) => console.log(m))
      return void console.log(`model ready in ${dir}`)
    }
    const dir = resolveModelDir(flags.model)
    return void console.log(dir ? `model found: ${dir}` : `no model (${modelReady(defaultModelDir()) ? 'unexpected' : 'run: orbit-router model download'}); rules still work`)
  }

  const modelDir = flags.noModel ? null : resolveModelDir(flags.model)
  let platform: { catalog: AppCatalog; actions: SystemActions; commands: DesktopCommands } | undefined
  if (flags.dryRun) {
    const { createPlatformAdapters } = await import('./adapters/platform')
    const real = createPlatformAdapters(process.platform)
    platform = real ? { catalog: real.catalog, actions: new DryRunActions(), commands: new DryRunCommands() } : undefined
  }
  const router = new OrbitRouter({ modelDir, permission: flags.permission, ...(platform ? { platform } : {}) })

  const run = async (text: string) => {
    const t0 = performance.now()
    const math = evaluateExpression(text, { locale: flags.lang === 'pt-BR' ? 'pt-BR' : 'en' })
    if (math) {
      const ms = Math.round(performance.now() - t0)
      return void console.log(flags.json ? JSON.stringify({ handled: true, kind: 'math', result: math.formatted, ms }) : `= ${math.formatted}   (${ms} ms, math)`)
    }
    const outcome = await router.route(text)
    const ms = Math.round(performance.now() - t0)
    if (flags.json) return void console.log(JSON.stringify({ ...outcome, ms }))
    if (outcome.handled) console.log(`${formatResultLine(outcome.line, flags.lang)}   (${ms} ms, ${outcome.intent})`)
    else console.log(`not handled locally (${outcome.reason}) — this would go to the agent   (${ms} ms)`)
  }

  if (first === 'repl') {
    console.log(`orbit-router repl (${router.usesModel ? 'rules + model' : 'rules only'}${flags.dryRun ? ', dry-run' : ''}). Empty line quits.`)
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    for (;;) {
      const line = (await rl.question('> ')).trim()
      if (!line) break
      await run(line)
    }
    rl.close()
  } else {
    await run(rest.join(' '))
  }
  await router.dispose()
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
