import { describe, expect, it } from 'vitest'
import { RulesIntentRouter } from '../adapters/rules-router'
import { routeUtterance, type RouteDeps } from './route-utterance'
import { FakeCatalog, RecordingActions, RecordingCommands, app } from '../testing/fakes'

function setup(overrides: Partial<RouteDeps> = {}) {
  const actions = new RecordingActions()
  const commands = new RecordingCommands()
  const deps: RouteDeps = { router: new RulesIntentRouter(), catalog: new FakeCatalog([app('Calculator')]), actions, commands, permission: 'approve', isDenied: () => false, now: () => Date.UTC(2026, 11, 17, 15, 30), ...overrides }
  return { deps, actions, commands }
}

describe('desktop commands through the router', () => {
  it('runs each reversible command once', async () => {
    const { deps, commands } = setup()
    for (const s of ['ativa o modo escuro', 'bloqueia a tela', 'tira um print', 'minimiza a janela', 'abre a pasta downloads']) {
      expect((await routeUtterance(s, deps)).handled).toBe(true)
    }
    expect(commands.calls).toEqual(['appearance:dark', 'lock', 'screenshot', 'window:minimize', 'folder:downloads'])
  })

  it('opens a search through openUrl with the validated, encoded address', async () => {
    const { deps, actions } = setup()
    const out = await routeUtterance('pesquisa gatos fofos no youtube', deps)
    expect(out.handled && out.line).toEqual({ kind: 'search', engine: 'youtube', query: 'gatos fofos' })
    expect(actions.calls).toEqual(['url:https://www.youtube.com/results?search_query=gatos%20fofos'])
  })

  it('answers the time from the clock and touches nothing', async () => {
    const { deps, actions, commands } = setup()
    const out = await routeUtterance('que horas são', deps)
    expect(out.handled && out.line).toEqual({ kind: 'clock', what: 'time', at: Date.UTC(2026, 11, 17, 15, 30) })
    expect(actions.calls).toEqual([])
    expect(commands.calls).toEqual([])
  })

  it('reports the assistant commands without running anything', async () => {
    const { deps, commands } = setup()
    const out = await routeUtterance('modo espera', deps)
    expect(out.handled && out.line).toEqual({ kind: 'assistant', action: 'standby' })
    expect(commands.calls).toEqual([])
  })

  it('leaves side effects to the chat at the ask level, but still answers the clock', async () => {
    const { deps, commands } = setup({ permission: 'ask' })
    const lock = await routeUtterance('bloqueia a tela', deps)
    expect(!lock.handled && lock.reason).toBe('needs-approval')
    expect((await routeUtterance('que horas são', deps)).handled).toBe(true)
    expect(commands.calls).toEqual([])
  })

  it('reports a failure instead of pretending, and a platform with no commands passes the sentence on', async () => {
    const { deps, commands } = setup()
    commands.fail = true
    const out = await routeUtterance('bloqueia a tela', deps)
    expect(out.handled && out.ok).toBe(false)
    const none = await routeUtterance('bloqueia a tela', setup({ commands: undefined }).deps)
    expect(!none.handled && none.reason).toBe('no-desktop')
  })

  it('refuses a search whose query hits the denylist', async () => {
    const { deps, actions } = setup({ isDenied: (t) => 'query' in t && /1password/.test(t.query) })
    const out = await routeUtterance('pesquisa 1password no google', deps)
    expect(!out.handled && out.reason).toBe('denied')
    expect(actions.calls).toEqual([])
  })
})
