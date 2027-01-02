import { existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { KOFI_LOGO, SUPPORT_URL, SupportLink } from './SupportLink.tsx';

describe('SupportLink', () => {
  const markup = renderToStaticMarkup(createElement(SupportLink));

  it('leads to the Ko-fi page under a name that says so', () => {
    expect(markup).toContain(`href="${SUPPORT_URL}"`);
    expect(markup).toContain('aria-label="Support the editor on Ko-fi"');
  });

  it('loads nothing from Ko-fi until it is followed', () => {
    const addresses = [...markup.matchAll(/(?:src|href)="([^"]*)"/g)].map(([, address]) => address);
    expect(new Set(addresses)).toEqual(new Set([KOFI_LOGO, SUPPORT_URL]));
    expect(markup).not.toMatch(/<(script|iframe)/);
  });

  it("shows Ko-fi's logo from the site's own files", () => {
    expect(existsSync(`public${KOFI_LOGO}`)).toBe(true);
  });
});
