import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SUPPORT_URL, SupportLink } from './SupportLink.tsx';

describe('SupportLink', () => {
  const markup = renderToStaticMarkup(createElement(SupportLink));

  it('leads to the Ko-fi page under a name that says so', () => {
    expect(markup).toContain(`href="${SUPPORT_URL}"`);
    expect(markup).toContain('aria-label="Support the editor on Ko-fi"');
  });

  it('loads nothing from Ko-fi until it is followed', () => {
    expect(markup).not.toMatch(/<(script|img|link|iframe)/);
  });
});
