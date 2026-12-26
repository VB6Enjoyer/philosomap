import { describe, expect, it, vi } from 'vitest';
import { createReader, listenLabel } from './reader.ts';
import { piecesOf, spokenPieces } from './spokenText.ts';

describe('spokenPieces', () => {
  it('reads the name, the summary and the key ideas', () => {
    expect(
      spokenPieces({
        name: 'Plato',
        summary: 'Founded the Academy. Taught Aristotle.',
        keyIdeas: [{ title: 'Forms', text: 'What is real does not change.' }],
      }),
    ).toEqual([
      'Plato.',
      'Founded the Academy.',
      'Taught Aristotle.',
      'Key ideas.',
      'Forms.',
      'What is real does not change.',
    ]);
  });

  it('does not announce key ideas where there are none', () => {
    expect(spokenPieces({ name: 'Stoicism', summary: 'A school.', keyIdeas: [] })).toEqual([
      'Stoicism.',
      'A school.',
    ]);
  });
});

describe('piecesOf', () => {
  it('splits a sentence too long to be read in one go, losing no word', () => {
    const sentence = `${Array.from({ length: 90 }, () => 'word').join(' ')}.`;
    const pieces = piecesOf(sentence);
    expect(pieces.length).toBeGreaterThan(1);
    for (const piece of pieces) expect(piece.length).toBeLessThanOrEqual(180);
    expect(pieces.join(' ')).toBe(sentence);
  });

  it('has nothing to read in an empty text', () => {
    expect(piecesOf('  ')).toEqual([]);
  });
});

describe('createReader', () => {
  function setUp() {
    const spoken: SpeechSynthesisUtterance[] = [];
    const cancel = vi.fn();
    const reader = createReader(
      { speak: (utterance) => void spoken.push(utterance), cancel },
      (text) => ({ text }) as SpeechSynthesisUtterance,
    );
    const end = (position: number) => spoken[position]?.onend?.({} as SpeechSynthesisEvent);
    const fail = (position: number, error: string) =>
      spoken[position]?.onerror?.({ error } as SpeechSynthesisErrorEvent);
    return { reader, spoken, cancel, end, fail };
  }

  it('reads an entry to its end', () => {
    const { reader, spoken, end } = setUp();
    reader.toggle('plato', ['One.', 'Two.']);
    expect(spoken.map(({ text }) => text)).toEqual(['One.', 'Two.']);
    end(0);
    expect(reader.current().readingId).toBe('plato');
    end(1);
    expect(reader.current().readingId).toBeNull();
  });

  it('stops when asked again', () => {
    const { reader, cancel, fail } = setUp();
    reader.toggle('plato', ['One.']);
    reader.toggle('plato', ['One.']);
    fail(0, 'canceled');
    expect(cancel).toHaveBeenCalledOnce();
    expect(reader.current()).toEqual({ readingId: null, hasFailed: false });
  });

  it('goes over to another entry, whatever becomes of the first', () => {
    const { reader, end } = setUp();
    reader.toggle('plato', ['One.']);
    reader.toggle('kant', ['Two.']);
    end(0);
    expect(reader.current().readingId).toBe('kant');
  });

  it('says so when there is no voice', () => {
    const { reader, fail } = setUp();
    reader.toggle('plato', ['One.']);
    fail(0, 'voice-unavailable');
    expect(reader.current()).toEqual({ readingId: null, hasFailed: true });
    expect(listenLabel(reader.current(), 'plato')).toBe('No voice to read with');
  });

  it('tells its listeners of changes until they stop', () => {
    const { reader } = setUp();
    const onChange = vi.fn();
    const unsubscribe = reader.subscribe(onChange);
    reader.toggle('plato', ['One.']);
    unsubscribe();
    reader.stop();
    expect(onChange).toHaveBeenCalledOnce();
  });
});
