import { readFileSync, statSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';
import { ICON_TAGS, gamesPreviewTags, mapPreviewTags, siteHeader } from './scripts/pages/render.ts';
import { siteOrigin } from './scripts/pages/siteOrigin.ts';
import type { Graph } from './src/data/schema.ts';
import { GAMES_PAGE_PATH } from './src/textPages.ts';

const MAP_ENTRY = 'index.html';
const GAMES_ENTRY = 'games/index.html';
const GRAPH_FILE = 'public/graph.json';

/** Gives the map and the games the icon and link-preview tags, and the games the header, that the generated pages carry. */
function sharedPageParts(): Plugin {
  return {
    name: 'shared-page-parts',
    transformIndexHtml: (html, { path }) => {
      const isGames = path === `/${GAMES_ENTRY}`;
      const graph = JSON.parse(readFileSync(GRAPH_FILE, 'utf8')) as Graph;
      const previewTags = isGames ? gamesPreviewTags : mapPreviewTags;
      const tagged = html.replace(
        '</head>',
        () => `${ICON_TAGS}
${previewTags(siteOrigin(), graph)}
</head>`,
      );
      return isGames
        ? tagged.replace(
            '<body>',
            () => `<body>
${siteHeader(GAMES_PAGE_PATH)}`,
          )
        : tagged;
    },
  };
}

/** Size of the map data, so the app can tell how much of it has arrived; 0 before the first `build:data`. */
function graphBytes(): number {
  return statSync(GRAPH_FILE, { throwIfNoEntry: false })?.size ?? 0;
}

export default defineConfig({
  define: { __GRAPH_BYTES__: graphBytes() },
  plugins: [react(), sharedPageParts()],
  build: { rolldownOptions: { input: [MAP_ENTRY, GAMES_ENTRY] } },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'server/**/*.test.ts'],
  },
});
