import { NAME_RULE } from '../../config';

/** Returns the trimmed name when valid (GDD 8.1), otherwise `null`. */
export function validateName(raw: string): string | null {
  const name = raw.trim();
  return NAME_RULE.pattern.test(name) ? name : null;
}
