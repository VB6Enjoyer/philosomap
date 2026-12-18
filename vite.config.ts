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

export default defineConfig({
  plugins: [react(), linkPreviewTags()],
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'server/**/*.test.ts'],
  },
});
