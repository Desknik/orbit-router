/**
 * Does this utterance ask about what is ON the screen or selected? The local router's
 * screen decision: a pass-through turn carries it to the chat engine, which injects the
 * front window (see overlay/turn-context.ts) on its strength alone.
 *
 * It has to be a reference to the screen or a deictic object (this, aqui, it) — common
 * words like olha, ver, isso or erro alone appear in almost every sentence, and
 * matching them injected the window text into every spoken turn.
 */
const SCREEN_INTENT = new RegExp(
  [
    // Explicit screen noun.
    /\b(tela|telas|screen|screens)\b/,
    // "consegue ver?" / "can you see?" asks about the screen itself.
    /\b(consegue|consegues|pode|podes)\s+(ver|olhar|enxergar)\b/,
    /\b(can|could)\s+you\s+(see|look|read)\b/,
    // Seeing a deictic: "tá vendo isso?", "olha aqui", "look at this".
    /\b(vendo|v[eê]s?|ver|veja|olha|olhe|olhar|enxerga|enxergar|see|seeing|look(?:ing)?)\s+(isso|isto|aqui|esse|essa|este|esta|this|that|here)\b/,
    /\b(olha|olhe|veja|look)\s+(o que|what)\b/,
    // Direct commands about what is selected or shown.
    /^(traduz|traduza|resume|resuma|translate|summari[sz]e)\b/,
    /\b(traduz|traduza|traduzir|resume|resuma|resumir|translate|summari[sz]e)\s+(isso|isto|aqui|this|that)\b/,
    /\b(leia|read)\s+(isso|isto|aqui|this|that)\b/,
    // Questions about a deictic: "o que é isso?", "o que diz isso?", "what's this?".
    /\b(o que|que)\s+(é|eh)\s+(isso|isto|aquilo)\b/,
    /\bwhat('s| is)\s+(this|that)\b/,
    /\b(o que|que)\s+(está|esta|tem|aparece|aparecendo|diz|mostra)\s+(isso|isto|aqui|aí|ai)\b/,
    /\b(o que|que)\s+(está|esta|tem)\s+(escrito|na tela)\b/,
    /\bwhat\s+(does|is)\s+(this|that|it)\s+(say|mean|show|do|doing)\b/,
    // Error on screen: "o que esse erro diz?", "what does this error say?".
    /\b(esse|este|esta|essa|this|that)\s+(erro|error|mensagem de erro)\b/,
    /\b(que|qual)\s+(erro|mensagem)\b/,
    /\b(erro|error)\s+(na tela|aqui|nessa|dessa)\b/,
  ]
    .map((pattern) => pattern.source)
    .join('|'),
  'i',
)

export function wantsScreen(text: string): boolean {
  return SCREEN_INTENT.test(text)
}
