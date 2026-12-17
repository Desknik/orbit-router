import type { ResultLine } from './application/route-utterance'

export type Lang = 'en' | 'pt-BR'

const MEDIA: Record<Lang, Record<string, string>> = {
  en: { play: 'Playing in {p}', pause: 'Paused {p}', next: 'Next track in {p}', previous: 'Previous track in {p}' },
  'pt-BR': { play: 'Tocando no {p}', pause: 'Pausei o {p}', next: 'Próxima faixa no {p}', previous: 'Faixa anterior no {p}' },
}

/** The line shown after a command ran. Wording only; the router never reads it back. */
export function formatResultLine(line: ResultLine, lang: Lang = 'en'): string {
  const pt = lang === 'pt-BR'
  switch (line.kind) {
    case 'opened':
      return pt ? `Abri o ${line.app}` : `Opened ${line.app}`
    case 'volume':
      return pt ? `Volume em ${line.level}%` : `Volume at ${line.level}%`
    case 'muted':
      return pt ? 'Som desligado' : 'Sound muted'
    case 'url':
      return pt ? `Abri ${line.host}` : `Opened ${line.host}`
    case 'media':
      return MEDIA[lang][line.action].replace('{p}', line.player)
    case 'ambiguous':
      return pt ? `Qual deles? ${line.options.join(', ')}` : `Which one? ${line.options.join(', ')}`
    case 'failed':
      if (line.what === 'open') return pt ? `Não consegui abrir o ${line.app ?? ''}` : `Could not open ${line.app ?? ''}`
      if (line.what === 'url') return pt ? `Não consegui abrir ${line.host ?? ''}` : `Could not open ${line.host ?? ''}`
      if (line.what === 'media') return pt ? 'Não consegui controlar a mídia' : 'Could not control the media'
      return pt ? 'Não consegui mudar o volume' : 'Could not change the volume'
  }
}
