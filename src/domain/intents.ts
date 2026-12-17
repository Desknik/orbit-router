/** Labels of the fine-tuned classifier, in the order of its output logits (config.json `id2label`). */
export const MODEL_INTENTS = [
  'open_application',
  'open_url',
  'control_media',
  'system_volume',
  'calculate',
  'translate',
  'read_selection',
  'computer_use_click',
  'web_search',
  'ask_question',
  'complex_agent_task',
  'unknown',
] as const

/**
 * Intents only the rules produce. The classifier has no logit for them (its output layer is the 12
 * labels above, in that order), so they work without any model file and a retrain adds them later.
 */
export const RULE_INTENTS = [
  'system_appearance',
  'lock_screen',
  'screenshot',
  'window_control',
  'open_folder',
  'web_search_site',
  'assistant_control',
  'tell_time',
] as const

export type ModelIntent = (typeof MODEL_INTENTS)[number]
export type RuleIntent = (typeof RULE_INTENTS)[number]
export type Intent = ModelIntent | RuleIntent

/**
 * The only intents this integration may act on. Every other label, even a confident one, goes to the
 * chat. Growing this list is a product decision, not a model decision.
 */
export const ACTIONABLE_INTENTS = ['open_application', 'system_volume', 'open_url', 'control_media', ...RULE_INTENTS] as const
export type ActionableIntent = (typeof ACTIONABLE_INTENTS)[number]

export function isActionable(intent: Intent): intent is ActionableIntent {
  return (ACTIONABLE_INTENTS as readonly string[]).includes(intent)
}
