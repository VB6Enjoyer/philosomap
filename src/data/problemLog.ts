import type { DataProblem } from './schema.ts';

type ProblemConsole = Pick<Console, 'groupCollapsed' | 'groupEnd' | 'warn'>;

/** Lists in the browser's console, folded, what the build found wrong in the data and set aside. */
export function logDataProblems(
  problems: readonly DataProblem[] = [],
  output: ProblemConsole = console,
): void {
  if (problems.length === 0) return;
  output.groupCollapsed(`Philosomap: ${problems.length} fault(s) in the data, left off the map`);
  for (const { where, message } of problems) output.warn(`${where}: ${message}`);
  output.groupEnd();
}
