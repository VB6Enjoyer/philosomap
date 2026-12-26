import { describe, expect, it } from 'vitest';
import { compileDetails, compileGraph } from '../../data/compile.ts';
import { indexGraph } from '../../data/graphIndex.ts';
import type { Thinker } from '../../data/schema.ts';
import {
  makeDataset,
  makeRelation,
  makeSchool,
  makeThinker,
} from '../../data/testing/factories.ts';
import { seededRandom } from '../random.ts';
import { withoutName } from './redact.ts';
import {
  NEW_RIDDLE,
  ROUNDS,
  guess,
  nextClue,
  pickRiddles,
  riddlePoints,
  type RiddleState,
} from './whoAmI.ts';

const known = (id: string, overrides: Partial<Thinker> = {}) =>
  makeThinker(id, {
    origin: { place: 'Somewhere', modern_country: 'Greece' },
    key_ideas: [{ title: 'An idea', text: 'What it says.' }],
    works: [{ title: 'A work' }],
    relations: [makeRelation('studied_under', 'plato')],
    ...overrides,
  });

function riddlesOf(thinkers: Thinker[], seed = 'x') {
  const dataset = makeDataset({
    thinkers,
    schools: [makeSchool('aristotelianism', { name: 'Aristotelianism' }), makeSchool('lyceum')],
  });
  const index = indexGraph(compileGraph(dataset));
  return pickRiddles(index, compileDetails(dataset).thinkers, seededRandom(seed));
}

const PLATO = makeThinker('plato', { name: 'Plato' });

describe('pickRiddles', () => {
  it('gives clues from the vaguest to the plainest', () => {
    const [riddle] = riddlesOf([
      PLATO,
      known('aristotle', { name: 'Aristotle', schools: ['lyceum'], fields: ['ethics', 'logic'] }),
    ]);
    expect(riddle!.clues).toEqual([
      { label: 'Era', text: expect.any(String) },
      { label: 'Born in today’s', text: 'Greece' },
      { label: 'Known as', text: 'Philosopher; ethics, logic' },
      { label: 'School', text: 'lyceum' },
      { label: 'Key idea', text: 'An idea: What it says.' },
      { label: 'Connection', text: 'Studied under Plato' },
      { label: 'Work', text: 'A work' },
      { label: 'Initials', text: 'A' },
    ]);
  });

  it('never lets a clue name the thinker', () => {
    const [riddle] = riddlesOf([
      PLATO,
      known('aristotle', {
        name: 'Aristotle',
        schools: ['aristotelianism'],
        key_ideas: [{ title: 'Aristotelian logic', text: 'Aristotle’s own.' }],
        works: [{ title: 'Letters of Aristotle' }, { title: 'Politics' }],
      }),
    ]);
    const texts = riddle!.clues.map(({ text }) => text);
    expect(texts.join(' ')).not.toMatch(/aristot/i);
    expect(texts).toContain('[name] logic: [name]’s own.');
    expect(texts).toContain('Politics');
    expect(riddle!.clues.some(({ label }) => label === 'School')).toBe(false);
  });

  it('asks for different thinkers, leaving out those too little is known of', () => {
    const thinkers = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => known(id));
    const riddles = riddlesOf([PLATO, ...thinkers]);
    expect(new Set(riddles.map(({ thinkerId }) => thinkerId)).size).toBe(ROUNDS);
    expect(riddles.some(({ thinkerId }) => thinkerId === 'plato')).toBe(false);
  });
});

describe('withoutName', () => {
  const nameOf = (name: string, alt_names: string[] = []) => ({ name, alt_names });

  it('covers other names, accents and words made from the name', () => {
    expect(withoutName('Socratic irony', nameOf('Socrates'))).toBe('[name] irony');
    expect(withoutName('Averroism', nameOf('Ibn Rushd', ['Averroes']))).toBe('[name]');
    expect(withoutName('Laertius', nameOf('Diogenes Laërtius'))).toBe('[name]');
  });

  it('leaves ordinary words that only look like the name', () => {
    expect(withoutName('More is more', nameOf('Thomas More'))).toBe('[name] is more');
    expect(withoutName('Liberty', nameOf('Li Zhi'))).toBe('Liberty');
    expect(withoutName('The Republic of letters', nameOf('Alexander the Great'))).toBe(
      'The Republic of letters',
    );
  });
});

describe('a round', () => {
  const riddle = {
    thinkerId: 'kant',
    clues: ['1', '2', '3', '4'].map((text) => ({ label: 'Clue', text })),
  };

  it('is worth all its points on the first clue, and less with each one more', () => {
    const found = (state: RiddleState) => riddlePoints(guess(state, riddle, 'kant'), riddle);
    const second = nextClue(NEW_RIDDLE, riddle);
    expect(found(NEW_RIDDLE)).toBe(100);
    expect(found(second)).toBe(75);
  });

  it('shows another clue after a wrong guess, but charges for each name once', () => {
    const wrong = guess(NEW_RIDDLE, riddle, 'hume');
    expect(wrong).toEqual({ shown: 2, wrongIds: ['hume'], outcome: 'guessing' });
    expect(guess(wrong, riddle, 'hume')).toBe(wrong);
  });

  it('ends without points after a wrong guess on the last clue', () => {
    const last = { ...NEW_RIDDLE, shown: 4 };
    const missed = guess(last, riddle, 'hume');
    expect(missed.outcome).toBe('missed');
    expect(riddlePoints(missed, riddle)).toBe(0);
    expect(guess(missed, riddle, 'kant')).toBe(missed);
  });
});
