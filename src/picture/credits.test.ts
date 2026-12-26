import { describe, expect, it } from 'vitest';
import type { PortraitSource } from '../data/schema.ts';
import { creditText } from './credits.ts';

function portrait(license: string, credit = 'Someone'): PortraitSource {
  return { license, credit, source: 'https://example.org' } as PortraitSource;
}

describe('creditText', () => {
  it('names the author and licence of each portrait that asks for it', () => {
    const text = creditText([
      { name: 'Cicero', portrait: portrait('cc-by-sa-4.0', 'José Luiz') },
      { name: 'John Locke', portrait: portrait('public-domain', 'Godfrey Kneller') },
      { name: 'Karl Popper', portrait: portrait('cc0') },
    ]);
    expect(text).toContain('Cicero: José Luiz, CC BY-SA 4.0');
    expect(text).not.toContain('John Locke');
    expect(text).not.toContain('Karl Popper');
  });

  it('is empty when no portrait asks for credit', () => {
    expect(creditText([{ name: 'John Locke', portrait: portrait('public-domain') }])).toBe('');
  });
});
