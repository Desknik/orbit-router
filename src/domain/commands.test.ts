import { describe, expect, it } from 'vitest'
import { parseDesktopCommand } from './commands'

const kind = (s: string) => parseDesktopCommand(s)?.kind ?? null

describe('parseDesktopCommand', () => {
  it.each([
    ['ativa o modo escuro', { kind: 'appearance', mode: 'dark' }],
    ['dark mode', { kind: 'appearance', mode: 'dark' }],
    ['muda para o modo claro', { kind: 'appearance', mode: 'light' }],
    ['alterna o modo escuro', { kind: 'appearance', mode: 'toggle' }],
    ['bloqueia a tela', { kind: 'lock' }],
    ['lock the screen', { kind: 'lock' }],
    ['tira um print', { kind: 'screenshot' }],
    ['take a screenshot', { kind: 'screenshot' }],
    ['minimiza a janela', { kind: 'window', action: 'minimize' }],
    ['tela cheia', { kind: 'window', action: 'fullscreen' }],
    ['abre a pasta downloads', { kind: 'folder', folder: 'downloads' }],
    ['open the documents folder', { kind: 'folder', folder: 'documents' }],
    ['modo espera', { kind: 'assistant', action: 'standby' }],
    ['desliga o orbit', { kind: 'assistant', action: 'stop' }],
    ['que horas são', { kind: 'clock', what: 'time' }],
    ['what time is it', { kind: 'clock', what: 'time' }],
    ['que dia é hoje', { kind: 'clock', what: 'date' }],
  ])('%s', (sentence, expected) => {
    expect(parseDesktopCommand(sentence)).toMatchObject(expected)
  })

  it('searches only when the engine is named, and keeps accents in the query', () => {
    expect(parseDesktopCommand('pesquisa gatos no youtube')).toMatchObject({ kind: 'search', engine: 'youtube', query: 'gatos' })
    const maps = parseDesktopCommand('procura restaurante japonês no mapa')
    expect(maps).toMatchObject({ kind: 'search', engine: 'maps', query: 'restaurante japonês' })
    expect((maps as { url: string }).url).toBe('https://www.google.com/maps/search/?api=1&query=restaurante%20japon%C3%AAs')
    expect(kind('pesquisa o clima')).toBeNull()
  })

  it('never turns a link or markup into a search', () => {
    expect(kind('pesquisa https://evil.test no google')).toBeNull()
    expect(kind('search <script> on google')).toBeNull()
  })

  it.each(['conta uma história', 'abre o spotify', 'abre downloads', 'bloqueia a porta', 'minimiza tudo e abre o figma', 'tira um print e manda pro joão', 'explica o modo escuro', 'quanto tempo falta para o jogo'])('leaves "%s" to the assistant', (sentence) => {
    expect(parseDesktopCommand(sentence)).toBeNull()
  })
})
