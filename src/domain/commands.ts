import { normalize, tokens } from './text'

/** Folders a person may ask for by name. The path is built by the adapter from this closed list, never from the sentence. */
export const KNOWN_FOLDERS = ['downloads', 'documents', 'desktop', 'pictures', 'music', 'movies', 'home'] as const
export type KnownFolder = (typeof KNOWN_FOLDERS)[number]

export type SearchEngine = 'google' | 'youtube' | 'maps'

export type DesktopCommand =
  | { readonly kind: 'appearance'; readonly mode: 'dark' | 'light' | 'toggle' }
  | { readonly kind: 'lock' }
  | { readonly kind: 'screenshot' }
  | { readonly kind: 'window'; readonly action: 'minimize' | 'fullscreen' }
  | { readonly kind: 'folder'; readonly folder: KnownFolder }
  | { readonly kind: 'search'; readonly engine: SearchEngine; readonly query: string; readonly url: string }
  | { readonly kind: 'assistant'; readonly action: 'standby' | 'stop' }
  | { readonly kind: 'clock'; readonly what: 'time' | 'date' }

/** The "polite wrapper" words that carry no meaning: "orbit, por favor, ... pra mim". */
const FILLER = new Set(
  'orbit ei hey oi ok entao ai ae favor please por pra para mim me agora now pode poderia consegue can you could would gostaria quero queria preciso i want to need'.split(' '),
)

function content(text: string): string[] {
  return tokens(text).filter((word) => !FILLER.has(word))
}


const SEARCH_VERB = /^(?:pesquisa|pesquisar|pesquise|busca|buscar|busque|procura|procurar|procure|search|search for|look up|google)\s+/
const ENGINE_TAIL: ReadonlyArray<readonly [RegExp, SearchEngine]> = [
  [/\s+(?:no|na|pelo|pelo site do|on|in|with)\s+(?:o\s+|a\s+)?(?:google|googles)$/, 'google'],
  [/\s+(?:no|na|pelo|on|in|with)\s+(?:o\s+|a\s+)?youtube$/, 'youtube'],
  [/\s+(?:no|na|pelo|on|in|with)\s+(?:o\s+|a\s+)?(?:google maps|maps|mapa|mapas)$/, 'maps'],
]
const MAX_QUERY_CHARS = 100

function searchUrl(engine: SearchEngine, query: string): string {
  const q = encodeURIComponent(query)
  if (engine === 'youtube') return `https://www.youtube.com/results?search_query=${q}`
  if (engine === 'maps') return `https://www.google.com/maps/search/?api=1&query=${q}`
  return `https://www.google.com/search?q=${q}`
}

/**
 * A search with the engine NAMED in the sentence ("pesquisa gatos no youtube"). A search without an
 * engine ("pesquisa o clima") is a question for the assistant, which answers it instead of opening a
 * tab, so it is left alone.
 */
function parseSearch(text: string): DesktopCommand | null {
  const lead = text.replace(/^(?:(?:orbit|ei|hey|oi|ok|entao|por favor|please|pode|poderia|consegue|can you|could you)\s+)+/, '')
  const verb = SEARCH_VERB.exec(lead)
  if (!verb) return null
  let rest = lead.slice(verb[0].length).trim().replace(/\s+(?:por favor|pra mim|please|for me)$/, '')
  let engine: SearchEngine | null = null
  for (const [re, name] of ENGINE_TAIL) {
    const match = re.exec(rest)
    if (match) {
      engine = name
      rest = rest.slice(0, match.index).trim()
      break
    }
  }
  if (!engine) return null
  const query = rest.replace(/^(?:(?:por|sobre|para|pelo|pela|o|a|os|as|for|about|the)\s+)+/, '').trim()
  if (!query || query.length > MAX_QUERY_CHARS || /\bhttps?\b|\bwww\b|\/\/|[<>{}]/.test(query)) return null
  return { kind: 'search', engine, query, url: searchUrl(engine, query) }
}

const FOLDER_WORDS: ReadonlyArray<readonly [RegExp, KnownFolder]> = [
  [/\b(?:downloads?|transferencias)\b/, 'downloads'],
  [/\b(?:documentos|documents)\b/, 'documents'],
  [/\b(?:area de trabalho|desktop)\b/, 'desktop'],
  [/\b(?:imagens|fotos|pictures|photos)\b/, 'pictures'],
  [/\b(?:musicas|music)\b/, 'music'],
  [/\b(?:filmes|videos|movies)\b/, 'movies'],
  [/\b(?:pasta pessoal|home folder|home)\b/, 'home'],
]

/**
 * Reads one clear desktop command out of a sentence, or null. Every parser here is strict on
 * purpose: a sentence with words it does not know is conversation, and the assistant gets it.
 */
