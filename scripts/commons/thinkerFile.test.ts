import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { withImage } from './thinkerFile.ts';

const IMAGE = {
  file: 'plato.jpg',
  source: 'https://commons.wikimedia.org/wiki/File:Plato_Silanion.jpg',
  license: 'public-domain' as const,
  credit: 'After Silanion; Marie-Lan Nguyen',
};

describe('withImage', () => {
  it('records the image just before the relations, keeping comments', () => {
    const before = [
      '# Reviewed 2026',
      'id: plato',
      'summary: Wrote dialogues.',
      'relations:',
      '  - type: studied_under',
      '    target: socrates',
      '',
    ].join('\n');

    const after = withImage(before, IMAGE);

    expect(after).toContain('# Reviewed 2026');
    expect(Object.keys(parse(after))).toEqual(['id', 'summary', 'image', 'relations']);
    expect(parse(after).image).toEqual(IMAGE);
  });

  it('appends the image when there are no relations', () => {
    expect(Object.keys(parse(withImage('id: plato\nsummary: x\n', IMAGE)))).toEqual([
      'id',
      'summary',
      'image',
    ]);
  });

  it('replaces an image already recorded', () => {
    const before = 'id: plato\nimage:\n  file: old.jpg\nrelations: []\n';

    expect(parse(withImage(before, IMAGE)).image).toEqual(IMAGE);
  });

  it('refuses a file that is not a mapping', () => {
    expect(() => withImage('- plato\n', IMAGE)).toThrow('not a YAML mapping');
  });
});
