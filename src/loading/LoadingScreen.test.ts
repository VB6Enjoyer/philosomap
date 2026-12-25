import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LoadingScreen } from './LoadingScreen.tsx';

const INDEX_HTML = readFileSync(resolve(import.meta.dirname, '../../index.html'), 'utf8');

/** The elements of some markup in order, each as its tag and class. */
function outline(markup: string): string[] {
  return [...markup.matchAll(/<(\w+)(?:[^>]*?class="([^"]*)")?[^>]*>/g)].map(
    ([, tag, className]) => (className ? `${tag}.${className}` : tag!),
  );
}

describe('LoadingScreen', () => {
  it('tells assistive technology how far the download is', () => {
    const markup = renderToStaticMarkup(
      createElement(LoadingScreen, { loading: { stage: 'downloading', share: 0.5 } }),
    );

    expect(markup).toContain('aria-valuenow="50"');
  });

  it('looks the same as the copy index.html shows before the code arrives', () => {
    const markup = renderToStaticMarkup(
      createElement(LoadingScreen, { loading: { stage: 'downloading', share: null } }),
    );
    const root = INDEX_HTML.slice(
      INDEX_HTML.indexOf('<div id="root">') + '<div id="root">'.length,
      INDEX_HTML.indexOf('<script type="module"'),
    );

    expect(outline(root)).toEqual(outline(markup));
  });
});
