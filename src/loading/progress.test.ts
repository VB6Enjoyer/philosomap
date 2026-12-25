import { describe, expect, it } from 'vitest';
import { loadingText } from './progress.ts';

describe('loadingText', () => {
  it('gives the share downloaded in whole percent', () => {
    expect(loadingText({ stage: 'downloading', share: 0.456 })).toEqual({
      label: 'Loading the map… 45%',
      percent: 45,
    });
  });

  it('names no figure while the size is unknown', () => {
    expect(loadingText({ stage: 'downloading', share: null })).toEqual({
      label: 'Loading the map…',
      percent: null,
    });
  });

  it('says the map is being drawn once the data is here', () => {
    expect(loadingText({ stage: 'drawing' })).toEqual({ label: 'Drawing the map…', percent: 100 });
  });
});
