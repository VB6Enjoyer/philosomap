import { describe, expect, it } from 'vitest';
import { reportSubject } from './buttons.ts';

/** A clicked button, with the nearest elements that carry each attribute. */
function clicked(attributes: Record<string, Record<string, string>>): Element {
  return {
    closest: (selector: string) => {
      const dataset = attributes[selector];
      return dataset ? { dataset } : null;
    },
  } as unknown as Element;
}

describe('reportSubject', () => {
  it('reads the kind of report and the entry around the button', () => {
    const button = clicked({
      '[data-report]': { report: 'problem' },
      '[data-entry]': { entry: 'thinker/plato', entryName: 'Plato' },
    });
    expect(reportSubject(button)).toEqual({
      kind: 'problem',
      entry: { kind: 'thinker', id: 'plato', name: 'Plato' },
    });
  });

  it('is about the whole site away from any entry', () => {
    expect(reportSubject(clicked({ '[data-report]': { report: 'bug' } }))).toEqual({
      kind: 'bug',
      entry: null,
    });
  });

  it('ignores clicks elsewhere and unknown kinds', () => {
    expect(reportSubject(clicked({}))).toBeNull();
    expect(reportSubject(clicked({ '[data-report]': { report: 'toString' } }))).toBeNull();
  });
});
