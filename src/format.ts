import type { ResultLine } from './application/route-utterance'

export type Lang = 'en' | 'pt-BR'

const MEDIA: Record<Lang, Record<string, string>> = {
  en: { play: 'Playing in {p}', pause: 'Paused {p}', next: 'Next track in {p}', previous: 'Previous track in {p}' },
  'pt-BR': { play: 'Tocando no {p}', pause: 'Pausei o {p}', next: 'Próxima faixa no {p}', previous: 'Faixa anterior no {p}' },
}

const ENGINE = { google: 'Google', youtube: 'YouTube', maps: 'Google Maps' } as const
const FOLDER_PT = { downloads: 'Downloads', documents: 'Documentos', desktop: 'Mesa', pictures: 'Imagens', music: 'Músicas', movies: 'Filmes', home: 'pessoal' } as const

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
    case 'appearance':
      return pt ? (line.mode === 'dark' ? 'Modo escuro' : line.mode === 'light' ? 'Modo claro' : 'Alternei o modo') : line.mode === 'dark' ? 'Dark mode' : line.mode === 'light' ? 'Light mode' : 'Switched the appearance'
    case 'locked':
      return pt ? 'Tela bloqueada' : 'Screen locked'
    case 'screenshot':
      return pt ? 'Selecione a área do print' : 'Select the area to capture'
    case 'window':
      return line.action === 'minimize' ? (pt ? 'Janela minimizada' : 'Window minimized') : pt ? 'Tela cheia alternada' : 'Toggled full screen'
    case 'folder':
      return pt ? `Abri a pasta ${FOLDER_PT[line.folder]}` : `Opened the ${line.folder} folder`
    case 'search':
      return pt ? `Pesquisei "${line.query}" no ${ENGINE[line.engine]}` : `Searched "${line.query}" on ${ENGINE[line.engine]}`
    case 'assistant':
      return line.action === 'standby' ? (pt ? 'Entrando em espera' : 'Going on standby') : pt ? 'Encerrando' : 'Stopping'
    case 'clock': {
      const when = new Date(line.at)
      const locale = pt ? 'pt-BR' : 'en'
      return line.what === 'time'
        ? when.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
        : when.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    }
    case 'failed':
      if (line.what === 'desktop') return pt ? 'Não consegui fazer isso neste sistema' : 'Could not do that on this system'
      if (line.what === 'open') return pt ? `Não consegui abrir o ${line.app ?? ''}` : `Could not open ${line.app ?? ''}`
      if (line.what === 'url') return pt ? `Não consegui abrir ${line.host ?? ''}` : `Could not open ${line.host ?? ''}`
      if (line.what === 'media') return pt ? 'Não consegui controlar a mídia' : 'Could not control the media'
      return pt ? 'Não consegui mudar o volume' : 'Could not change the volume'
  }
}
