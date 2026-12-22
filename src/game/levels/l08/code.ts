/** Syntax colouring of the code of level 8 (palette D, GDD 3.2/8.8) and the rewrite animation of a value. */

export type TokenKind = 'text' | 'keyword' | 'string' | 'number';
export interface Token {
  /** Offset in characters (cells) from the start of the line. */
  readonly at: number;
  readonly text: string;
  readonly kind: TokenKind;
}

const KEYWORDS = new Set(['function', 'var', 'if', 'while', 'true', 'false']);

export function tokenize(line: string): Token[] {
  const out: Token[] = [];
  const re = /"[^"]*"|\d+|[A-Za-z_]\w*|\s+|./g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const t = m[0];
    const kind: TokenKind = t.startsWith('"')
      ? 'string'
      : /^\d/.test(t)
        ? 'number'
        : KEYWORDS.has(t)
          ? 'keyword'
          : 'text';
    out.push({ at: m.index, text: t, kind });
  }
  return out;
}

/** The value while it is rewritten character by character: `t` of `total` ticks elapsed. */
export function rewriting(from: string, to: string, t: number, total: number): string {
  if (t >= total) return to;
  const n = Math.max(0, Math.min(to.length, Math.floor((t / total) * to.length)));
  return to.slice(0, n) + from.slice(n);
}
