export const COURT_EMOJIS = ["😎", "🤠", "🦄", "🐸", "🍕", "🌮", "👑", "🤡", "🐙", "🔥", "🥑", "🦖"] as const;

export const DEFAULT_EMOJI = COURT_EMOJIS[0];

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something unexpected happened.";
}