export function parseDesktopCommand(utterance: string): DesktopCommand | null {
  const text = normalize(utterance)
  if (!text) return null
  const words = content(text)
  const core = words.join(' ')
  if (!core) return null

  // Search keeps the words of the query, so it reads the sentence before filler is stripped.
  const search = parseSearch(utterance.toLowerCase().replace(/[.,;:!?"“”]/g, ' ').replace(/\s+/g, ' ').trim())
  if (search) return search

  // Appearance: "modo escuro", "dark mode", "tema claro", with an optional verb.
  if (/^(?:(?:ativa|ativar|ative|liga|ligar|coloca|colocar|poe|muda|mudar|troca|trocar|switch|turn on|enable|set|use)\s+)*(?:(?:o|a|para|pro|pra|to|the|no|em)\s+)*(?:modo|tema|mode|theme)\s+(escuro|dark|claro|light|noturno)$/.test(core)) {
    const mode = /escuro|dark|noturno/.test(core) ? 'dark' : 'light'
    return { kind: 'appearance', mode }
  }
  if (/^(?:dark|light) mode(?: on)?$/.test(core)) return { kind: 'appearance', mode: core.startsWith('dark') ? 'dark' : 'light' }
  if (/^(?:alterna|alternar|toggle|inverte|inverter)\s+(?:(?:o|a|the)\s+)?(?:modo|tema|mode|theme)\s+(?:escuro|dark|claro|light)$/.test(core)) return { kind: 'appearance', mode: 'toggle' }

  if (/^(?:bloqueia|bloquear|bloqueie|trava|travar)\s+(?:(?:a|o|minha|meu)\s+)*(?:tela|computador|mac|pc|sessao)$/.test(core)) return { kind: 'lock' }
  if (/^lock\s+(?:(?:the|my|this)\s+)*(?:screen|computer|mac|pc|session)$/.test(core)) return { kind: 'lock' }

  if (/^(?:tira|tirar|tire|faz|fazer|faca|bate|bater|captura|capturar|capture)\s+(?:(?:um|uma|o|a)\s+)*(?:print|prints|screenshot|captura)(?:\s+(?:da|de|na)\s+tela)?$/.test(core)) return { kind: 'screenshot' }
  if (/^(?:captura|capturar|capture)\s+(?:a\s+)?tela$/.test(core)) return { kind: 'screenshot' }
  if (/^(?:take|grab|make)\s+(?:(?:a|the)\s+)*(?:screenshot|screen capture|screen shot)$/.test(core)) return { kind: 'screenshot' }
  if (/^(?:screenshot|print da tela|print screen)$/.test(core)) return { kind: 'screenshot' }

  if (/^(?:minimiza|minimizar|minimize|esconde|esconder)\s+(?:(?:a|esta|essa|this|the|that)\s+)*(?:janela|window)$/.test(core)) return { kind: 'window', action: 'minimize' }
  if (/^(?:minimize|minimiza)$/.test(core)) return { kind: 'window', action: 'minimize' }
  if (/^(?:(?:coloca|colocar|poe|poe em|deixa|deixar|put|make|go|entra|entrar|sai|sair)\s+)*(?:(?:em|no|a|o|esta|essa|this|the|it|janela|window|na)\s+)*(?:tela cheia|full screen|fullscreen)$/.test(core)) return { kind: 'window', action: 'fullscreen' }
  if (/^(?:maximiza|maximizar|maximize)\s+(?:(?:a|esta|essa|this|the)\s+)*(?:janela|window)$/.test(core)) return { kind: 'window', action: 'fullscreen' }

  // A folder needs the word "pasta"/"folder": "abre downloads" alone may be an app.
  if (/\b(?:pasta|folder|diretorio)\b/.test(core) && /^(?:abre|abrir|abra|open|mostra|mostrar|show|vai para|go to)\b/.test(core)) {
    for (const [re, folder] of FOLDER_WORDS) if (re.test(core)) return { kind: 'folder', folder }
  }

  if (/^(?:(?:entra|entrar|fica|ficar|vai|ir|go|put|volta|voltar)\s+)*(?:(?:em|no|para|pro|to|into|a)\s+)*(?:modo espera|standby|stand by|sleep mode|modo dormir)$/.test(core)) return { kind: 'assistant', action: 'standby' }
  if (/^(?:(?:vai|ir|go)\s+)?(?:(?:dormir|descansar|to sleep))$/.test(core)) return { kind: 'assistant', action: 'standby' }
  if (/^(?:desliga|desligar|desligue|encerra|encerrar|turn off|shut down|quit|close)\s+(?:(?:o|a|the|your|se)\s+)*(?:orbit|assistente|assistant|voce|yourself|chamada|call)$/.test(text.replace(/^(?:(?:ei|hey|oi|ok|por favor|please)\s+)+/, ''))) return { kind: 'assistant', action: 'stop' }

  if (/^(?:que|qual)\s+(?:horas|hora)(?:\s+(?:sao|e))?(?:\s+(?:agora|now))?$/.test(core) || /^(?:what time is it|what is the time|whats the time|tell me the time|current time|time now)(?:\s+now)?$/.test(core) || /^(?:as )?horas$/.test(core)) {
    return { kind: 'clock', what: 'time' }
  }
  if (/^(?:que|qual)\s+(?:dia|data)\s+(?:e|eh)\s*(?:hoje)?$/.test(core) || /^(?:que dia e hoje|qual a data de hoje|data de hoje)$/.test(core) || /^(?:what(?: is|s)? (?:the )?date(?: today)?|what day is it(?: today)?|today s date)$/.test(core)) {
    return { kind: 'clock', what: 'date' }
  }
  return null
}

/** Maps a command to the intent label that carries it. */
export function intentOfCommand(command: DesktopCommand): 'system_appearance' | 'lock_screen' | 'screenshot' | 'window_control' | 'open_folder' | 'web_search_site' | 'assistant_control' | 'tell_time' {
  switch (command.kind) {
    case 'appearance':
      return 'system_appearance'
    case 'lock':
      return 'lock_screen'
    case 'screenshot':
      return 'screenshot'
    case 'window':
      return 'window_control'
    case 'folder':
      return 'open_folder'
    case 'search':
      return 'web_search_site'
    case 'assistant':
      return 'assistant_control'
    case 'clock':
      return 'tell_time'
  }
}
