import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { withOriginCoordinates } from './originCoordinates.ts';

const SOCRATES = `# Reviewed against Plato's dialogues.
id: socrates
origin: { place: Athens, modern_country: Greece }
eras: [classical-greek]
summary: Questioned Athenians.
`;

describe('withOriginCoordinates', () => {
  it('adds the coordinates to the origin', () => {
    const updated = withOriginCoordinates(SOCRATES, { lat: 37.98, lon: 23.73 });

    expect(parse(updated).origin).toEqual({
      place: 'Athens',
      modern_country: 'Greece',
      coordinates: { lat: 37.98, lon: 23.73 },
    });
  });

  it('keeps the origin on one line and the comments of the file', () => {
    const updated = withOriginCoordinates(SOCRATES, { lat: 37.98, lon: 23.73 });

    expect(updated).toContain("# Reviewed against Plato's dialogues.\n");
    expect(updated).toContain(
      '\norigin: { place: Athens, modern_country: Greece, coordinates: { lat: 37.98, lon: 23.73 } }\n',
    );
  });

  it('leaves long lines of text as they were written', () => {
    const note = `note: ${'A long note that runs well past a hundred characters. '.repeat(3).trim()}\n`;

    const updated = withOriginCoordinates(SOCRATES + note, { lat: 37.98, lon: 23.73 });

    expect(updated).toContain(note);
  });

  it('leaves folded text wrapped as it was written', () => {
    const description =
      'description: >-\n  Questioned Athenians in the agora\n  until they condemned him.\n';

    const updated = withOriginCoordinates(SOCRATES + description, { lat: 37.98, lon: 23.73 });

    expect(updated).toContain(description);
  });

  it('replaces coordinates already recorded', () => {
    const recorded = withOriginCoordinates(SOCRATES, { lat: 1, lon: 2 });

    const updated = withOriginCoordinates(recorded, { lat: 37.98, lon: 23.73 });

    expect(parse(updated).origin.coordinates).toEqual({ lat: 37.98, lon: 23.73 });
  });

  it('refuses a file without an origin', () => {
    expect(() => withOriginCoordinates('id: thales\n', { lat: 37.53, lon: 27.28 })).toThrow(
      /no origin/,
    );
  });
});
