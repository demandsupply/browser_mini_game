import { describe, expect, it } from 'vitest';
import { validateName } from './name';

describe('validateName', () => {
  it.each(['Zoë', 'Anna-Maria', "D'Amico", 'R2D2', '  Ada  '])('accepts %s', (n) => {
    expect(validateName(n)).toBe(n.trim());
  });
  it.each(['', '   ', 'a'.repeat(17), '<b>', 'x;y', '<script>', 'a_b'])('rejects %j', (n) => {
    expect(validateName(n)).toBeNull();
  });
  it('accepts exactly 16 characters', () => {
    expect(validateName('a'.repeat(16))).toBe('a'.repeat(16));
  });
});
