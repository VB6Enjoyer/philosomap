import { describe, expect, it } from 'vitest';
import { wrapText } from './text.ts';

// Without a canvas, every character is half the font's size wide.
const FONT = '10px serif';

describe('wrapText', () => {
  it('breaks between words where a line would be too wide', () => {
    expect(wrapText('Johann Gottlieb Fichte', 80, FONT)).toEqual(['Johann Gottlieb', 'Fichte']);
  });

  it('gives a word that is too wide a line of its own', () => {
    expect(wrapText('of Constantinopolitans', 40, FONT)).toEqual(['of', 'Constantinopolitans']);
  });

  it('has no lines for no text', () => {
    expect(wrapText('', 40, FONT)).toEqual([]);
  });
});
