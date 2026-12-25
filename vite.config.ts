import { statSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';
import { mapPreviewTags } from './scripts/pages/render.ts';
import { siteOrigin } from './scripts/pages/siteOrigin.ts';

/** Gives the map's page the link-preview tags the generated pages carry. */
function linkPreviewTags(): Plugin {
  return {
    name: 'link-preview-tags',
    transformIndexHtml: (html) =>
      html.replace('</head>', `${mapPreviewTags(siteOrigin())}\n</head>`),
  };
}

/** Size of the map data, so the app can tell how much of it has arrived; 0 before the first `build:data`. */
function graphBytes(): number {
  return statSync('public/graph.json', { throwIfNoEntry: false })?.size ?? 0;
}

export default defineConfig({
  define: { __GRAPH_BYTES__: graphBytes() },
  plugins: [react(), linkPreviewTags()],
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'server/**/*.test.ts'],
  },
});
