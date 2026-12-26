import { describe, expect, it, vi } from 'vitest';
import { logDataProblems } from './problemLog.ts';

const fakeConsole = () => ({ groupCollapsed: vi.fn(), groupEnd: vi.fn(), warn: vi.fn() });

describe('logDataProblems', () => {
  it('says how many faults there are, then where and what each is', () => {
    const output = fakeConsole();

    logDataProblems([{ where: 'data/thinkers/plato.yaml', message: 'no name' }], output);

    expect(output.groupCollapsed).toHaveBeenCalledWith(expect.stringContaining('1 fault'));
    expect(output.warn).toHaveBeenCalledWith('data/thinkers/plato.yaml: no name');
    expect(output.groupEnd).toHaveBeenCalledOnce();
  });

  it('stays quiet when nothing was wrong', () => {
    const output = fakeConsole();

    logDataProblems(undefined, output);

    expect(output.groupCollapsed).not.toHaveBeenCalled();
  });
});
