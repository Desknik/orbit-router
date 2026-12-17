import { describe, expect, it } from 'vitest'
import { isRepeatOf } from './repeat'

describe('isRepeatOf', () => {
  it('is true for the same sentence, whatever the case, accent or punctuation', () => {
    expect(isRepeatOf('Abre a calculadora', 'abre a calculadora!')).toBe(true)
  })

  it('is true when the second sentence only adds fillers after the same words', () => {
    expect(isRepeatOf('abre a calculadora', 'abre a calculadora por favor')).toBe(true)
    expect(isRepeatOf('turn up the volume', 'turn up the volume now please')).toBe(true)
  })

  it('is false when the extension adds a new command or content', () => {
    expect(isRepeatOf('abre a calculadora', 'abre a calculadora e o spotify')).toBe(false)
    expect(isRepeatOf('abre a calculadora', 'abre a calculadora no modo escuro')).toBe(false)
    expect(isRepeatOf('abre o figma', 'abre o spotify')).toBe(false)
  })

  it('is false for an empty sentence', () => {
    expect(isRepeatOf('', 'abre o figma')).toBe(false)
    expect(isRepeatOf('abre o figma', '   ')).toBe(false)
  })
})
