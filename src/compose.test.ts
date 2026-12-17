import { describe, expect, it } from 'vitest'
import { OrbitRouter } from './compose'
import { FakeCatalog, RecordingActions, app } from './testing/fakes'

function setup() {
  const actions = new RecordingActions()
  const router = new OrbitRouter({ modelDir: null, platform: { catalog: new FakeCatalog([app('Calculator', 'com.apple.calculator'), app('Passwords', 'com.apple.Passwords')]), actions } })
  return { router, actions }
}

describe('OrbitRouter without a model', () => {
  it('runs a plain command from rules alone', async () => {
    const { router, actions } = setup()
    const outcome = await router.route('open calculator')
    expect(outcome.handled).toBe(true)
    expect(actions.calls.join()).toContain('Calculator')
    expect(router.usesModel).toBe(false)
  })

  it('sets the volume', async () => {
    const { router, actions } = setup()
    const outcome = await router.route('volume em 40')
    expect(outcome.handled && outcome.intent).toBe('system_volume')
    expect(actions.calls.join()).toContain('40')
  })

  it('never opens a denylisted app, and leaves conversation to the agent', async () => {
    const { router, actions } = setup()
    expect((await router.route('open passwords')).handled).toBe(false)
    expect((await router.route('tell me a story about a dragon')).handled).toBe(false)
    expect(actions.calls).toEqual([])
  })
})
