import { normalize, tokens } from './text'

/**
 * Words that add nothing to a command the recognizer already committed: the person kept talking
 * a moment after the pause and the only thing that changed was a filler. A sentence that adds a
 * real word ("e o spotify") is NOT a repeat and must go on as its own turn.
 */
const FILLERS = new Set([
  'por',
  'favor',
  'pra',
  'para',
  'mim',
  'me',
  'agora',
  'mesmo',
  'ai',
  'ae',
  'pf',
  'please',
  'for',
  'right',
  'now',
  'orbit',
  'ei',
  'hey',
  'oi',
  'ok',
  'obrigado',
  'obrigada',
  'valeu',
  'thanks',
  'thank',
  'you',
])

/**
 * Whether `current` is the same command as `previous` — equal, or `previous` plus filler only.
 * The call reopens a committed turn when the person speaks again inside the merge window, so the
 * same utterance (or its extended form) reaches the router twice; the second one must not run the
 * side effect again, and still has to get the same result line.
 */
export function isRepeatOf(previous: string, current: string): boolean {
  const a = normalize(previous)
  const b = normalize(current)
  if (!a || !b) return false
  if (a === b) return true
  if (!b.startsWith(`${a} `)) return false
  return tokens(b.slice(a.length + 1)).every((token) => FILLERS.has(token))
}
