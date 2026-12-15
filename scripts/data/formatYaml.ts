import { format, resolveConfig } from 'prettier';

/**
 * Formats a data file the way `npm run format` would. `format` alone ignores
 * the project's .prettierrc, so its settings are resolved for the file first.
 */
export async function formatYaml(text: string, filepath: string): Promise<string> {
  const config = await resolveConfig(filepath);
  return format(text, { ...config, parser: 'yaml', filepath });
}
