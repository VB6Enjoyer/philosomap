import { statSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';
import { gamesPreviewTags, mapPreviewTags, siteHeader } from './scripts/pages/render.ts';
import { siteOrigin } from './scripts/pages/siteOrigin.ts';
import { GAMES_PAGE_PATH } from './src/textPages.ts';

const MAP_ENTRY = 'index.html';
const GAMES_ENTRY = 'games/index.html';

/** Gives the map and the games the link-preview tags, and the games the header, that the generated pages carry. */
function sharedPageParts(): Plugin {
  return {
    name: 'shared-page-parts',
    transformIndexHtml: (html, { path }) => {
      const isGames = path === `/${GAMES_ENTRY}`;
      const tags = isGames ? gamesPreviewTags(siteOrigin()) : mapPreviewTags(siteOrigin());
      const tagged = html.replace(
        '</head>',
        () => `${tags}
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
  return statSync('public/graph.json', { throwIfNoEntry: false })?.size ?? 0;
}

export default defineConfig({
  define: { __GRAPH_BYTES__: graphBytes() },
  plugins: [react(), sharedPageParts()],
  build: { rolldownOptions: { input: [MAP_ENTRY, GAMES_ENTRY] } },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'server/**/*.test.ts'],
  },
});
