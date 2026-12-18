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

  it('replaces an image written on one line', () => {
    const before = 'id: plato\nimage: { file: old.jpg }\nrelations: []\n';

    const after = withImage(before, IMAGE);

    expect(parse(after).image).toEqual(IMAGE);
    expect(after.endsWith('\nrelations: []\n')).toBe(true);
  });

  describe('leaves the rest of the file as it was written', () => {
    const text = [
      'id: plato',
      `note: ${'A long note that runs well past a hundred characters. '.repeat(3).trim()}`,
      'summary: >-',
      '  Wrote dialogues in which Socrates questions',
      '  the Athenians.',
    ].join('\n');

    it('when adding an image', () => {
      const before = `${text}\nrelations: []\n`;

      const after = withImage(before, IMAGE);

      expect(after.startsWith(`${text}\nimage:\n`)).toBe(true);
      expect(after.endsWith('\nrelations: []\n')).toBe(true);
    });

    it('when replacing an image', () => {
      const before = `${text}\nimage:\n  file: old.jpg\nrelations: []\n`;

      const after = withImage(before, IMAGE);

      expect(after.startsWith(`${text}\nimage:\n`)).toBe(true);
      expect(after.endsWith('\nrelations: []\n')).toBe(true);
    });
  });

  it('refuses a file that is not a mapping', () => {
    expect(() => withImage('- plato\n', IMAGE)).toThrow('not a YAML mapping');
  });
});
